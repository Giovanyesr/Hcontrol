'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getGuestInvoices } from '../actions'
import { ArrowLeft, FileText, Receipt, ExternalLink } from 'lucide-react'
import Link from 'next/link'

export default function GuestInvoicesPage() {
  const router = useRouter()
  const [invoices, setInvoices] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = sessionStorage.getItem('guest_token')
    if (!token) { router.replace('/portal'); return }
    getGuestInvoices(token).then(data => { setInvoices(data); setLoading(false) })
  }, [router])

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/portal/dashboard" className="p-2 hover:bg-muted rounded-lg">
          <ArrowLeft size={20} />
        </Link>
        <h1 className="text-xl font-bold">Mis Comprobantes</h1>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : invoices.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Receipt size={40} className="mx-auto mb-3 opacity-30" />
          <p>No tienes comprobantes emitidos.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {invoices.map((inv) => (
            <div key={inv.id} className="bg-white rounded-xl border border-border p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 font-semibold">
                  {inv.tipo === 'boleta' ? <Receipt size={16} /> : <FileText size={16} />}
                  {inv.serie}-{String(inv.numero).padStart(3, '0')}
                </span>
                <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                  inv.estado === 'ACEPTADO' ? 'bg-green-100 text-green-700' :
                  inv.estado === 'anulada' ? 'bg-gray-200 text-gray-500 line-through' : 'bg-yellow-100 text-yellow-700'
                }`}>{inv.estado}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{new Date(inv.created_at).toLocaleDateString('es-PE')}</span>
                <span className="font-bold">S/ {Number(inv.monto).toFixed(2)}</span>
              </div>
              {inv.pdf_url && (
                <a href={inv.pdf_url} target="_blank" rel="noreferrer"
                  className="flex items-center justify-center gap-2 w-full bg-primary/10 text-primary py-2 rounded-lg text-sm font-medium hover:bg-primary/20">
                  <ExternalLink size={16} /> Ver PDF
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
