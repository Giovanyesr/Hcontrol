import { authenticateApiKey, apiSuccess, apiError } from '@/lib/api-auth'
import { createServiceClient } from '@/lib/supabase/service'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const auth = await authenticateApiKey(request)
  if (!auth.authorized) return apiError(auth.error!, auth.status!)

  const url = new URL(request.url)
  const checkIn = url.searchParams.get('check_in')
  const checkOut = url.searchParams.get('check_out')

  const svc = createServiceClient()
  const hotelId = auth.hotel_id!

  const { data: rooms } = await svc.from('rooms').select('*').eq('hotel_id', hotelId)

  let occupiedIds: string[] = []

  if (checkIn && checkOut) {
    const { data: overlapping } = await svc
      .from('checkins')
      .select('room_id')
      .eq('hotel_id', hotelId)
      .eq('status', 'active')
      .lt('check_in_at', `${checkOut}T23:59:59`)
      .gt('check_out_at', `${checkIn}T00:00:00`)

    occupiedIds = [...new Set((overlapping ?? []).map(c => c.room_id))]

    const { data: overlappingReservations } = await svc
      .from('reservations')
      .select('room_id')
      .eq('hotel_id', hotelId)
      .in('status', ['pending', 'confirmed'])
      .lt('check_in_date', checkOut)
      .gt('check_out_date', checkIn)

    occupiedIds = [...new Set([...occupiedIds, ...(overlappingReservations ?? []).map(r => r.room_id)])]
  }

  occupiedIds = [...new Set([...occupiedIds, ...(rooms ?? []).filter(r => r.status === 'occupied').map(r => r.id)])]

  const available = (rooms ?? []).filter(r => !occupiedIds.includes(r.id) && r.status === 'available')

  return apiSuccess({
    total_rooms: rooms?.length ?? 0,
    available_rooms: available.length,
    rooms: available.map(r => ({
      id: r.id, number: r.number, type: r.type, capacity: r.capacity,
      price_per_night: Number(r.price_per_night), floor: r.floor,
    })),
  })
}
