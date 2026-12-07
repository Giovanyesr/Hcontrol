import { getPlanLimits } from '@/lib/plan-limits'

// Mock Supabase service client for unit testing plan-limits
jest.mock('@/lib/supabase/service', () => ({
  createServiceClient: () => ({
    from: () => ({
      select: () => Promise.resolve({
        data: [
          { name: 'basico_mensual', max_rooms: 10, max_staff: 3, has_facturacion: false, max_monthly_invoices: 0 },
          { name: 'basico_trimestral', max_rooms: 10, max_staff: 3, has_facturacion: false, max_monthly_invoices: 0 },
          { name: 'basico_semestral', max_rooms: 10, max_staff: 3, has_facturacion: false, max_monthly_invoices: 0 },
          { name: 'basico_anual', max_rooms: 10, max_staff: 3, has_facturacion: false, max_monthly_invoices: 0 },
          { name: 'pro_mensual', max_rooms: 50, max_staff: 10, has_facturacion: true, max_monthly_invoices: 500 },
          { name: 'pro_trimestral', max_rooms: 50, max_staff: 10, has_facturacion: true, max_monthly_invoices: 500 },
          { name: 'pro_semestral', max_rooms: 50, max_staff: 10, has_facturacion: true, max_monthly_invoices: 500 },
          { name: 'pro_anual', max_rooms: 50, max_staff: 10, has_facturacion: true, max_monthly_invoices: 500 },
        ]
      })
    })
  })
}))

describe('getPlanLimits', () => {
  it('debe retornar límites correctos para plan básico', async () => {
    const limits = await getPlanLimits('basico_mensual')
    expect(limits.max_rooms).toBe(10)
    expect(limits.max_staff).toBe(3)
    expect(limits.has_facturacion).toBe(false)
    expect(limits.max_monthly_invoices).toBe(0)
  })

  it('debe retornar límites correctos para plan pro', async () => {
    const limits = await getPlanLimits('pro_mensual')
    expect(limits.max_rooms).toBe(50)
    expect(limits.max_staff).toBe(10)
    expect(limits.has_facturacion).toBe(true)
    expect(limits.max_monthly_invoices).toBe(500)
  })

  it('debe aplicar mismos límites para todas las variantes básicas', async () => {
    for (const plan of ['basico_mensual', 'basico_trimestral', 'basico_semestral', 'basico_anual']) {
      const limits = await getPlanLimits(plan)
      expect(limits.max_rooms).toBe(10)
      expect(limits.max_staff).toBe(3)
      expect(limits.has_facturacion).toBe(false)
    }
  })

  it('debe aplicar mismos límites para todas las variantes pro', async () => {
    for (const plan of ['pro_mensual', 'pro_trimestral', 'pro_semestral', 'pro_anual']) {
      const limits = await getPlanLimits(plan)
      expect(limits.max_rooms).toBe(50)
      expect(limits.max_staff).toBe(10)
      expect(limits.has_facturacion).toBe(true)
      expect(limits.max_monthly_invoices).toBe(500)
    }
  })

  it('debe retornar límites en cero para plan nulo', async () => {
    const limits = await getPlanLimits(null)
    expect(limits.max_rooms).toBe(0)
    expect(limits.max_staff).toBe(0)
    expect(limits.has_facturacion).toBe(false)
  })

  it('debe retornar límites en cero para plan undefined', async () => {
    const limits = await getPlanLimits(undefined)
    expect(limits.max_rooms).toBe(0)
    expect(limits.max_staff).toBe(0)
  })

  it('debe retornar límites en cero para plan desconocido', async () => {
    const limits = await getPlanLimits('plan_inexistente')
    expect(limits.max_rooms).toBe(0)
    expect(limits.max_staff).toBe(0)
  })
})
