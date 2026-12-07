import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { verifyTOTPToken } from '@/lib/totp'
import { rateLimit } from '@/lib/rate-limit'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autenticado' }, { status: 401 })

  const rl = await rateLimit(`totp:${user.id}`, 5, 60_000)
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Demasiados intentos. Espera un minuto.' }, { status: 429 })
  }

  const { token } = await req.json()
  if (!token) return NextResponse.json({ error: 'Token requerido' }, { status: 400 })

  const { data: profile } = await supabase.from('profiles').select('totp_enabled, totp_secret').eq('id', user.id).single()
  if (!profile?.totp_enabled || !profile?.totp_secret) {
    return NextResponse.json({ error: '2FA no está activado en esta cuenta' }, { status: 400 })
  }

  if (!verifyTOTPToken(token, profile.totp_secret)) {
    return NextResponse.json({ error: 'Código inválido' }, { status: 400 })
  }

  return NextResponse.json({ success: true })
}
