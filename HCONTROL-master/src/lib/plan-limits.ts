import { createServiceClient } from '@/lib/supabase/service'
import { getCachedOrFetch } from '@/lib/cache'

export interface PlanLimits {
  max_rooms: number
  max_staff: number
  has_facturacion: boolean
  max_monthly_invoices: number
}

export async function getPlanLimits(planName: string | null | undefined): Promise<PlanLimits> {
  if (!planName) return { max_rooms: 0, max_staff: 0, has_facturacion: false, max_monthly_invoices: 0 }

  const plans = await getAllPlans()
  return plans[planName] ?? { max_rooms: 0, max_staff: 0, has_facturacion: false, max_monthly_invoices: 0 }
}

let cachedAllPlans: Record<string, PlanLimits> | null = null

async function getAllPlans(): Promise<Record<string, PlanLimits>> {
  if (cachedAllPlans) return cachedAllPlans

  const svc = createServiceClient()
  const rows = await getCachedOrFetch<any[]>('plan_limits', 300, async () => {
    const { data } = await svc.from('plans').select('name, max_rooms, max_staff, has_facturacion, max_monthly_invoices')
    return data ?? []
  })

  const map: Record<string, PlanLimits> = {}
  for (const row of rows) {
    map[row.name] = {
      max_rooms: row.max_rooms,
      max_staff: row.max_staff,
      has_facturacion: row.has_facturacion,
      max_monthly_invoices: row.max_monthly_invoices,
    }
  }
  cachedAllPlans = map
  return map
}

export function clearPlanLimitsCache(): void {
  cachedAllPlans = null
}

export async function checkRoomLimit(hotelId: string): Promise<{ allowed: boolean; error?: string }> {
  const svc = createServiceClient()
  const { data: hotel } = await svc.from('hotels').select('plan').eq('id', hotelId).single()
  if (!hotel) return { allowed: false, error: 'Hotel no encontrado' }

  const limits = await getPlanLimits(hotel.plan)
  const { count } = await svc.from('rooms').select('*', { count: 'exact', head: true }).eq('hotel_id', hotelId)
  if ((count ?? 0) >= limits.max_rooms) {
    return { allowed: false, error: `Límite de ${limits.max_rooms} habitaciones alcanzado para tu plan. Actualiza a un plan superior.` }
  }
  return { allowed: true }
}

export async function checkStaffLimit(hotelId: string): Promise<{ allowed: boolean; error?: string }> {
  const svc = createServiceClient()
  const { data: hotel } = await svc.from('hotels').select('plan').eq('id', hotelId).single()
  if (!hotel) return { allowed: false, error: 'Hotel no encontrado' }

  const limits = await getPlanLimits(hotel.plan)
  const { count } = await svc.from('profiles').select('*', { count: 'exact', head: true }).eq('hotel_id', hotelId)
  if ((count ?? 0) >= limits.max_staff) {
    return { allowed: false, error: `Límite de ${limits.max_staff} usuarios alcanzado para tu plan. Actualiza a un plan superior.` }
  }
  return { allowed: true }
}

export async function checkMonthlyInvoiceLimit(hotelId: string): Promise<{ allowed: boolean; error?: string }> {
  const svc = createServiceClient()
  const { data: hotel } = await svc.from('hotels').select('plan').eq('id', hotelId).single()
  if (!hotel) return { allowed: false, error: 'Hotel no encontrado' }

  const limits = await getPlanLimits(hotel.plan)
  if (!limits.has_facturacion) {
    return { allowed: false, error: 'Tu plan no incluye facturación electrónica. Actualiza a Pro.' }
  }

  const startOfMonth = new Date()
  startOfMonth.setDate(1)
  startOfMonth.setHours(0, 0, 0, 0)
  const { count } = await svc
    .from('invoices')
    .select('*', { count: 'exact', head: true })
    .eq('hotel_id', hotelId)
    .gte('created_at', startOfMonth.toISOString())

  if ((count ?? 0) >= limits.max_monthly_invoices) {
    return { allowed: false, error: `Límite mensual de ${limits.max_monthly_invoices} comprobantes alcanzado.` }
  }
  return { allowed: true }
}

export async function getPlanUsage(hotelId: string) {
  const svc = createServiceClient()
  const { data: hotel } = await svc.from('hotels').select('plan, plan_expires_at').eq('id', hotelId).single()
  if (!hotel) return null

  const limits = await getPlanLimits(hotel.plan)

  const { count: roomCount } = await svc.from('rooms').select('*', { count: 'exact', head: true }).eq('hotel_id', hotelId)
  const { count: staffCount } = await svc.from('profiles').select('*', { count: 'exact', head: true }).eq('hotel_id', hotelId)

  const startOfMonth = new Date()
  startOfMonth.setDate(1)
  startOfMonth.setHours(0, 0, 0, 0)
  const { count: invoiceCount } = await svc
    .from('invoices')
    .select('*', { count: 'exact', head: true })
    .eq('hotel_id', hotelId)
    .gte('created_at', startOfMonth.toISOString())

  return {
    plan: hotel.plan,
    plan_expires_at: hotel.plan_expires_at,
    limits,
    usage: {
      rooms: roomCount ?? 0,
      staff: staffCount ?? 0,
      monthly_invoices: invoiceCount ?? 0,
    },
    blocked: {
      rooms: (roomCount ?? 0) >= limits.max_rooms,
      staff: (staffCount ?? 0) >= limits.max_staff,
      invoices: (invoiceCount ?? 0) >= limits.max_monthly_invoices || !limits.has_facturacion,
    },
  }
}
