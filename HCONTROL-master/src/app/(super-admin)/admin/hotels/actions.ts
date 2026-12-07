'use server'

import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { revalidatePath } from 'next/cache'
import { logAction } from '@/lib/audit'
import { createHotelSchema, parseAction } from '@/lib/validations'
import { mutationRateLimit } from '@/lib/rate-limit'
import { verifyLucodeToken } from '@/lib/facturacion/lucode'

export async function createHotel(formData: FormData) {
  const rl = await mutationRateLimit('admin:hotels')
  if (!rl.allowed) throw new Error('Demasiadas solicitudes, intenta de nuevo en un minuto')
  const supabase = await createClient()

  const raw = {
    name:    formData.get('name'),
    ruc:     formData.get('ruc'),
    address: formData.get('address'),
    city:    formData.get('city'),
    phone:   formData.get('phone'),
    plan:    formData.get('plan') || 'basico_mensual',
    lucode_token: formData.get('lucode_token') || '',
  }

  const { error: validationError, data: hotelData } = parseAction(createHotelSchema, raw)
  if (validationError || !hotelData) return { error: validationError || 'Datos inválidos' }

  // Verify Lucode token if provided
  if (raw.lucode_token) {
    const verification = await verifyLucodeToken(String(raw.lucode_token))
    if (!verification.valid) {
      return { error: `Token Lucode inválido: ${verification.message}` }
    }
  }

  const { data, error } = await supabase
    .from('hotels')
    .insert({ ...hotelData, status: 'active' })
    .select()
    .single()

  if (error) {
    console.error('Error creating hotel:', error)
    return { error: error.message }
  }

  // Insert fiscal config with token if provided
  if (raw.lucode_token) {
    const svc = createServiceClient()
    await svc.from('hotel_fiscal_config').upsert({
      hotel_id: data.id,
      lucode_token: String(raw.lucode_token),
      serie_boleta: 'B001',
      serie_factura: 'F001',
      enabled: true,
    }, { onConflict: 'hotel_id' })
  }

  const { data: { user } } = await supabase.auth.getUser()
  if (user) {
    await logAction({
      supabase,
      hotelId: data.id,
      userId: user.id,
      action: 'create_hotel',
      entity: 'hotel',
      entityId: data.id,
      metadata: hotelData,
    })
  }

  revalidatePath('/admin/hotels')
  revalidatePath('/admin/dashboard')
  return { data }
}

export async function updateHotelStatus(hotelId: string, status: 'active' | 'suspended') {
  const rl = await mutationRateLimit(`admin:hotels:${hotelId}`)
  if (!rl.allowed) throw new Error('Demasiadas solicitudes, intenta de nuevo en un minuto')
  const supabase = await createClient()
  
  const { error } = await supabase
    .from('hotels')
    .update({ status })
    .eq('id', hotelId)

  if (error) {
    console.error(`Error updating hotel status to ${status}:`, error)
    return { error: error.message }
  }

  const isActive = status === 'active'

  const { error: profileError } = await supabase
    .from('profiles')
    .update({ is_active: isActive })
    .eq('hotel_id', hotelId)

  if (profileError) {
    console.error('Error updating profiles:', profileError)
  }

  const { data: profiles } = await supabase
    .from('profiles')
    .select('id')
    .eq('hotel_id', hotelId)

  if (profiles && profiles.length > 0) {
    const adminClient = createAdminClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    for (const p of profiles) {
      await adminClient.auth.admin.updateUserById(p.id, {
        ban_duration: isActive ? 'none' : '876000h',
      })
      if (!isActive) {
        await adminClient.auth.admin.signOut(p.id)
      }
    }
  }

  const { data: { user } } = await supabase.auth.getUser()
  if (user) {
    await logAction({
      supabase,
      hotelId,
      userId: user.id,
      action: `${status}_hotel`,
      entity: 'hotel',
      entityId: hotelId,
      metadata: { status },
    })
  }

  revalidatePath('/admin/hotels')
  revalidatePath('/admin/dashboard')
  return { success: true }
}

