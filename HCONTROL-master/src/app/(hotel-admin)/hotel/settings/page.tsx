'use client'

import { useEffect, useState, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useUser } from '@/hooks/useUser'
import { Upload, Building2, MapPin, Phone, FileText, CreditCard, Calendar, Palette, ShieldCheck, QrCode, KeyRound, Eye, EyeOff } from 'lucide-react'
import { toast } from 'sonner'
import type { PlanConfig } from '@/lib/utils/plans'
import { getPlans } from '@/app/(super-admin)/admin/plans/actions'
import { THEMES, type ThemeId } from '@/lib/themes'
import { useTheme } from '@/components/ThemeProvider'
import type { Hotel } from '@/types'
import { uploadLogo, getRoomTypes, addRoomType, removeRoomType } from './actions'
import { fmtDate } from '@/lib/utils/dates'

export default function SettingsPage() {
  const { profile } = useUser()
  const { themeId, setTheme } = useTheme()
  const [hotel, setHotel] = useState<Hotel | null>(null)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const [plans, setPlans] = useState<PlanConfig[]>([])
  const [roomTypes, setRoomTypes] = useState<{ name: string; label: string }[]>([])
  const [toggling, setToggling] = useState<string | null>(null)

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)

  // 2FA state
  const [totpEnabled, setTotpEnabled] = useState(false)
  const [showQR, setShowQR] = useState(false)
  const [totpURI, setTotpURI] = useState('')
  const [totpSecret, setTotpSecret] = useState('')
  const [totpToken, setTotpToken] = useState('')
  const [verifying, setVerifying] = useState(false)
  const [showSecret, setShowSecret] = useState(false)

  useEffect(() => {
    if (!profile?.id) return
    const supabase = createClient()
    supabase.from('profiles').select('totp_enabled').eq('id', profile.id).single().then(({ data }) => {
      if (data) setTotpEnabled(data.totp_enabled)
    })
  }, [profile?.id])

  const handleSetupTOTP = async () => {
    const res = await fetch('/api/auth/totp/setup')
    const data = await res.json()
    if (data.error) { toast.error(data.error); return }
    setTotpURI(data.uri)
    setTotpSecret(data.secret)
    setShowQR(true)
    setTotpToken('')
  }

  const handleVerifyTOTP = async () => {
    if (!totpToken) return
    setVerifying(true)
    const res = await fetch('/api/auth/totp/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: totpToken }),
    })
    const data = await res.json()
    setVerifying(false)
    if (data.error) { toast.error(data.error); return }
    setTotpEnabled(true)
    setShowQR(false)
    toast.success('2FA activado correctamente')
  }

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword) { toast.error('Completa ambos campos'); return }
    if (newPassword.length < 6) { toast.error('La nueva contraseña debe tener al menos 6 caracteres'); return }
    setChangingPassword(true)
    const supabase = createClient()
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    setChangingPassword(false)
    if (error) { toast.error('Error: ' + error.message); return }
    setCurrentPassword(''); setNewPassword(''); setShowCurrentPassword(false); setShowNewPassword(false)
    toast.success('Contraseña actualizada correctamente')
  }

  const handleDisableTOTP = async () => {
    const res = await fetch('/api/auth/totp/disable', { method: 'POST' })
    const data = await res.json()
    if (data.error) { toast.error(data.error); return }
    setTotpEnabled(false)
    setTotpURI('')
    setTotpSecret('')
    toast.success('2FA desactivado')
  }

  const ALL_TYPES = [
    { name: 'simple', label: 'Simple' },
    { name: 'doble', label: 'Doble' },
    { name: 'triple', label: 'Triple' },
    { name: 'matrimonial', label: 'Matrimonial' },
    { name: 'familiar', label: 'Familiar' },
    { name: 'suite', label: 'Suite' },
  ]

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const supabase = createClient()
    getPlans().then(setPlans)
    if (!profile?.hotel_id) return
    supabase.from('hotels').select('*').eq('id', profile.hotel_id).single().then(({ data }) => {
      if (data) setHotel(data)
    })
    getRoomTypes(profile.hotel_id).then((res) => {
      if (res.data) setRoomTypes(res.data)
    })
  }, [profile?.hotel_id])

  const [selectedFile, setSelectedFile] = useState<File | null>(null)

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSelectedFile(e.target.files?.[0] ?? null)
  }

  const handleUpload = async () => {
    if (!selectedFile || !profile?.hotel_id) return

    setUploading(true)
    const formData = new FormData()
    formData.append('logo', selectedFile)

    const result = await uploadLogo(profile.hotel_id, formData)
    if (result.error) {
      toast.error('Error: ' + result.error)
    } else {
      toast.success('Logo actualizado')
      setHotel(prev => prev ? { ...prev, logo_url: result.url } : prev)
      window.dispatchEvent(new CustomEvent('logo-updated'))
      setSelectedFile(null)
      if (fileRef.current) fileRef.current.value = ''
    }
    setUploading(false)
  }

  if (!hotel) return <p className="text-muted-foreground">Cargando...</p>

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Configuración del Hotel</h1>

      <div className="bg-card rounded-xl shadow-sm border border-border p-6">
        <h2 className="text-lg font-semibold mb-4">Información general</h2>
        <div className="grid grid-cols-2 gap-6">
          <div className="flex items-center gap-3">
            <Building2 className="w-5 h-5 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Nombre</p>
              <p className="font-medium">{hotel.name}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <FileText className="w-5 h-5 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">RUC</p>
              <p className="font-medium">{hotel.ruc || '—'}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <MapPin className="w-5 h-5 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Dirección</p>
              <p className="font-medium">{hotel.address || '—'}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <MapPin className="w-5 h-5 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Ciudad</p>
              <p className="font-medium">{hotel.city || '—'}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Phone className="w-5 h-5 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Teléfono</p>
              <p className="font-medium">{hotel.phone || '—'}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <CreditCard className="w-5 h-5 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Plan</p>
              <p className="font-medium">{plans.find(p => p.name === hotel.plan)?.label ?? hotel.plan}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Calendar className="w-5 h-5 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Vencimiento del plan</p>
              <p className="font-medium">{hotel.plan_expires_at ? fmtDate(hotel.plan_expires_at) : '—'}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-card rounded-xl shadow-sm border border-border p-6">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2"><KeyRound size={18} /> Cambiar contraseña</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">Contraseña actual</label>
            <div className="flex items-center border border-border rounded-lg px-3 py-2">
              <input type={showCurrentPassword ? 'text' : 'password'} value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="flex-1 outline-none bg-transparent text-sm text-foreground placeholder:text-muted-foreground" placeholder="••••••••" />
              <button type="button" onClick={() => setShowCurrentPassword(!showCurrentPassword)} className="text-muted-foreground hover:text-foreground ml-2">
                {showCurrentPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">Nueva contraseña</label>
            <div className="flex items-center border border-border rounded-lg px-3 py-2">
              <input type={showNewPassword ? 'text' : 'password'} value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="flex-1 outline-none bg-transparent text-sm text-foreground placeholder:text-muted-foreground" placeholder="Mín. 6 caracteres" />
              <button type="button" onClick={() => setShowNewPassword(!showNewPassword)} className="text-muted-foreground hover:text-foreground ml-2">
                {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
        </div>
        <button onClick={handleChangePassword} disabled={!currentPassword || !newPassword || changingPassword}
          className="mt-4 flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-50">
          <KeyRound size={16} /> {changingPassword ? 'Actualizando...' : 'Actualizar contraseña'}
        </button>
      </div>

      <div className="bg-card rounded-xl shadow-sm border border-border p-6">
        <h2 className="text-lg font-semibold mb-4">Logo del hotel</h2>
        {hotel.logo_url && (
          <img src={hotel.logo_url} alt="Logo" className="h-20 mb-4 object-contain rounded-lg border border-border" />
        )}
        <div className="flex items-center gap-3">
          <input ref={fileRef} type="file" accept=".png" onChange={handleFileSelect}
            className="text-sm" />
          <button onClick={handleUpload} disabled={!selectedFile || uploading}
            className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-50">
            <Upload size={16} /> {uploading ? 'Subiendo...' : 'Agregar logo'}
          </button>
        </div>
      </div>

      <div className="bg-card rounded-xl shadow-sm border border-border p-6">
        <h2 className="text-lg font-semibold mb-4">Tipos de Habitación</h2>
        <p className="text-sm text-muted-foreground mb-4">Selecciona los tipos de habitación que ofrece tu hotel. Solo estos aparecerán al registrar una habitación.</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {ALL_TYPES.map((t) => {
            const enabled = roomTypes.some(rt => rt.name === t.name)
            return (
              <label key={t.name} className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${
                enabled ? 'border-primary bg-primary/5' : 'border-border hover:border-muted-foreground/30'
              }`}>
                <input type="checkbox" checked={enabled} disabled={toggling === t.name}
                  onChange={async () => {
                    if (!profile?.hotel_id) return
                    setToggling(t.name)
                    if (enabled) {
                      const res = await removeRoomType(profile.hotel_id, t.name)
                      if (res.error) { toast.error(res.error); setToggling(null); return }
                      setRoomTypes(prev => prev.filter(rt => rt.name !== t.name))
                    } else {
                      const res = await addRoomType(profile.hotel_id, t.name, t.label)
                      if (res.error) { toast.error(res.error); setToggling(null); return }
                      setRoomTypes(prev => [...prev, { name: t.name, label: t.label }])
                    }
                    setToggling(null)
                  }}
                  className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary cursor-pointer" />
                <span className={`text-sm font-medium ${enabled ? 'text-foreground' : 'text-muted-foreground'}`}>{t.label}</span>
              </label>
            )
          })}
        </div>
      </div>

      <div className="bg-card rounded-xl shadow-sm border border-border p-6">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2"><Palette size={18} /> Tema del hotel</h2>
        <p className="text-sm text-muted-foreground mb-4">Elige un color primario y tema para tu hotel. Todos los usuarios lo verán.</p>
        <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
          {(Object.entries(THEMES) as [ThemeId, typeof THEMES['default']][]).map(([id, theme]) => (
            <button
              key={id}
              onClick={async () => {
                if (!profile?.hotel_id) return
                try {
                  await setTheme(profile.hotel_id, id)
                  setHotel(prev => prev ? { ...prev, theme: id } : prev)
                  toast.success(`Tema "${theme.name}" aplicado`)
                } catch {
                  toast.error('Error al cambiar tema')
                }
              }}
              className={`relative flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all ${
                (hotel.theme || themeId) === id
                  ? 'border-primary ring-2 ring-primary/20'
                  : 'border-border hover:border-muted-foreground/30'
              }`}
            >
              <div className="flex gap-1">
                <div className="w-5 h-5 rounded-full" style={{ backgroundColor: theme.primary }} />
                <div className="w-5 h-5 rounded-full" style={{ backgroundColor: theme.sidebar }} />
              </div>
              <span className="text-xs font-medium text-muted-foreground">{theme.name}</span>
              {(hotel.theme || themeId) === id && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-primary rounded-full flex items-center justify-center">
                  <span className="text-primary-foreground text-[8px]">✓</span>
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-card rounded-xl shadow-sm border border-border p-6">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2"><ShieldCheck size={18} /> Autenticación de dos factores (2FA)</h2>
        <p className="text-sm text-muted-foreground mb-4">Protege tu cuenta con un código adicional desde tu aplicación de autenticación.</p>
        {totpEnabled ? (
          <div className="flex items-center justify-between bg-green-50 border border-green-200 rounded-xl p-4">
            <div>
              <p className="font-semibold text-green-800">✓ 2FA activo</p>
              <p className="text-xs text-green-600">Se solicitará un código TOTP adicional al iniciar sesión.</p>
            </div>
            <button onClick={handleDisableTOTP}
              className="bg-red-500 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-600">
              Desactivar
            </button>
          </div>
        ) : showQR ? (
          <div className="space-y-4">
            <div className="bg-muted rounded-xl p-4 text-center">
              <p className="text-sm font-medium mb-2">Escanea este código con tu app de autenticación</p>
              <p className="text-xs text-muted-foreground mb-3">Google Authenticator, Authy, Microsoft Authenticator, etc.</p>
              <div className="inline-block bg-white p-3 rounded-xl border border-border">
                <img src={`https://api.qrserver.com/v1/create-qr-code/?data=${encodeURIComponent(totpURI)}&size=200x200`} alt="TOTP QR" className="w-48 h-48" />
              </div>
              <div className="mt-3 flex items-center justify-center gap-2 text-xs">
                <code className="bg-background px-3 py-1 rounded border border-border font-mono text-xs">{totpSecret}</code>
                <button onClick={() => navigator.clipboard.writeText(totpSecret)}
                  className="text-primary hover:underline">
                  Copiar
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input value={totpToken} onChange={(e) => setTotpToken(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Código de 6 dígitos" maxLength={6}
                className="flex-1 border border-border rounded-lg px-3 py-2 text-sm text-center font-mono tracking-widest" />
              <button onClick={handleVerifyTOTP} disabled={totpToken.length !== 6 || verifying}
                className="bg-primary text-primary-foreground px-6 py-2 rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-50">
                {verifying ? '...' : 'Verificar'}
              </button>
            </div>
            <button onClick={() => setShowQR(false)}
              className="text-xs text-muted-foreground hover:text-foreground">
              Cancelar
            </button>
          </div>
        ) : (
          <button onClick={handleSetupTOTP}
            className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:opacity-90">
            <QrCode size={16} /> Activar 2FA
          </button>
        )}
      </div>
    </div>
  )
}
