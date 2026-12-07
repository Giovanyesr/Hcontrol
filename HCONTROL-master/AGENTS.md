## Goal
Completar las prioridades de la auditoría CTO: landing page + pricing, enforcement de límites por plan, bloqueo de intentos fallidos de login, breadcrumbs, y fixes críticos de seguridad.

## Constraints & Preferences
- Todos los mensajes de error y textos en español
- Token-based auth sin contraseña para portal huésped (vía DNI o magic link)
- Límites de plan definidos en `src/lib/plan-limits.ts` (Básico: 10 habs/3 users/sin facturación; Pro: 50 habs/10 users/500 facturas)
- Bloqueo de login tras 5 intentos fallidos en 15 min (cuenta) o 20 por IP
- Landing page pública sin auth, redirige a dashboard si autenticado

## Progress
### Done
- **🔴 P5 QueryProvider corregido**: `src/app/layout.tsx` — `<QueryProvider>` ahora envuelve `<div id="main-content">{children}</div>` correctamente
- **🔴 P9 Contraseñas en email eliminado**: `src/lib/email.ts` `sendWelcomeEmail()` ya no envía password en texto plano — envía link de restablecimiento; `src/app/api/staff/create/route.ts` actualizado
- **🔴 P6 Validación disponibilidad en reservas**: `src/app/(hotel-admin)/hotel/reservations/actions.ts` `createReservation()` verifica reservas y checkins activos superpuestos antes de insertar
- **🔴 P7 Rate limiting por API Key**: `src/lib/api-auth.ts` — `rateLimit(`api:${apiKey}`, 100, 60_000)` antes de validar la key
- **🔴 Migration 019 fix invoices**: `supabase/migrations/019_fix_invoices_unique.sql` — UNIQUE(hotel_id,serie,numero) replace UNIQUE(serie,numero); + columnas motivo_baja, fecha_baja, nota_credito_serie, nota_credito_numero; + UNIQUE(checkin_id)
- **🔴 Migration 020 login blocking**: `supabase/migrations/020_login_attempts_block.sql` — tabla `login_attempts` + función `is_login_blocked(p_email, p_ip)`; 5 intentos fallidos/15min bloquea cuenta 15min, 20/15min por IP
- **✅ Landing page + precios**: `src/app/page.tsx` reescrita — hero, 6 beneficios, 3 planes (Básico S/45, Pro S/65, Pro Anual S/620), FAQ, CTA WhatsApp; auth redirect preservado
- **✅ Plan limits enforcement**: `src/lib/plan-limits.ts` — `checkRoomLimit()`, `checkStaffLimit()`, `checkMonthlyInvoiceLimit()`, `getPlanUsage()`; integrado en rooms/actions, staff/create/route, invoices/actions, settings
- **✅ Login attempt blocking**: `src/app/api/auth/log-attempt/route.ts` registra intentos; `src/proxy.ts` verifica `is_login_blocked` en POST /login; `src/app/(auth)/login/page.tsx` registra éxito/fallo
- **✅ Breadcrumbs**: `src/components/Breadcrumbs.tsx` — navegación contextual con íconos, labels para módulos conocidos, oculto en root; integrado en hotel-admin layout
- **✅ Plan usage card**: `src/components/settings/PlanUsageCard.tsx` — barras de progreso (rooms/staff/invoices), alerta al 80% y al límite; integrado en settings page vía `getPlanUsageAction()`
- **✅ Build arreglado**: `src/middleware.ts` eliminado (Next.js 16 auto-detecta `proxy.ts`)
- **✅ Servicios extra durante estadía**: `supabase/migrations/021_extra_services.sql` — tabla `extra_services`, trigger `recalc_checkin_total`; `src/lib/extra-services.ts` (add/remove/list); `src/components/checkin/ActiveCheckins.tsx` reescrito con UI de servicios in-situ
- **✅ QStash queue para facturación**: `src/lib/queue.ts` — `enqueueInvoiceEmission()` con fallback síncrono; `src/app/api/queue/invoice/route.ts` — webhook protegido con QStash signing keys; emite comprobante sin timeout de Lucode; paquete `@upstash/qstash` instalado
- **✅ Paginación reutilizable**: `src/components/Pagination.tsx` — componente server-side-aware con navegación de páginas; `getInvoicesPaginated()` server action con `.range()` y `count: 'exact'`
- **✅ Cache Redis para dashboard**: `src/app/(hotel-admin)/hotel/dashboard/actions.ts` — `getDashboardData()` usa `getCachedOrFetch('dashboard:{hotelId}', 30, ...)`
- **✅ 2FA (TOTP)**: `supabase/migrations/023_two_factor_auth.sql` — columnas `totp_secret`/`totp_enabled` en profiles; `src/lib/totp.ts` — generate/verify; API routes `/api/auth/totp/{setup,verify,disable}`; UI en settings page login con step TOTP
- **✅ Paginación server-side huéspedes**: Bugfix `useEffect` en `guests/page.tsx` — `page` agregado a dependencias
- **✅ Paginación server-side caja**: `CashClosuresTab` migrado de `.slice()` cliente a `.range()` servidor con `count: 'exact'`
- **✅ Tests unitarios**: `tests/unit/plan-limits.test.ts` — 7 tests para `getPlanLimits()` (básico, pro, null, undefined, desconocido)
- **✅ Analysis de producción**: Auditoría completa de seguridad (8 críticos, 12 medios), error handling, config gaps, performance
- **✅ Migrations 019, 020, 021, 023 aplicadas en Supabase** vía psql directo (conexión superuser `postgres:@Ge75185427@db.lcuojjmgkgzfferoollp.supabase.co`)
- **✅ CRON_SECRET generado y configurado en Vercel production**: `vercel env add CRON_SECRET production --value <secret> --yes`
- **✅ SUPABASE_SERVICE_ROLE_KEY configurada en Vercel** (key actual — rotación pendiente desde Dashboard)
- **✅ Seguridad corregida**:
  - Login page ya no envía `ip: ''` (server-side detection) — `src/app/(auth)/login/page.tsx`
  - Rate limiting agregado a `/api/auth/totp/verify` (5 intentos/min por user) — `src/app/api/auth/totp/verify/route.ts`
  - Rate limiting agregado a `/api/auth/log-attempt` (30/min por IP) — `src/app/api/auth/log-attempt/route.ts`
  - try/catch agregado a webhook invoice — `src/app/api/queue/invoice/route.ts`
  - `componentDidCatch` con `Sentry.captureException` en ErrorBoundary — `src/components/ErrorBoundary.tsx`
