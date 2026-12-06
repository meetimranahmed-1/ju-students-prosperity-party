import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  AdminAuthorizationError,
  requireAdmin,
} from '@/lib/auth/require-admin';

const broadcastSchema = z.object({
  targetAudience: z.string().trim().min(1).max(120),
  channel: z.enum(['SMS', 'EMAIL', 'BOTH']),
  subject: z.string().trim().max(200).optional().default(''),
  message: z.string().trim().min(1, 'Message is required.').max(4000),
});

async function sendViaAfricasTalking(
  phone: string,
  message: string
): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.AFRICASTALKING_API_KEY;
  const username = process.env.AFRICASTALKING_USERNAME;
  if (!apiKey || !username) {
    return { ok: false, error: 'Africa’s Talking credentials not configured.' };
  }

  const endpoint =
    username === 'sandbox'
      ? 'https://api.sandbox.africastalking.com/version1/messaging'
      : 'https://api.africastalking.com/version1/messaging';

  const body = new URLSearchParams({
    username,
    to: phone,
    message,
  });
  if (process.env.AFRICASTALKING_SENDER_ID) {
    body.set('from', process.env.AFRICASTALKING_SENDER_ID);
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
      apiKey,
    },
    body: body.toString(),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    return { ok: false, error: `Africa's Talking ${res.status}: ${text}` };
  }
  return { ok: true };
}

async function sendViaTwilio(
  phone: string,
  message: string
): Promise<{ ok: boolean; error?: string }> {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  if (!sid || !token || !from) {
    return { ok: false, error: 'Twilio credentials not configured.' };
  }

  const body = new URLSearchParams({
    To: phone,
    From: from,
    Body: message,
  });

  const auth = Buffer.from(`${sid}:${token}`).toString('base64');
  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    }
  );

  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    return { ok: false, error: `Twilio ${res.status}: ${text}` };
  }
  return { ok: true };
}

async function sendIndividualSms(
  phone: string,
  message: string
): Promise<{ ok: boolean; error?: string }> {
  if (
    process.env.AFRICASTALKING_API_KEY &&
    process.env.AFRICASTALKING_USERNAME
  ) {
    return sendViaAfricasTalking(phone, message);
  }
  if (
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_FROM_NUMBER
  ) {
    return sendViaTwilio(phone, message);
  }
  return {
    ok: false,
    error:
      'No SMS provider configured (set AFRICASTALKING_* or TWILIO_* in .env.local).',
  };
}

async function sendIndividualEmail(
  toEmail: string,
  subject: string,
  message: string
): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !from) {
    return {
      ok: false,
      error:
        'No Email provider configured (set RESEND_API_KEY and RESEND_FROM_EMAIL in .env.local).',
    };
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [toEmail],
      subject: subject || 'JU Students Prosperity Party Update',
      text: message,
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    return { ok: false, error: `Resend ${res.status}: ${text}` };
  }
  return { ok: true };
}

export async function POST(request: NextRequest) {
  try {
    const { supabase, user } = await requireAdmin();

    const rawBody = await request.json();
    const parsed = broadcastSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid broadcast input.' },
        { status: 400 }
      );
    }

    const { targetAudience, channel, subject, message } = parsed.data;

    const wantSms = channel === 'SMS' || channel === 'BOTH';
    const wantEmail = channel === 'EMAIL' || channel === 'BOTH';

    const hasSmsConfig = Boolean(
      (process.env.AFRICASTALKING_API_KEY &&
        process.env.AFRICASTALKING_USERNAME) ||
        (process.env.TWILIO_ACCOUNT_SID &&
          process.env.TWILIO_AUTH_TOKEN &&
          process.env.TWILIO_FROM_NUMBER)
    );
    const hasEmailConfig = Boolean(
      process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL
    );

    if (wantSms && !hasSmsConfig && !wantEmail) {
      return NextResponse.json(
        {
          error:
            'Server SMS gateway is not configured yet. Add AFRICASTALKING_* or TWILIO_* keys in .env.local, or use the Native Device Handoff buttons.',
        },
        { status: 400 }
      );
    }
    if (wantEmail && !hasEmailConfig && !wantSms) {
      return NextResponse.json(
        {
          error:
            'Server Email API is not configured yet. Add RESEND_API_KEY and RESEND_FROM_EMAIL in .env.local, or use the Native Device Handoff buttons.',
        },
        { status: 400 }
      );
    }
    if (wantSms && wantEmail && !hasSmsConfig && !hasEmailConfig) {
      return NextResponse.json(
        {
          error:
            'No server SMS or Email provider keys configured in .env.local. Configure Africa’s Talking/Twilio/Resend or use Native Device Handoff.',
        },
        { status: 400 }
      );
    }

    let query = supabase
      .from('members')
      .select('id, full_name, phone, email, department')
      .eq('status', 'APPROVED');

    if (targetAudience !== 'All Members') {
      query = query.eq('department', targetAudience);
    }

    const { data: recipients, error: queryError } = await query;
    if (queryError) {
      return NextResponse.json(
        { error: queryError.message },
        { status: 500 }
      );
    }

    if (!recipients || recipients.length === 0) {
      return NextResponse.json(
        { error: 'No approved members matched the selected audience.' },
        { status: 400 }
      );
    }

    let smsSent = 0;
    let smsFailed = 0;
    let emailSent = 0;
    let emailFailed = 0;
    const errors: string[] = [];

    for (const member of recipients) {
      if (wantSms && hasSmsConfig && member.phone) {
        const res = await sendIndividualSms(member.phone, message);
        if (res.ok) smsSent += 1;
        else {
          smsFailed += 1;
          if (res.error && errors.length < 5) {
            errors.push(`${member.full_name} (SMS): ${res.error}`);
          }
        }
      }
      if (wantEmail && hasEmailConfig && member.email) {
        const res = await sendIndividualEmail(member.email, subject, message);
        if (res.ok) emailSent += 1;
        else {
          emailFailed += 1;
          if (res.error && errors.length < 5) {
            errors.push(`${member.full_name} (Email): ${res.error}`);
          }
        }
      }
    }

    const { data: logRow } = await supabase
      .from('broadcast_logs')
      .insert({
        channel,
        target_audience: targetAudience,
        recipient_count: recipients.length,
        batch_count: recipients.length,
        message_snippet: message.slice(0, 120),
        prepared_by: user.id,
      })
      .select()
      .single();

    await supabase.from('audit_logs').insert({
      actor_id: user.id,
      action: 'SERVER_BROADCAST_SENT',
      entity_type: 'broadcast_logs',
      entity_id: logRow?.id ?? null,
      details: {
        channel,
        target_audience: targetAudience,
        total_recipients: recipients.length,
        sms_sent: smsSent,
        sms_failed: smsFailed,
        email_sent: emailSent,
        email_failed: emailFailed,
      },
    });

    return NextResponse.json({
      ok: true,
      totalRecipients: recipients.length,
      smsSent,
      smsFailed,
      emailSent,
      emailFailed,
      errors,
      log: logRow ?? null,
    });
  } catch (err) {
    if (err instanceof AdminAuthorizationError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.status }
      );
    }
    return NextResponse.json(
      {
        error: 'Unexpected broadcast error.',
      },
      { status: 500 }
    );
  }
}
