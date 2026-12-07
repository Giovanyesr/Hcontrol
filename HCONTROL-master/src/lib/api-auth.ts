import { createServiceClient } from '@/lib/supabase/service'
import { rateLimit } from '@/lib/rate-limit'

export interface ApiAuthResult {
  authorized: boolean
  hotel_id?: string
  error?: string
  status?: number
}

export async function authenticateApiKey(request: Request): Promise<ApiAuthResult> {
  const authHeader = request.headers.get('authorization')
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { authorized: false, error: 'Se requiere API Key en header Authorization: Bearer <key>', status: 401 }
  }

  const apiKey = authHeader.slice(7)
  const svc = createServiceClient()

  const rl = await rateLimit(`api:${apiKey}`, 100, 60_000)
  if (!rl.allowed) {
    return { authorized: false, error: 'Demasiadas solicitudes. Límite: 100/min por API Key.', status: 429 }
  }

  const { data: keyRow } = await svc
    .from('api_keys')
    .select('*, hotels!inner(name, status)')
    .eq('key', apiKey)
    .single()

  if (!keyRow) {
    return { authorized: false, error: 'API Key inválida', status: 401 }
  }

  if (!keyRow.active) {
    return { authorized: false, error: 'API Key desactivada', status: 403 }
  }

  if ((keyRow as any).hotels?.status !== 'active') {
    return { authorized: false, error: 'Hotel suspendido o eliminado', status: 403 }
  }

  await svc.from('api_keys').update({ last_used_at: new Date().toISOString() }).eq('id', keyRow.id)

  return { authorized: true, hotel_id: keyRow.hotel_id }
}

export function apiSuccess(data: unknown, status = 200) {
  return Response.json({ success: true, data }, { status })
}

export function apiError(message: string, status = 400) {
  return Response.json({ success: false, error: message }, { status })
}
