# Turnero Unipersonal

Perfil profesional tipo *bio-link* + reserva de turnos online para un profesional independiente
(peluquería, barbería, estética, manicura, psicología, masajes, consultorio particular…).
Una única agenda y un único dueño.

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · shadcn/ui · Lucide · Supabase (`@supabase/supabase-js` + `@supabase/ssr`).

## Arranque rápido (modo demo, sin claves)

```bash
npm install
npm run dev        # http://localhost:3000
```

- Vista pública: `http://localhost:3000/`
- Panel del dueño: `http://localhost:3000/admin` → botón **“Ingreso rápido demo”**
  - Email: `admin@demo.com` · Contraseña: `demo1234`

Mientras `.env.local` tenga los placeholders, la app corre en **modo demo**: los datos se precargan
(perfil “Valentina Sosa — Estética & Cuidado Personal”, 5 servicios, horarios Lun–Sáb con horario
cortado, 6 turnos para hoy y el próximo día hábil, notas de clientes) y se guardan en `localStorage`.
Desde *Marca → Restaurar datos de ejemplo* se vuelve al estado inicial.
Las pestañas se sincronizan: si reservás en `/` el turno aparece en `/admin`.

## Conectar Supabase (producción)

1. Creá un proyecto en Supabase y ejecutá completo `supabase/schema.sql` en el SQL Editor
   (tablas, trigger anti‑solapamiento, funciones RPC, RLS y seed).
2. Creá tu usuario en *Authentication → Users* y vinculalo como dueño:
   ```sql
   update public.perfil set owner_id = (select id from auth.users where email = 'tu@email.com');
   ```
3. Completá `.env.local` con `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   y reiniciá `npm run dev`. (Con `NEXT_PUBLIC_DEMO_MODE=true` se fuerza el modo demo.)

Seguridad: el público sólo lee perfil, servicios activos, franjas y bloqueos. Para ver disponibilidad
usa la RPC `horarios_ocupados` (sin datos personales) y reserva con `reservar_turno`, que valida jornada,
bloqueos y solapamiento en el servidor. Turnos y notas sólo los ve/edita el dueño (`es_duenio()`).

## Reglas de negocio

- Disponibilidad = franjas del día de la semana (0, 1 o 2 → horario cortado) − bloqueos − turnos no cancelados,
  según la duración exacta del servicio, en pasos de 15 min.
- Solapamiento: `inicio_nuevo < fin_existente AND fin_nuevo > inicio_existente` (cliente y trigger en la base).
- Estados del turno: Pendiente · Confirmado · Completado · Ausente · Cancelado (libera el horario).
- Estados de pago: Pendiente · Señado (% configurable) · Pagado.

## Estructura

```
src/app/page.tsx                 Vista pública (perfil + reserva en 3 pasos + comprobante)
src/app/admin/…                  Agenda, servicios, horarios/bloqueos, clientes, configuración, login
src/lib/availability.ts          Motor de disponibilidad
src/lib/store.tsx · adapter.ts   Estado + capa de datos (demo localStorage / Supabase)
supabase/schema.sql              Esquema, RLS y seed
```
