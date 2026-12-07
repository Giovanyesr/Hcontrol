import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { generateTOTPSecret } from '@/lib/totp'

export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autenticado' }, { status: 401 })

  const { data: profile } = await supabase.from('profiles').select('role, totp_enabled').eq('id', user.id).single()
  if (!profile?.role?.startsWith('admin') && profile?.role !== 'super_admin') {
    return NextResponse.json({ error: 'Solo administradores' }, { status: 403 })
  }
  if (profile.totp_enabled) {
    return NextResponse.json({ error: '2FA ya está activado. Desactívalo primero.' }, { status: 400 })
  }

  const { secret, uri } = generateTOTPSecret()

  await supabase.from('profiles').update({ totp_secret: secret }).eq('id', user.id)

  return NextResponse.json({ secret, uri })
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autenticado' }, { status: 401 })

  const { token } = await req.json()
  if (!token) return NextResponse.json({ error: 'Token requerido' }, { status: 400 })

  const { data: profile } = await supabase.from('profiles').select('totp_secret').eq('id', user.id).single()
  if (!profile?.totp_secret) return NextResponse.json({ error: '2FA no configurado. Solicita un setup primero.' }, { status: 400 })

  const { verifyTOTPToken } = await import('@/lib/totp')
  if (!verifyTOTPToken(token, profile.totp_secret)) {
    return NextResponse.json({ error: 'Código inválido' }, { status: 400 })
  }

  await supabase.from('profiles').update({ totp_enabled: true }).eq('id', user.id)

  return NextResponse.json({ success: true, message: '2FA activado correctamente' })
}
