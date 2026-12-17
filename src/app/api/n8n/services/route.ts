export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAccountByApiKey, extractApiKey } from '@/lib/accountAuth';
import { cleanParam, resolveSede } from '@/lib/agentParams';

export async function GET(request: Request) {
  try {
    const apiKey = extractApiKey(request);
    const account = await getAccountByApiKey(apiKey);
    if (!account) {
      return NextResponse.json({ success: false, error: 'Invalid or missing API key (x-api-key header).' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const sede = await resolveSede(account.id, searchParams.get('subaccountId'));
    if (sede.error) {
      return NextResponse.json({ success: false, error: sede.error }, { status: 400 });
    }
    const subaccountId = sede.id;
    const doctorId = cleanParam(searchParams.get('doctorId'));

    let whereClause: any = {
      isActive: true,
      // Scope to this account's subaccounts
      subaccount: { accountId: account.id },
    };

    if (subaccountId) {
      whereClause.subaccountId = subaccountId;
    }

    if (doctorId) {
      const doctor = await prisma.doctor.findFirst({
        where: { id: doctorId, subaccount: { accountId: account.id } },
        select: { id: true },
      });
      if (!doctor) {
        return NextResponse.json({ success: false, error: `doctorId "${doctorId}" no existe en esta cuenta.` }, { status: 400 });
      }
      whereClause.configurations = { some: { doctorId } };
    }

    const services = await prisma.service.findMany({
      where: whereClause,
      include: {
        configurations: {
          include: { doctor: { select: { name: true } } },
        },
      },
      orderBy: { name: 'asc' },
    });

    return NextResponse.json({ success: true, data: services });
  } catch (error) {
    console.error('Error in n8n/services GET:', error);
    return NextResponse.json({ success: false, error: 'Internal Server Error' }, { status: 500 });
  }
}
