import { authenticateApiKey, apiSuccess, apiError } from '@/lib/api-auth'
import { createServiceClient } from '@/lib/supabase/service'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const auth = await authenticateApiKey(request)
  if (!auth.authorized) return apiError(auth.error!, auth.status!)

  const url = new URL(request.url)
  const status = url.searchParams.get('status')

  const svc = createServiceClient()
  let query = svc.from('rooms').select('id, number, type, capacity, price_per_night, status, floor, description').eq('hotel_id', auth.hotel_id)

  if (status && ['available', 'occupied', 'cleaning', 'maintenance'].includes(status)) {
    query = query.eq('status', status)
  }

  const { data } = await query.order('floor').order('number')

  return apiSuccess(data ?? [])
}
