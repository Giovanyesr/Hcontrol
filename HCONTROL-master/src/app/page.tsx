import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { redirect } from 'next/navigation'
import { Bed, LogIn, BarChart3, Users, FileText, Globe, ShieldCheck, Zap, CheckCircle, MessageCircle, ArrowRight, Star } from 'lucide-react'
import Link from 'next/link'

const benefits = [
  { icon: Bed, title: 'Gestión de habitaciones', desc: 'Control visual de disponibilidad, estados y precios en tiempo real.' },
  { icon: LogIn, title: 'Check-in / Check-out', desc: 'Flujo optimizado en 4 pasos. Búsqueda por DNI, pago y factura en segundos.' },
  { icon: BarChart3, title: 'Reportes financieros', desc: 'Dashboard con KPIs, balance mensual, ocupación y exportación a Excel.' },
  { icon: Users, title: 'Portal del huésped', desc: 'Pre-check-in, historial y descarga de facturas desde el celular.' },
  { icon: FileText, title: 'Facturación SUNAT', desc: 'Boletas y facturas electrónicas con Lucode API. Notas de crédito incluidas.' },
  { icon: Globe, title: 'Channel Manager', desc: 'Conecta Booking.com y sincroniza reservas automáticamente.' },
]

// EDITAR AQUÍ: Actualiza este número manualmente cada vez que cierres una venta
const CUPOS_RESTANTES = 10;

const plans = [
  { 
    name: 'Básico Mensual', 
    price: 45, 
    desc: 'Precio especial para los primeros clientes de HControl. Sube cuando alcancemos los primeros 10 hoteles.', 
    launchTag: 'Precio de lanzamiento — válido por tiempo limitado',
    features: ['Hasta 10 habitaciones', 'Hasta 3 usuarios', 'Gestión de reservas', 'Caja y cierres diarios', 'Reportes básicos', 'Portal del huésped'], 
    highlight: false,
    showCounter: false
  },
  { 
    name: 'Pro Mensual', 
    price: 65, 
    desc: 'Precio especial para los primeros clientes de HControl. Sube cuando alcancemos los primeros 10 hoteles.', 
    launchTag: 'Precio de lanzamiento — válido por tiempo limitado',
    features: ['Hasta 50 habitaciones', 'Hasta 10 usuarios', 'Todo lo de Básico +', 'Facturación SUNAT', 'Notas de crédito', 'Channel Manager', 'API pública', 'Soporte prioritario'], 
    highlight: true,
    showCounter: true
  },
  { 
    name: 'Pro Anual', 
    price: 620, 
    desc: 'Ahorra ~20% con el plan anual.', 
    priceLabel: 'S/ 620/año', 
    features: ['Todo lo de Pro Mensual', 'Equivalente a S/ 51.7/mes', 'Ahorro de S/ 160 al año', 'Soporte prioritario 24/7', 'Prioridad en nuevas features'], 
    highlight: false,
    showCounter: false
  },
]

const faqs = [
  { q: '¿Necesito facturación electrónica SUNAT?', a: 'Si emites boletas o facturas a clientes, la SUNAT exige facturación electrónica. El plan Pro incluye integración con Lucode para cumplimiento automático.' },
  { q: '¿Puedo probar antes de comprar?', a: 'Sí. Contáctanos por WhatsApp y te daremos acceso demo por 7 días sin compromiso.' },
  { q: '¿Funciona en cualquier dispositivo?', a: 'Sí. Es una aplicación web responsive. Funciona en PC, tablet y celular. No requiere instalación.' },
  { q: '¿Cómo migro mis datos actuales?', a: 'Te ayudamos con la migración. Soportamos importación de huéspedes, habitaciones y reservas desde Excel.' },
]

