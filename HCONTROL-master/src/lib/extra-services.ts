'use server'

import { createClient } from '@/lib/supabase/server'
import { assertHotelAccess } from '@/lib/supabase/auth-guards'
import { revalidatePath } from 'next/cache'

export async function addExtraService(checkinId: string, hotelId: string, description: string, amount: number, quantity: number) {
  const supabase = await createClient()
  await assertHotelAccess(supabase, hotelId)
  const { data: { user } } = await supabase.auth.getUser()

  const { error } = await supabase.from('extra_services').insert({
    checkin_id: checkinId,
    hotel_id: hotelId,
    description,
    amount,
    quantity,
    created_by: user?.id,
  })

  if (error) throw new Error('Error al agregar servicio: ' + error.message)
  revalidatePath('/hotel/checkin')
  revalidatePath('/recepcion/checkin')
  revalidatePath('/hotel/rooms')
  return { success: true }
}

export async function removeExtraService(serviceId: string, hotelId: string) {
  const supabase = await createClient()
  await assertHotelAccess(supabase, hotelId)

  const { error } = await supabase.from('extra_services').delete().eq('id', serviceId)
  if (error) throw new Error('Error al eliminar servicio: ' + error.message)
  revalidatePath('/hotel/checkin')
  revalidatePath('/recepcion/checkin')
  revalidatePath('/hotel/rooms')
  return { success: true }
}

export async function getExtraServices(checkinId: string, hotelId: string) {
  const supabase = await createClient()
  await assertHotelAccess(supabase, hotelId)

  const { data } = await supabase
    .from('extra_services')
    .select('*')
    .eq('checkin_id', checkinId)
    .order('created_at', { ascending: false })

  return data ?? []
}
