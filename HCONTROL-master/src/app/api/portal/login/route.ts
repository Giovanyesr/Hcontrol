import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import { createClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { guest_id, hotel_id } = await request.json()
  if (!guest_id || !hotel_id) return NextResponse.json({ error: 'guest_id y hotel_id requeridos' }, { status: 400 })

  const svc = createServiceClient()

  const { data: profile } = await svc.from('profiles').select('hotel_id').eq('id', user.id).single()
  if (!profile || profile.hotel_id !== hotel_id) {
    return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
  }

  const token = crypto.randomUUID()
  const expiresAt = new Date(Date.now() + 30 * 86400000).toISOString()

  const { error: insertError } = await svc.from('guest_tokens').insert({
    guest_id,
    hotel_id,
    token,
    expires_at: expiresAt,
  })

  if (insertError) return NextResponse.json({ error: 'Error al generar token' }, { status: 500 })

  const portalUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'https://hcontrol.org.pe'}/portal?token=${token}`

  return NextResponse.json({ token, portal_url: portalUrl, expires_at: expiresAt })
}
