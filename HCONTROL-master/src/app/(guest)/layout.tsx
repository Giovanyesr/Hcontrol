'use client'

import { useRouter, usePathname } from 'next/navigation'
import { LogOut, ArrowLeft } from 'lucide-react'

export default function GuestPortalLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const isLoginPage = pathname === '/portal'

  const handleLogout = () => {
    sessionStorage.clear()
    router.replace('/portal')
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {!isLoginPage && (
        <div className="max-w-lg mx-auto px-4 pt-4 flex items-center justify-between">
          <button onClick={() => router.back()} className="p-2 hover:bg-gray-200 rounded-lg transition-colors">
            <ArrowLeft size={20} className="text-gray-600" />
          </button>
          <button onClick={handleLogout}
            className="flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors">
            <LogOut size={16} /> Salir
          </button>
        </div>
      )}
      <main className="max-w-lg mx-auto p-4">
        {children}
      </main>
    </div>
  )
}
