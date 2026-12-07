'use client'

import { useEffect, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

const INACTIVITY_LIMIT = 30 * 60 * 1000 // 30 minutes

export function useSessionTimeout() {
  const router = useRouter()
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const resetTimer = () => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(async () => {
      const supabase = createClient()
      await supabase.auth.signOut({ scope: 'local' })
      router.replace('/login')
    }, INACTIVITY_LIMIT)
  }

  useEffect(() => {
    const events = ['mousedown', 'keydown', 'touchstart', 'scroll']
    resetTimer()
    for (const e of events) window.addEventListener(e, resetTimer)
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      for (const e of events) window.removeEventListener(e, resetTimer)
    }
  }, [router])
}
