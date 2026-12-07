'use server'

import { createClient } from '@/lib/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { revalidatePath } from 'next/cache'
import { logAction } from '@/lib/audit'
import { mutationRateLimit } from '@/lib/rate-limit'

export async function toggleUserStatus(userId: string, currentStatus: boolean) {
  const rl = await mutationRateLimit(`admin:users:${userId}`)
  if (!rl.allowed) throw new Error('Demasiadas solicitudes, intenta de nuevo en un minuto')
  const supabase = await createClient()

  const { error } = await supabase
    .from('profiles')
    .update({ is_active: !currentStatus })
    .eq('id', userId)

  if (error) {
    console.error('Error toggling user status:', error)
    return { error: error.message }
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('hotel_id')
    .eq('id', userId)
    .single()

  const { data: { user } } = await supabase.auth.getUser()
  if (user && profile) {
    await logAction({
      supabase,
      hotelId: profile.hotel_id,
      userId: user.id,
      action: currentStatus ? 'block_user' : 'unblock_user',
      entity: 'profile',
      entityId: userId,
    })
  }

  revalidatePath('/admin/users')
  return { success: true }
}

export async function resetUserPassword(email: string) {
  const rl = await mutationRateLimit(`admin:users:password:${email}`)
  if (!rl.allowed) throw new Error('Demasiadas solicitudes, intenta de nuevo en un minuto')
  const supabase = await createClient()

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${process.env.NEXT_PUBLIC_APP_URL || 'https://hcontrol.org.pe'}/auth/callback?next=/reset-password`,
  })

  if (error) {
    console.error('Error resetting password:', error)
    return { error: error.message }
  }

  return { success: true }
}

export async function deleteUser(userId: string) {
  const rl = await mutationRateLimit(`admin:users:${userId}`)
  if (!rl.allowed) throw new Error('Demasiadas solicitudes, intenta de nuevo en un minuto')
  const supabase = await createClient()
  const admin = createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )

  const { data: profile } = await supabase
    .from('profiles').select('hotel_id, full_name')
    .eq('id', userId)
    .single()

  // Nullificar FK usando admin client (bypass RLS)
  await admin.from('checkins').update({ created_by: null }).eq('created_by', userId)
  await admin.from('cash_movements').update({ created_by: null }).eq('created_by', userId)
  await admin.from('audit_log').update({ user_id: null }).eq('user_id', userId)
  await admin.from('cash_closures').update({ closed_by: null }).eq('closed_by', userId)

  const { error: profileError } = await admin
    .from('profiles')
    .delete()
    .eq('id', userId)

  if (profileError) return { error: profileError.message }

  const { error: authError } = await admin.auth.admin.deleteUser(userId)
  if (authError) return { error: authError.message }

  const { data: { user } } = await supabase.auth.getUser()
  if (user) {
    await logAction({
      supabase,
      hotelId: profile?.hotel_id ?? '',
      userId: user.id,
      action: 'delete_user',
      entity: 'profile',
      entityId: userId,
      details: { deleted_user: profile?.full_name },
    })
  }

  revalidatePath('/admin/users')
  return { success: true }
}
