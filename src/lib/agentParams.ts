/**
 * Helpers for the /api/n8n/* routes: AI agents and n8n expressions often send
 * "undefined", empty strings or IDs with stray spaces.
 */
import prisma from '@/lib/prisma';

const EMPTY_VALUES = new Set(['', 'undefined', 'null', 'none', 'nan', '[object object]']);

/** Trims an ID/filter and treats placeholder values ("undefined", "null", "") as absent. */
export function cleanParam(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const text = String(value).trim().replace(/^["']+|["']+$/g, '').trim();
  return EMPTY_VALUES.has(text.toLowerCase()) ? null : text;
}

type SedeResult = { id: string | null; error?: undefined } | { id?: undefined; error: string };

/** Resolves a sede by ID or exact name within the account. Unknown values produce an explicit error. */
export async function resolveSede(accountId: string, raw: unknown): Promise<SedeResult> {
  const value = cleanParam(raw);
  if (!value) return { id: null };

  const sedes = await prisma.subaccount.findMany({
    where: { accountId },
    select: { id: true, name: true },
  });
  const byId = sedes.find(s => s.id === value);
  if (byId) return { id: byId.id };

  const byName = sedes.filter(s => s.name.trim().toLowerCase() === value.toLowerCase());
  if (byName.length === 1) return { id: byName[0].id };

  const options = sedes.map(s => `${s.name.trim()} (${s.id})`).join(', ');
  return { error: `subaccountId "${value}" no existe en esta cuenta. Sedes válidas: ${options || 'ninguna'}.` };
}

/** Finds a patient whether the phone was stored with or without the leading "+". */
export async function findPatientByPhone(accountId: string, rawPhone: unknown) {
  const phone = String(rawPhone ?? '').trim();
  const bare = phone.replace(/\+/g, '').trim();
  if (!bare) return null;

  const matches = await prisma.patient.findMany({
    where: { accountId, phone: { in: [phone, bare, `+${bare}`] } },
  });
  return matches.find(p => p.phone === phone) ?? matches.find(p => p.phone === bare) ?? matches[0] ?? null;
}
