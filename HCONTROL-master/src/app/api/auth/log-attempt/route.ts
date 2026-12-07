import { NextResponse } from 'next/server'
import { mutationRateLimit } from '@/lib/rate-limit'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  try {
    const { email, success } = await request.json()
    if (!email) return NextResponse.json({ ok: false }, { status: 400 })

    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
      || request.headers.get('x-real-ip')
      || '127.0.0.1'

    const rl = await mutationRateLimit(ip)
    if (!rl.allowed) {
      return NextResponse.json({ ok: false }, { status: 429 })
    }

    const { createClient } = await import('@supabase/supabase-js')
    const svc = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    await svc.from('login_attempts').insert({
      email: email.toLowerCase().trim(),
      ip,
      success: !!success,
    })

    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 })
  }
}
