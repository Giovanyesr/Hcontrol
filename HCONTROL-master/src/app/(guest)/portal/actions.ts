'use server'

import { createServiceClient } from '@/lib/supabase/service'
import { createClient } from '@/lib/supabase/client'

export async function loginWithDni(dni: string) {
  const supabase = createClient()
  const svc = createServiceClient()

  const { data: guest } = await svc
    .from('guests')
    .select('*, hotels!inner(name, logo_url)')
    .eq('dni', dni)
    .order('created_at', { ascending: false })
    .limit(1)
    .single()

  if (!guest) return { error: 'Huésped no encontrado. Verifica tu DNI.' }

  const token = crypto.randomUUID()
  const expiresAt = new Date(Date.now() + 7 * 86400000).toISOString()

  const { error: insertError } = await svc.from('guest_tokens').insert({
    guest_id: guest.id,
    hotel_id: guest.hotel_id,
    token,
    expires_at: expiresAt,
  })

  if (insertError) return { error: 'Error al generar acceso' }

  return {
    token,
    guest: {
      id: guest.id,
      full_name: guest.full_name,
      dni: guest.dni,
    },
    hotel: {
      id: guest.hotel_id,
      name: (guest as any).hotels?.name ?? '',
      logo_url: (guest as any).hotels?.logo_url ?? '',
    },
  }
}

export async function getGuestData(token: string) {
  const svc = createServiceClient()

  const { data: tokenRow } = await svc
    .from('guest_tokens')
    .select('*, guests!inner(*), hotels!inner(name, logo_url, address, phone)')
    .eq('token', token)
    .single()

  if (!tokenRow) return { error: 'Token inválido' }
  if (new Date(tokenRow.expires_at) < new Date()) return { error: 'Token expirado. Solicita uno nuevo en recepción.' }

  return {
    guest: (tokenRow as any).guests,
    hotel: (tokenRow as any).hotels,
  }
}

export async function getGuestInvoices(token: string) {
  const svc = createServiceClient()

  const { data: tokenRow } = await svc
    .from('guest_tokens')
    .select('guest_id, hotel_id')
    .eq('token', token)
    .single()

  if (!tokenRow) return []

  const { data: checkins } = await svc
    .from('checkins')
    .select('id')
    .eq('hotel_id', tokenRow.hotel_id)
    .eq('guest_id', tokenRow.guest_id)

  const checkinIds = (checkins ?? []).map(c => c.id)
  if (checkinIds.length === 0) return []

  const { data: invoices } = await svc
    .from('invoices')
    .select('*')
    .in('checkin_id', checkinIds)
    .order('created_at', { ascending: false })

  return invoices ?? []
}

export async function getGuestHistory(token: string) {
  const svc = createServiceClient()

  const { data: tokenRow } = await svc
    .from('guest_tokens')
    .select('guest_id, hotel_id')
    .eq('token', token)
    .single()

  if (!tokenRow) return []

  const { data: checkins } = await svc
    .from('checkins')
    .select('*, rooms!inner(number, type)')
    .eq('hotel_id', tokenRow.hotel_id)
    .eq('guest_id', tokenRow.guest_id)
    .order('check_in_at', { ascending: false })

  return (checkins ?? []).map(c => ({
    id: c.id,
    room_number: (c as any).rooms?.number ?? '',
    room_type: (c as any).rooms?.type ?? '',
    check_in_at: c.check_in_at,
    check_out_at: c.check_out_at,
    nights: c.nights,
    total_price: c.total_price,
    status: c.status,
  }))
}

export async function getActiveStay(token: string) {
  const svc = createServiceClient()

  const { data: tokenRow } = await svc
    .from('guest_tokens')
    .select('guest_id, hotel_id')
    .eq('token', token)
    .single()

  if (!tokenRow) return null

  const { data: checkin } = await svc
    .from('checkins')
    .select('*, rooms!inner(number, type, floor), reservations!left(check_in_date, check_out_date)')
    .eq('hotel_id', tokenRow.hotel_id)
    .eq('guest_id', tokenRow.guest_id)
    .eq('status', 'active')
    .single()

  return checkin ? {
    id: checkin.id,
    room_number: (checkin as any).rooms?.number ?? '',
    room_type: (checkin as any).rooms?.type ?? '',
    floor: (checkin as any).rooms?.floor ?? '',
    check_in_at: checkin.check_in_at,
    check_out_at: checkin.check_out_at,
    nights: checkin.nights,
    total_price: checkin.total_price,
    payment_method: checkin.payment_method,
    reservation: (checkin as any).reservations,
  } : null
}

export async function submitPreCheckin(token: string, data: {
  vehicle_plate?: string
  adults?: number
  children?: number
  notes?: string
}) {
  const svc = createServiceClient()

  const { data: tokenRow } = await svc
    .from('guest_tokens')
    .select('guest_id, hotel_id')
    .eq('token', token)
    .single()

  if (!tokenRow) return { error: 'Token inválido' }

  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)

  const { error } = await svc.from('pre_checkins').insert({
    hotel_id: tokenRow.hotel_id,
    guest_id: tokenRow.guest_id,
    check_in_date: tomorrow.toISOString().split('T')[0],
    check_out_date: new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0],
    adults: data.adults ?? 1,
    children: data.children ?? 0,
    vehicle_plate: data.vehicle_plate ?? null,
    notes: data.notes ?? null,
  })

  if (error) return { error: 'Error al enviar pre-check-in: ' + error.message }
  return { success: true }
}
