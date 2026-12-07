import { authenticateApiKey, apiSuccess, apiError } from '@/lib/api-auth'
import { createServiceClient } from '@/lib/supabase/service'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const auth = await authenticateApiKey(request)
  if (!auth.authorized) return apiError(auth.error!, auth.status!)

  const svc = createServiceClient()
  const { data } = await svc
    .from('hotels')
    .select('id, name, ruc, address, city, phone, logo_url, status, plan')
    .eq('id', auth.hotel_id)
    .single()

  return apiSuccess(data)
}
