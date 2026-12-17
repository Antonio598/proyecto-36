/**
 * accountAuth.ts
 * Helper for resolving and validating an Account from an API key.
 * The n8n / external API always passes the account's apiKey (UUID stored in Account.apiKey).
 * Usage: pass the `x-api-key` header value, or the `apiKey` body/query param.
 */

import prisma from '@/lib/prisma';

export async function getAccountByApiKey(apiKey: string | null | undefined) {
  if (!apiKey) return null;
  // Let database errors propagate: callers answer 500 instead of a misleading "invalid API key".
  return prisma.account.findUnique({ where: { apiKey } });
}

/**
 * Extract the API key from a Request object.
 * Priority: x-api-key header → x-account-key header → Authorization: Bearer → query param apiKey
 */
export function extractApiKey(request: Request): string | null {
  const url = new URL(request.url);
  const bearer = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  const key =
    request.headers.get('x-api-key') ||
    request.headers.get('x-account-key') ||
    bearer ||
    url.searchParams.get('apiKey');
  return key?.trim() || null;
}
