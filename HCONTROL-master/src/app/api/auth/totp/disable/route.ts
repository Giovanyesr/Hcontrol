import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autenticado' }, { status: 401 })

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (!profile?.role?.startsWith('admin') && profile?.role !== 'super_admin') {
    return NextResponse.json({ error: 'Solo administradores' }, { status: 403 })
  }

  await supabase.from('profiles').update({ totp_secret: null, totp_enabled: false }).eq('id', user.id)

  return NextResponse.json({ success: true, message: '2FA desactivado' })
}
