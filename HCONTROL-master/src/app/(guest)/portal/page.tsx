'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Hotel, User, ArrowRight, ShieldAlert } from 'lucide-react'
import { loginWithDni, getGuestData } from './actions'

export default function GuestLoginPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [dni, setDni] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const validateToken = useCallback(async (token: string) => {
    const result = await getGuestData(token)
    if (result.error) {
      setError(result.error)
      setLoading(false)
      return
    }
    sessionStorage.setItem('guest_token', token)
    sessionStorage.setItem('guest_name', result.guest?.full_name ?? '')
    sessionStorage.setItem('hotel_name', result.hotel?.name ?? '')
    router.replace('/portal/dashboard')
  }, [router])

  useEffect(() => {
    const token = searchParams.get('token')
    if (token) {
      validateToken(token)
    } else {
      setLoading(false)
    }
  }, [searchParams, validateToken])

  const handleLogin = async () => {
    if (dni.trim().length < 6) { setError('Ingresa un DNI válido'); return }
    setLoading(true)
    setError('')
    const result = await loginWithDni(dni.trim())
    if (result.error) { setError(result.error); setLoading(false); return }
    sessionStorage.setItem('guest_token', result.token!)
    sessionStorage.setItem('guest_name', result.guest?.full_name ?? '')
    sessionStorage.setItem('hotel_name', result.hotel?.name ?? '')
    router.replace('/portal/dashboard')
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="mt-4 text-sm text-muted-foreground">Verificando acceso...</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-8">
      <div className="text-center space-y-2">
        <div className="bg-primary/10 p-4 rounded-2xl inline-block mb-2">
          <Hotel className="w-10 h-10 text-primary" />
        </div>
        <h1 className="text-2xl font-bold text-foreground">Portal del Huésped</h1>
        <p className="text-sm text-muted-foreground">Ingresa tu DNI para ver tu estadía</p>
      </div>

      {error && (
        <div className="w-full bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      <div className="w-full space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">Número de DNI</label>
          <div className="relative">
            <User className="absolute left-3 top-3 text-muted-foreground" size={18} />
            <input value={dni} onChange={(e) => setDni(e.target.value.replace(/\D/g, '').slice(0, 8))}
              onKeyDown={(e) => { if (e.key === 'Enter') handleLogin() }}
              placeholder="12345678"
              maxLength={8}
              className="w-full border border-border rounded-xl pl-10 pr-4 py-3 text-lg font-bold tracking-widest text-center" />
          </div>
        </div>

        <button onClick={handleLogin} disabled={loading || dni.length < 6}
          className="w-full bg-primary text-primary-foreground py-3 rounded-xl font-semibold hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2">
          {loading ? 'Verificando...' : 'Ingresar'} <ArrowRight size={18} />
        </button>
      </div>

      <p className="text-xs text-muted-foreground text-center">
        ¿No puedes acceder? Solicita tu enlace en recepción.
      </p>
    </div>
  )
}
