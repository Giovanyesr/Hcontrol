'use server'

import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { assertHotelAccess } from '@/lib/supabase/auth-guards'
import { mutationRateLimit } from '@/lib/rate-limit'
import { createReservationSchema, parseAction } from '@/lib/validations'

export async function createReservation(raw: {
  hotel_id: string
  room_id: string
  guest_id: string
  check_in_date: string
  check_out_date: string
  total_price: number
  notes?: string
}) {
  const authClient = await createClient()
  const { data: { user } } = await authClient.auth.getUser()
  if (!user) throw new Error('No autenticado')

  const { data: profile } = await authClient
    .from('profiles').select('hotel_id').eq('id', user.id).single()
  if (!profile || profile.hotel_id !== raw.hotel_id) throw new Error('Acceso denegado')

  const rl = await mutationRateLimit(`reservation:${raw.hotel_id}`)
  if (!rl.allowed) throw new Error('Demasiadas solicitudes, intenta de nuevo en un minuto')

  const { error: validationError, data: validated } = parseAction(createReservationSchema, raw)
  if (validationError || !validated) throw new Error(validationError || 'Datos inválidos')

  const svc = createServiceClient()

  const { data: overlapping } = await svc
    .from('reservations')
    .select('id')
    .eq('hotel_id', validated.hotel_id)
    .eq('room_id', validated.room_id)
    .in('status', ['pending', 'confirmed'])
    .lt('check_in_date', validated.check_out_date)
    .gt('check_out_date', validated.check_in_date)
    .limit(1)

  if (overlapping && overlapping.length > 0) {
    throw new Error('La habitación ya tiene una reserva en esas fechas')
  }

  const { data: activeCheckin } = await svc
    .from('checkins')
    .select('id')
    .eq('hotel_id', validated.hotel_id)
    .eq('room_id', validated.room_id)
    .eq('status', 'active')
    .lt('check_in_at', `${validated.check_out_date}T23:59:59`)
    .gt('check_out_at', `${validated.check_in_date}T00:00:00`)
    .limit(1)

  if (activeCheckin && activeCheckin.length > 0) {
    throw new Error('La habitación está ocupada en esas fechas')
  }

  const { error } = await svc.from('reservations').insert({
    hotel_id: validated.hotel_id,
    room_id: validated.room_id,
    guest_id: validated.guest_id,
    check_in_date: validated.check_in_date,
    check_out_date: validated.check_out_date,
    total_price: validated.total_price,
    status: 'confirmed',
    notes: validated.notes || null,
  })

  if (error) throw new Error('Error al registrar reserva: ' + error.message)

  return { success: true }
}

export async function fetchReservations(hotelId: string) {
  const supabase = await createClient()
  await assertHotelAccess(supabase, hotelId)
  const svc = createServiceClient()
  const { data, error } = await svc
    .from('reservations')
    .select('*, rooms(number, type), guests(full_name)')
    .eq('hotel_id', hotelId)
    .order('check_in_date', { ascending: false })
    .limit(100)

  if (error) throw new Error('Error al cargar reservas')
  return data
}

export async function fetchRoomsWithData(hotelId: string) {
  const supabase = await createClient()
  await assertHotelAccess(supabase, hotelId)
  const svc = createServiceClient()

  const [roomsResult, checkinsResult, reservationsResult] = await Promise.all([
    svc.from('rooms').select('*').eq('hotel_id', hotelId).order('number').limit(100),
    svc.from('checkins').select('*, guests(full_name)').eq('hotel_id', hotelId).eq('status', 'active'),
    svc.from('reservations').select('*, guests(full_name)').eq('hotel_id', hotelId).in('status', ['pending', 'confirmed']).limit(100),
  ])

  if (roomsResult.error) throw new Error('Error al cargar habitaciones')

  return (roomsResult.data || []).map(room => ({
    ...room,
    activeCheckin: checkinsResult.data?.find(c => c.room_id === room.id) || null,
    upcomingReservations: reservationsResult.data?.filter(r => r.room_id === room.id) || [],
  }))
}

export async function updateReservationStatus(reservationId: string, status: string) {
  const svc = createServiceClient()
  const { data: reservation } = await svc.from('reservations').select('hotel_id').eq('id', reservationId).single()
  if (!reservation) throw new Error('Reserva no encontrada')
  const rl = await mutationRateLimit(`reservation:${reservation.hotel_id}`)
  if (!rl.allowed) throw new Error('Demasiadas solicitudes, intenta de nuevo en un minuto')
  const supabase = await createClient()
  await assertHotelAccess(supabase, reservation.hotel_id)
  const { error } = await svc.from('reservations').update({ status }).eq('id', reservationId)
  if (error) throw new Error('Error al actualizar estado')
}

export async function deleteReservation(reservationId: string) {
  const svc = createServiceClient()
  const { data: reservation } = await svc.from('reservations').select('hotel_id').eq('id', reservationId).single()
  if (!reservation) throw new Error('Reserva no encontrada')
  const rl = await mutationRateLimit(`reservation:${reservation.hotel_id}`)
  if (!rl.allowed) throw new Error('Demasiadas solicitudes, intenta de nuevo en un minuto')
  const supabase = await createClient()
  await assertHotelAccess(supabase, reservation.hotel_id)
  const { error } = await svc.from('reservations').delete().eq('id', reservationId)
  if (error) throw new Error('Error al eliminar reserva')
}

export async function fetchRoomsAndReservations(hotelId: string) {
  const supabase = await createClient()
  await assertHotelAccess(supabase, hotelId)
  const svc = createServiceClient()

  const [roomsResult, checkinsResult, reservationsResult] = await Promise.all([
    svc.from('rooms').select('*').eq('hotel_id', hotelId).order('number').limit(100),
    svc.from('checkins').select('*, guests(full_name)').eq('hotel_id', hotelId).eq('status', 'active'),
    svc.from('reservations').select('*, rooms(number, type), guests(full_name)').eq('hotel_id', hotelId).in('status', ['pending', 'confirmed']).limit(100),
  ])

  if (roomsResult.error) throw new Error('Error al cargar habitaciones')

  const rooms = (roomsResult.data || []).map(room => ({
    ...room,
    activeCheckin: checkinsResult.data?.find(c => c.room_id === room.id) || null,
  }))

  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' })
  const upcoming = (reservationsResult.data || []).filter(r => r.check_in_date >= today)

  return { rooms, upcoming }
}