export default async function LandingPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (user) {
    const svc = createServiceClient()
    const { data: profile } = await svc.from('profiles').select('role').eq('id', user.id).maybeSingle()
    if (profile?.role === 'super_admin') redirect('/admin/dashboard')
    if (profile?.role === 'hotel_admin') redirect('/hotel/dashboard')
    if (profile?.role === 'receptionist') redirect('/recepcion/dashboard')
    redirect('/login')
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-white via-blue-50/30 to-white">
      {/* Nav */}
      <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-cyan-500 rounded-lg flex items-center justify-center text-white font-bold text-sm">H</div>
            <span className="font-bold text-xl text-slate-800">HControl</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/login" className="text-sm text-slate-600 hover:text-slate-800 font-medium">Iniciar sesión</Link>
            <a href="https://wa.me/51956261852" target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-2 bg-gradient-to-r from-blue-600 to-cyan-500 text-white px-5 py-2 rounded-xl text-sm font-semibold hover:opacity-90 transition-all shadow-lg shadow-cyan-500/25">
              <MessageCircle size={16} /> Demo gratis
            </a>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-4 pt-20 pb-16 text-center">
        <div className="inline-flex items-center gap-2 bg-blue-50 border border-blue-200 rounded-full px-4 py-1.5 text-sm text-blue-700 font-medium mb-6">
          <Zap size={14} /> Gestión hotelera todo-en-uno
        </div>
        <h1 className="text-4xl md:text-6xl font-bold text-slate-900 leading-tight mb-6">
          El sistema que tu hotel<br />necesita para crecer
        </h1>
        <p className="text-lg md:text-xl text-slate-500 max-w-2xl mx-auto mb-10">
          Digitaliza tu hotel en minutos. Check-in, facturación SUNAT, caja, portal del huésped
          y conexión con Booking.com. Sin instalación, sin complicaciones.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <a href="https://wa.me/51956261852" target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-2 bg-gradient-to-r from-blue-600 to-cyan-500 text-white px-8 py-3.5 rounded-xl font-semibold text-lg hover:opacity-90 transition-all shadow-lg shadow-cyan-500/25">
            Solicitar demo gratis <ArrowRight size={20} />
          </a>
          <Link href="/login"
            className="flex items-center gap-2 px-8 py-3.5 border border-slate-300 rounded-xl font-semibold text-slate-700 hover:bg-slate-50 transition-all">
            Ya tengo cuenta
          </Link>
        </div>
      </section>

      {/* Trust bar */}
      <div className="max-w-4xl mx-auto px-4 pb-16 text-center text-slate-400 text-sm space-y-4">
        <p>Diseñado para hoteles peruanos. Facturación electrónica SUNAT incluida.</p>
      </div>

      {/* Benefits */}
      <section className="max-w-6xl mx-auto px-4 py-16">
        <h2 className="text-3xl font-bold text-center text-slate-900 mb-12">Todo lo que tu hotel necesita</h2>
        <div className="grid md:grid-cols-3 gap-6">
          {benefits.map((b) => {
            const Icon = b.icon
            return (
              <div key={b.title} className="bg-white rounded-2xl p-6 border border-slate-100 hover:shadow-lg hover:border-blue-100 transition-all">
                <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 mb-4">
                  <Icon size={24} />
                </div>
                <h3 className="font-bold text-lg text-slate-900 mb-2">{b.title}</h3>
                <p className="text-slate-500 text-sm leading-relaxed">{b.desc}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* Pricing */}
      <section className="max-w-6xl mx-auto px-4 py-16" id="precios">
        <h2 className="text-3xl font-bold text-center text-slate-900 mb-4">Planes simples y transparentes</h2>
        <p className="text-center text-slate-500 mb-12 max-w-xl mx-auto">Elige el plan que se ajuste a tu hotel. Sin contratos largos, cancela cuando quieras.</p>
        <div className="grid md:grid-cols-3 gap-6">
          {plans.map((p) => (
            <div key={p.name} className={`rounded-2xl p-8 border-2 flex flex-col ${p.highlight ? 'border-blue-500 bg-white shadow-xl shadow-blue-500/10 scale-105' : 'border-slate-100 bg-white'}`}>
              {p.launchTag && (
                <div className="text-[11px] font-bold text-orange-700 bg-orange-100 uppercase tracking-wider px-3 py-1 rounded-full w-fit mb-4">
                  {p.launchTag}
                </div>
              )}
              {p.highlight && <div className="flex items-center gap-1 text-xs font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded-full w-fit mb-3"><Star size={12} fill="currentColor" /> Recomendado</div>}
              <h3 className="text-xl font-bold text-slate-900 mb-2">{p.name}</h3>
              <p className="text-sm text-slate-500 mb-4">{p.desc}</p>
              <div className="mb-4">
                <span className="text-4xl font-bold text-slate-900">{p.priceLabel || `S/ ${p.price}`}</span>
                {!p.priceLabel && <span className="text-slate-400 text-sm ml-1">/mes</span>}
              </div>
              
              {p.showCounter ? (
                <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 mb-6">
                  <div className="flex justify-between text-sm font-semibold text-slate-700 mb-2">
                    <span>Cupos a este precio:</span>
                    <span className="text-blue-600">{CUPOS_RESTANTES} de 10</span>
                  </div>
                  <div className="w-full bg-slate-200 rounded-full h-2">
                    <div className="bg-blue-600 h-2 rounded-full transition-all" style={{ width: `${(CUPOS_RESTANTES / 10) * 100}%` }}></div>
                  </div>
                </div>
              ) : (
                <div className="mb-6"></div>
              )}

              <ul className="space-y-3 mb-8 flex-1">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-slate-600">
                    <CheckCircle size={16} className="text-green-500 mt-0.5 shrink-0" /> {f}
                  </li>
                ))}
              </ul>
              <a href="https://wa.me/51956261852" target="_blank" rel="noopener noreferrer"
                className={`block text-center py-3 rounded-xl font-semibold transition-all ${p.highlight ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-lg shadow-cyan-500/25 hover:opacity-90' : 'border border-slate-300 text-slate-700 hover:bg-slate-50'}`}>
                Solicitar demo
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-3xl mx-auto px-4 py-16">
        <h2 className="text-3xl font-bold text-center text-slate-900 mb-12">Preguntas frecuentes</h2>
        <div className="space-y-4">
          {faqs.map((f) => (
            <details key={f.q} className="bg-white rounded-xl border border-slate-100 group">
              <summary className="px-6 py-4 font-medium text-slate-800 cursor-pointer list-none flex items-center justify-between">
                {f.q}
                <ArrowRight size={16} className="text-slate-400 group-open:rotate-90 transition-transform" />
              </summary>
              <div className="px-6 pb-4 text-sm text-slate-500 leading-relaxed">{f.a}</div>
            </details>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="bg-gradient-to-r from-blue-600 to-cyan-500 py-16">
        <div className="max-w-3xl mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold text-white mb-4">¿Listo para digitalizar tu hotel?</h2>
          <p className="text-blue-100 mb-8 text-lg">Prueba HControl gratis por 7 días. Sin compromiso, sin tarjeta de crédito.</p>
          <a href="https://wa.me/51956261852" target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-2 bg-white text-blue-700 px-8 py-3.5 rounded-xl font-bold text-lg hover:bg-blue-50 transition-all shadow-xl">
            <MessageCircle size={20} /> Solicitar demo gratis
          </a>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-900 text-slate-400 py-12">
        <div className="max-w-6xl mx-auto px-4 text-center text-sm space-y-2">
          <p className="font-bold text-white">HControl</p>
          <p>Sistema de gestión hotelera multi-tenant</p>
          <p>&copy; {new Date().getFullYear()} HControl. Todos los derechos reservados.</p>
        </div>
      </footer>
    </div>
  )
}