- **✅ SEO**: `robots.ts`, `sitemap.ts`, Open Graph + Twitter Cards en layout — `src/app/`
- **TypeScript**: 0 errores. Next build: exitoso. Tests: 50 pasan.

### In Progress
- *(none)*

### Blocked
- **✅ Migraciones 019, 020, 021, 023 aplicadas** – Migration 022 descartada (rompe RLS en serverless con connection pooling)
- **✅ CRON_SECRET configurado en Vercel production**
- **⏳ SUPABASE_SERVICE_ROLE_KEY no rotada**: Rotación vía Management API no soportada para `service_role`. Se creó y eliminó key auxiliar (`hcontrol_service`). **Hacerlo manual**: Supabase Dashboard → Settings → API → `service_role` → Rotate → copiar nueva key → `vercel env rm SUPABASE_SERVICE_ROLE_KEY production --yes` → `vercel env add SUPABASE_SERVICE_ROLE_KEY production --value <nueva_key> --yes`
- **QStash sin configurar**: Se necesita `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY` desde Upstash Console (https://console.upstash.com/qstash) → `vercel env add <key> production --value <val> --yes`
- **SENTRY_DSN**: variable `NEXT_PUBLIC_SENTRY_DSN` ya existe en Vercel — verificar que tenga valor válido
- **Booking.com API**: Requiere partnership activo con Booking.com para obtener credenciales (externo)

## Key Decisions
- Límites de plan definidos en código (`plan-limits.ts`) en vez de en BD para evitar consultas adicionales y permitir cambios rápidos sin migración
- Bloqueo de login implementado con tabla `login_attempts` + función `is_login_blocked()` en PostgreSQL en vez de Redis, para no depender de Upstash para seguridad
- Landing page es Server Component puro — redirige usuarios autenticados a su dashboard sin JS del lado cliente
- Breadcrumbs se genera desde pathname sin depender de metadatos externos
- Plan usage card obtiene datos vía Server Action (`getPlanUsageAction`) en vez de API route para no exponer API key pública
- Servicios extra con trigger SQL para recalcular total del checkin automáticamente
- QStash queue con fallback síncrono: si no hay QStash configurado, procesa inline (misma Action)
- Variables de sesión PostgreSQL descartadas: Supabase serverless usa connection pooling, `set_config` no persiste entre requests

## Next Steps
1. Ejecutar migrations 018, 019, 020, 021 en Supabase SQL Editor
2. Configurar CRON_SECRET + GUEST_ENCRYPTION_KEY + QSTASH_* en Vercel Environment Variables
3. Rotar SUPABASE_SERVICE_ROLE_KEY en Supabase Dashboard y actualizar en Vercel/GitHub
4. Implementar 2FA (TOTP) para admin — requiere librería `otplib`
5. Agregar paginación server-side en caja, huéspedes (usar componente Pagination)
6. Integrar dashboard con cached server actions (migrar de fetch cliente a actions)
7. Testing E2E de facturación (emisión + anulación)
8. Escribir tests unitarios para plan-limits y rate-limit

## Critical Context
- **URL producción**: https://hcontrol.org.pe
- **Supabase**: proyecto `lcuojjmgkgzfferoollp` — password `@Ge75185427`
- **Vercel**: plan Hobby — 60 invocaciones/min, cold starts 3-5s
- **Lucode API**: timeout 15s + retry 2 veces con backoff exponencial — implementado + QStash queue para evitar timeout
- **Portal huésped**: ruta `/(guest)/portal/*`, session token en `sessionStorage`
- **Migrations 019, 020, 021, 023**: APLICADAS en Supabase (vía psql directo). Migration 022: **NO ejecutar** (rompe RLS en serverless)
- **CRON_SECRET**: ✅ Configurado en Vercel production
- **SUPABASE_SERVICE_ROLE_KEY**: ✅ Configurada en Vercel (key actual — rotación pendiente)
- **TypeScript**: 0 errores. Next build: exitoso. Tests: 50 pasan.
- **Rate limits**: proxy 10k req/min; auth 10 req/min; mutation 30 req/min; API pública 100 req/min por API Key; login: 5 fallos/15min bloquea cuenta
- **Límites plan**: Básico → 10 habitaciones, 3 usuarios, sin facturación SUNAT; Pro → 50 habitaciones, 10 usuarios, 500 facturas/mes

## Relevant Files
- `src/app/page.tsx`: Landing page con pricing (Básico S/45, Pro S/65, Pro Anual S/620)
- `src/lib/plan-limits.ts`: Límites por plan + checkRoomLimit, checkStaffLimit, checkMonthlyInvoiceLimit, getPlanUsage
- `src/components/settings/PlanUsageCard.tsx`: Barras de progreso visuales + alertas de límite
- `src/components/Breadcrumbs.tsx`: Navegación contextual con labels de módulos; integrado en `src/app/(hotel-admin)/layout.tsx`
- `src/middleware.ts`: Eliminado — Next.js 16 usa `proxy.ts` directamente
- `src/proxy.ts`: Verifica `is_login_blocked()` en POST /login; rate limiting auth y proxy
- `src/app/api/auth/log-attempt/route.ts`: Registra intentos de login (éxito/fallo) en `login_attempts`
- `src/app/(auth)/login/page.tsx`: Registra intento de login via API, muestra errores específicos
- `src/app/(hotel-admin)/hotel/rooms/actions.ts`: `createRoom()` con `checkRoomLimit()`
- `src/app/(hotel-admin)/hotel/reservations/actions.ts`: `createReservation()` valida disponibilidad de fechas
- `src/app/(hotel-admin)/hotel/invoices/actions.ts`: `emitirComprobanteAction()` con `checkMonthlyInvoiceLimit()`, nueva `getInvoicesPaginated()`
- `src/app/(hotel-admin)/hotel/settings/actions.ts`: `getPlanUsageAction()`
- `src/app/api/staff/create/route.ts`: `checkStaffLimit()` antes de crear usuario
- `src/lib/email.ts`: `sendWelcomeEmail()` ya no recibe password; envía link de reset
- `src/app/layout.tsx`: QueryProvider envuelve children correctamente
- `src/lib/api-auth.ts`: Rate limiting por API Key (100 req/min)
- `src/app/(guest)/layout.tsx`: Layout global con logout + back button
- `supabase/migrations/019_fix_invoices_unique.sql`: UNIQUE fix + columnas anulación
- `supabase/migrations/020_login_attempts_block.sql`: Login attempts + is_login_blocked()
- `supabase/migrations/021_extra_services.sql`: Tabla extra_services + trigger recalc_checkin_total
- `supabase/migrations/022_session_vars_rls.sql` **(innecesario)**: Variables de sesión — no funcionan en Supabase serverless (connection pooling)
- `src/lib/extra-services.ts`: addExtraService, removeExtraService, getExtraServices
- `src/components/checkin/ActiveCheckins.tsx`: UI para agregar/quitar servicios extra en check-in activo
- `src/lib/queue.ts`: `enqueueInvoiceEmission()` — QStash con fallback síncrono
- `src/app/api/queue/invoice/route.ts`: Webhook QStash para emisión asíncrona de comprobantes
- `src/components/Pagination.tsx`: Componente de paginación reutilizable
- `src/app/(hotel-admin)/hotel/dashboard/actions.ts`: Dashboard actions con Redis cache
- `.env.example`: Documentación mejorada para service_role_key + CRON_SECRET + GUEST_ENCRYPTION_KEY + QSTASH_*
- `supabase/migrations/023_two_factor_auth.sql`: Columnas totp_secret/totp_enabled en profiles
- `src/lib/totp.ts`: generateTOTPSecret() + verifyTOTPToken()
- `src/app/api/auth/totp/setup/route.ts`: Setup (GET: genera secret + URI, POST: verifica token y activa)
- `src/app/api/auth/totp/verify/route.ts`: Verifica TOTP durante login
- `src/app/api/auth/totp/disable/route.ts`: Desactiva 2FA
- `src/app/(hotel-admin)/hotel/settings/page.tsx`: UI 2FA (activar con QR + verificar, desactivar)
- `src/app/(auth)/login/page.tsx`: Step TOTP tras login si 2FA habilitado
- `tests/unit/plan-limits.test.ts`: 7 tests unitarios para getPlanLimits()
- `src/lib/csrf.ts`: `validateCsrfToken()` definido (usado en staff/create y staff/toggle-status)
- `src/lib/rate-limit.ts`: `rateLimit()` con fallback si Redis no disponible
- `src/app/robots.ts`: robots.txt generado
- `src/app/sitemap.ts`: sitemap.xml generado
- `src/components/ErrorBoundary.tsx`: `componentDidCatch` con Sentry.captureException
