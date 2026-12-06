import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { publicMembershipRequestSchema } from '@/lib/validation';
import { checkRateLimit } from '@/lib/rate-limit';

export async function POST(request: NextRequest) {
  try {
    const forwardedFor = request.headers.get('x-forwarded-for') ?? 'unknown';
    const ip = forwardedFor.split(',')[0].trim() || 'unknown';

    const rate = checkRateLimit(`membership:${ip}`, 5, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Too many submissions. Please wait ${rate.retryAfterSeconds} seconds before trying again.`,
        },
        {
          status: 429,
          headers: { 'Retry-After': String(rate.retryAfterSeconds) },
        }
      );
    }

    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== 'object') {
      return NextResponse.json(
        { error: 'Invalid request payload.' },
        { status: 400 }
      );
    }

    const parsed = publicMembershipRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'general');
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      return NextResponse.json(
        { error: 'Please check the form fields.', fieldErrors },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    const { error } = await supabase.from('members').insert({
      full_name: parsed.data.full_name,
      department: parsed.data.department,
      phone: parsed.data.phone,
      email: parsed.data.email,
      telegram_username: parsed.data.telegram_username,
      status: 'PENDING',
      consent_given: true,
      consent_at: new Date().toISOString(),
    });

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json(
          {
            error:
              'A membership request with this phone number or email has already been submitted.',
          },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: 'Unable to save membership request at this time.' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        message:
          'Your membership request has been received and is awaiting administrative review.',
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: 'Unexpected server error.' },
      { status: 500 }
    );
  }
}
