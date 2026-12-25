import { NextRequest, NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/mongodb';

const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';

    if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { success: false, error: { message: 'Please enter a valid email address.' } },
        { status: 400 }
      );
    }

    const db = await getMongoDb();
    if (db) {
      await db.collection('maintenance_subscribers').updateOne(
        { email },
        {
          $set: {
            email,
            subscribedAt: new Date().toISOString(),
            source: 'maintenance_lounge',
          },
        },
        { upsert: true }
      );
    }

    return NextResponse.json({
      success: true,
      message: "You're on the VIP launch list! We'll notify you the moment we're back online.",
    });
  } catch {
    return NextResponse.json(
      { success: false, error: { message: 'Could not register notification right now.' } },
      { status: 500 }
    );
  }
}
