'use server'

import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { assertHotelAccess } from '@/lib/supabase/auth-guards'
import { checkRoomLimit, checkStaffLimit } from '@/lib/plan-limits'
import { normalizeRoomType } from '@/lib/supabase/checkin-actions'
import { revalidatePath } from 'next/cache'

export async function createRoom(data: {
  hotel_id: string
  number: string
  type: string
  capacity: number
  price_per_night: number
  floor: number
  description?: string
  status?: string
}) {
  const supabase = await createClient()
  await assertHotelAccess(supabase, data.hotel_id)

  const limitCheck = await checkRoomLimit(data.hotel_id)
  if (!limitCheck.allowed) throw new Error(limitCheck.error)

  const { error } = await supabase.from('rooms').insert({
    hotel_id: data.hotel_id,
    number: data.number,
    type: data.type,
    capacity: data.capacity,
    price_per_night: data.price_per_night,
    floor: data.floor,
    description: data.description || null,
    status: data.status || 'available',
  })

  if (error) throw new Error('Error al crear habitación: ' + error.message)
  revalidatePath('/hotel/rooms')
  revalidatePath('/recepcion/rooms')
  return { success: true }
}

export async function updateRoom(data: {
  id: string
  hotel_id: string
  number: string
  type: string
  capacity: number
  price_per_night: number
  floor: number
  description?: string
  status?: string
}) {
  const supabase = await createClient()
  await assertHotelAccess(supabase, data.hotel_id)

  await normalizeRoomType(data.id, data.hotel_id)
  const { error } = await supabase.from('rooms').update({
    number: data.number,
    type: data.type,
    capacity: data.capacity,
    price_per_night: data.price_per_night,
    floor: data.floor,
    description: data.description || null,
    status: data.status || 'available',
  }).eq('id', data.id)

  if (error) throw new Error('Error al actualizar: ' + error.message)
  revalidatePath('/hotel/rooms')
  revalidatePath('/recepcion/rooms')
  return { success: true }
}

export async function fetchUpcomingReservations(hotelId: string) {
  const supabase = await createClient()
  await assertHotelAccess(supabase, hotelId)
  const svc = createServiceClient()
  const { data } = await svc
    .from('reservations')
    .select('*, rooms(number, type), guests(full_name)')
    .eq('hotel_id', hotelId)
    .in('status', ['pending', 'confirmed'])
    .gte('check_in_date', new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' }))
    .order('check_in_date', { ascending: true })
    .limit(100)
  return data || []
}