export async function deleteHotel(hotelId: string) {
  const rl = await mutationRateLimit(`admin:hotels:${hotelId}`)
  if (!rl.allowed) throw new Error('Demasiadas solicitudes, intenta de nuevo en un minuto')
  const supabase = await createClient()
  const svc = createServiceClient()

  const { data: { user } } = await supabase.auth.getUser()

  const hotelCheck = await svc.from('hotels').select('name').eq('id', hotelId).single()
  if (!hotelCheck.data) return { error: 'Hotel no encontrado' }

  // Get profile IDs for Auth cleanup
  const { data: profiles } = await svc.from('profiles').select('id').eq('hotel_id', hotelId)

  // Cascade delete in FK order
  try {
    await svc.from('audit_log').delete().eq('hotel_id', hotelId)
    await svc.from('cash_movements').delete().eq('hotel_id', hotelId)
    await svc.from('cash_closures').delete().eq('hotel_id', hotelId)

    const { data: checkins } = await svc.from('checkins').select('id').eq('hotel_id', hotelId)
    const checkinIds = checkins?.map(c => c.id) ?? []
    if (checkinIds.length > 0) {
      await svc.from('extra_services').delete().in('checkin_id', checkinIds)
      await svc.from('invoices').delete().in('checkin_id', checkinIds)
    }
    await svc.from('notas_venta').delete().eq('hotel_id', hotelId)
    await svc.from('invoices').delete().eq('hotel_id', hotelId)
    await svc.from('checkins').delete().eq('hotel_id', hotelId)

    await svc.from('reservations').delete().eq('hotel_id', hotelId)
    await svc.from('hotel_room_types').delete().eq('hotel_id', hotelId)
    await svc.from('hotel_fiscal_config').delete().eq('hotel_id', hotelId)
    await svc.from('rooms').delete().eq('hotel_id', hotelId)
    await svc.from('guests').delete().eq('hotel_id', hotelId)

    // Delete profiles and Auth users
    if (profiles) {
      const adminClient = createAdminClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        { auth: { autoRefreshToken: false, persistSession: false } }
      )
      for (const p of profiles) {
        await svc.from('profiles').delete().eq('id', p.id)
        try { await adminClient.auth.admin.deleteUser(p.id) } catch { /* continue if auth user missing */ }
      }
    }

    await svc.from('hotels').delete().eq('id', hotelId)
  } catch (e: any) {
    console.error('Error during hotel deletion cascade:', e)
    return { error: 'Error al eliminar hotel: ' + (e?.message || 'desconocido') }
  }

  if (user) {
    await logAction({
      supabase,
      hotelId,
      userId: user.id,
      action: 'delete_hotel',
      entity: 'hotel',
      entityId: hotelId,
    })
  }

  revalidatePath('/admin/hotels')
  revalidatePath('/admin/dashboard')
  return { success: true }
}

export async function restoreHotel(hotelId: string) {
  const rl = await mutationRateLimit(`admin:hotels:${hotelId}`)
  if (!rl.allowed) throw new Error('Demasiadas solicitudes, intenta de nuevo en un minuto')
  const supabase = await createClient()

  const { error } = await supabase
    .from('hotels')
    .update({ status: 'active' })
    .eq('id', hotelId)

  if (error) {
    console.error('Error restoring hotel:', error)
    return { error: error.message }
  }

  const { error: profileError } = await supabase
    .from('profiles')
    .update({ is_active: true })
    .eq('hotel_id', hotelId)

  if (profileError) {
    console.error('Error restoring profiles for hotel:', profileError)
  }

  const { data: { user } } = await supabase.auth.getUser()
  if (user) {
    await logAction({
      supabase,
      hotelId,
      userId: user.id,
      action: 'restore_hotel',
      entity: 'hotel',
      entityId: hotelId,
    })
  }

  revalidatePath('/admin/hotels')
  revalidatePath('/admin/dashboard')
  return { success: true }
}
