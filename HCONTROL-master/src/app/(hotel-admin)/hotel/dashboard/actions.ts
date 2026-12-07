'use server'

import { createServiceClient } from '@/lib/supabase/service'
import { getCachedOrFetch } from '@/lib/cache'

export async function getDashboardData(hotelId: string) {
  return getCachedOrFetch(`dashboard:${hotelId}`, 30, async () => {
    const svc = createServiceClient()
    const { data: result, error } = await svc.rpc('get_dashboard_data', { p_hotel_id: hotelId })
    if (error) throw new Error(error.message)
    return result
  })
}

export async function getAllDashboardData(hotelId: string) {
  return getCachedOrFetch(`alldash:${hotelId}`, 30, async () => {
    const svc = createServiceClient()
    const [{ data: result, error }, { data: checkins }, { data: prevMovs }, { data: hotelCheck }] = await Promise.all([
      svc.rpc('get_dashboard_data', { p_hotel_id: hotelId }),
      svc.from('checkins')
        .select('*, guests(full_name), rooms(number)')
        .eq('hotel_id', hotelId)
        .order('created_at', { ascending: false })
        .limit(5),
      svc.from('cash_movements')
        .select('created_at, amount, type')
        .eq('hotel_id', hotelId)
        .gte('created_at', new Date(Date.now() - 14 * 86400000).toISOString())
        .lt('created_at', new Date(Date.now() - 7 * 86400000).toISOString()),
      svc.from('hotels').select('onboarding_completed').eq('id', hotelId).single(),
    ])
    if (error) throw new Error(error.message)
    if (result && typeof result === 'object' && 'error' in result) throw new Error((result as any).error)

    const weekdays: Record<string, string> = { Mon: 'Lun', Tue: 'Mar', Wed: 'Mié', Thu: 'Jue', Fri: 'Vie', Sat: 'Sáb', Sun: 'Dom' }
    const grouped: Record<string, { income: number; expense: number }> = {}
    for (const m of (prevMovs ?? []) as any[]) {
      const date = new Date(m.created_at)
      const dayKey = date.toISOString().split('T')[0]
      if (!grouped[dayKey]) grouped[dayKey] = { income: 0, expense: 0 }
      if (m.type === 'income') grouped[dayKey].income += Number(m.amount)
      else grouped[dayKey].expense += Number(m.amount)
    }
    const prevWeek = Object.entries(grouped).map(([date, vals]) => {
      const enDay = new Date(date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' })
      return { label: weekdays[enDay] ?? enDay.slice(0, 3), income: vals.income, expense: vals.expense }
    })

    return {
      result: result as any,
      checkins: checkins ?? [],
      prevWeek,
      onboardingCompleted: hotelCheck?.onboarding_completed ?? false,
    }
  })
}
