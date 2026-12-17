import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAccountByApiKey, extractApiKey } from '@/lib/accountAuth';
import { cleanParam, resolveSede } from '@/lib/agentParams';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const apiKey = extractApiKey(request);
    const account = await getAccountByApiKey(apiKey);
    if (!account) {
      return NextResponse.json({ success: false, error: 'Invalid or missing API key (x-api-key header).' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const serviceId = cleanParam(searchParams.get('serviceId'));
    const sede = await resolveSede(account.id, searchParams.get('subaccountId'));
    if (sede.error) {
      return NextResponse.json({ success: false, error: sede.error }, { status: 400 });
    }
    const subaccountId = sede.id;

    if (!serviceId && !subaccountId) {
      return NextResponse.json({ success: false, error: 'serviceId or subaccountId is required' }, { status: 400 });
    }

    let whereClause: any = {
      // Scope to this account's subaccounts
      subaccount: { accountId: account.id },
    };
    
    if (serviceId) {
      whereClause.serviceId = serviceId;
    }
    
    if (subaccountId) {
      whereClause.subaccountId = subaccountId;
    }

    const configurations = await prisma.serviceConfiguration.findMany({
      where: whereClause,
      include: { calendar: true, subaccount: true, doctor: true },
    });

    const calendars = configurations.map((config) => ({
      calendarId: config.calendarId,
      calendarName: config.calendar?.name,
      doctorId: config.doctorId,
      doctorName: config.doctor?.name,
      subaccountId: config.subaccountId,
      subaccountName: config.subaccount?.name,
      price: config.price,
      durationMinutes: config.durationMinutes,
    }));

    return NextResponse.json({ success: true, data: calendars });
  } catch (error) {
    console.error('Error in n8n/calendars GET:', error);
    return NextResponse.json({ success: false, error: 'Internal Server Error' }, { status: 500 });
  }
}
