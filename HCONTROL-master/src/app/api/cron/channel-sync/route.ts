import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import { fetchReservations, validateCredentials } from '@/lib/channel-manager/booking'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization') || ''
  const secret = process.env.CRON_SECRET
  if (secret && authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 })
  }

  const svc = createServiceClient()
  const { data: connections } = await svc
    .from('channel_connections')
    .select('*')
    .eq('active', true)

  let results = []
  for (const conn of connections ?? []) {
    const result = await syncConnection(conn.id, svc)
    results.push({ connection_id: conn.id, ...result })
  }

  return NextResponse.json({ success: true, results })
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}))
  const connectionId: string | undefined = body.connection_id

  if (!connectionId) {
    return NextResponse.json({ success: false, error: 'connection_id requerido' }, { status: 400 })
  }

  const result = await syncConnection(connectionId)
  if (result.error) {
    return NextResponse.json(result, { status: result.status || 500 })
  }
  return NextResponse.json(result)
}

async function syncConnection(connectionId: string, existingSvc?: ReturnType<typeof createServiceClient>) {
  const svc = existingSvc || createServiceClient()

  const { data: conn, error: connError } = await svc
    .from('channel_connections')
    .select('*')
    .eq('id', connectionId)
    .single()

  if (connError || !conn) {
    return { success: false, error: 'Conexión no encontrada', status: 404 }
  }

  if (!conn.active) {
    return { success: false, error: 'Conexión inactiva', status: 400 }
  }

  if (conn.channel !== 'booking') {
    return { success: false, error: `Canal "${conn.channel}" no soportado aún`, status: 400 }
  }

  if (!validateCredentials(conn.credentials as any)) {
    return { success: false, error: 'Credenciales inválidas', status: 400 }
  }

  const creds = conn.credentials as { username: string; password: string }

  const dateFrom = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10)
  const reservations = await fetchReservations(creds, dateFrom)

  let imported = 0
  let skipped = 0

  for (const r of reservations) {
    const { data: existing } = await svc
      .from('channel_reservations')
      .select('id')
      .eq('connection_id', connectionId)
      .eq('ota_reservation_id', r.id)
      .maybeSingle()

    if (existing) { skipped++; continue }

    const { error: insertError } = await svc.from('channel_reservations').insert({
      connection_id: connectionId,
      hotel_id: conn.hotel_id,
      ota_reservation_id: r.id,
      guest_name: r.guest_name,
      guest_email: r.guest_email,
      guest_phone: r.guest_phone,
      check_in: r.check_in,
      check_out: r.check_out,
      adults: r.adults,
      total: r.total,
      currency: r.currency,
      status: r.status,
      raw_data: r.raw,
    })

    if (insertError) {
      console.error('[ChannelSync] Error inserting reservation', r.id, insertError.message)
    } else {
      imported++
    }
  }

  await svc.from('channel_connections').update({ last_sync_at: new Date().toISOString() }).eq('id', connectionId)

  await svc.from('sync_logs').insert({
    connection_id: connectionId,
    hotel_id: conn.hotel_id,
    status: 'success',
    summary: { imported, skipped, total: reservations.length },
  })

  return { success: true, imported, skipped, total: reservations.length }
}
