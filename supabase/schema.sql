-- =====================================================================
-- Turnero Unipersonal · Esquema Supabase (PostgreSQL)
-- Una única agenda, un único dueño/profesional.
-- Ejecutar completo en: Supabase → SQL Editor → New query → Run
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
do $$ begin
  create type estado_turno as enum ('pendiente', 'confirmado', 'completado', 'ausente', 'cancelado');
exception when duplicate_object then null; end $$;

do $$ begin
  create type estado_pago as enum ('pendiente', 'senado', 'pagado');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------
create table if not exists public.perfil (
  id               uuid primary key default gen_random_uuid(),
  owner_id         uuid references auth.users (id) on delete set null,
  nombre           text not null,
  rubro            text not null default '',
  bio              text not null default '',
  direccion        text not null default '',
  whatsapp         text not null default '',
  instagram        text not null default '',
  acento           text not null default 'esmeralda'
                   check (acento in ('esmeralda', 'indigo', 'terracota', 'negro-dorado', 'rosa-nude')),
  porcentaje_sena  numeric(5,2) not null default 30 check (porcentaje_sena between 0 and 100),
  updated_at       timestamptz not null default now()
);

-- Garantiza un único perfil (producto unipersonal).
create unique index if not exists perfil_unico on public.perfil ((true));

create table if not exists public.servicios (
  id            uuid primary key default gen_random_uuid(),
  nombre        text not null,
  descripcion   text not null default '',
  duracion_min  integer not null check (duracion_min between 5 and 600),
  precio        numeric(12,2) not null default 0 check (precio >= 0),
  activo        boolean not null default true,
  orden         integer not null default 0,
  created_at    timestamptz not null default now()
);

-- Jornada habitual: 0..2 franjas por día (0 = cerrado; 2 = horario cortado).
create table if not exists public.franjas_horarias (
  id          uuid primary key default gen_random_uuid(),
  dia_semana  smallint not null check (dia_semana between 0 and 6), -- 0 = Domingo
  inicio      time not null,
  fin         time not null,
  check (inicio < fin)
);
create index if not exists franjas_dia_idx on public.franjas_horarias (dia_semana);

-- Bloqueos puntuales. inicio/fin null = día completo.
create table if not exists public.bloqueos (
  id      uuid primary key default gen_random_uuid(),
  fecha   date not null,
  inicio  time,
  fin     time,
  motivo  text not null default '',
  check ((inicio is null and fin is null) or (inicio is not null and fin is not null and inicio < fin))
);
create index if not exists bloqueos_fecha_idx on public.bloqueos (fecha);

create table if not exists public.turnos (
  id                uuid primary key default gen_random_uuid(),
  servicio_id       uuid references public.servicios (id) on delete set null,
  servicio_nombre   text not null,
  duracion_min      integer not null,
  precio            numeric(12,2) not null default 0,
  fecha             date not null,
  hora_inicio       time not null,
  hora_fin          time not null,
  cliente_nombre    text not null,
  cliente_apellido  text not null default '',
  cliente_whatsapp  text not null default '',
  nota              text not null default '',
  estado            estado_turno not null default 'pendiente',
  estado_pago       estado_pago not null default 'pendiente',
  origen            text not null default 'web' check (origen in ('web', 'manual')),
  creado_en         timestamptz not null default now(),
  check (hora_inicio < hora_fin)
);
create index if not exists turnos_fecha_idx on public.turnos (fecha, hora_inicio);
create index if not exists turnos_tel_idx on public.turnos (cliente_whatsapp);

-- Notas internas por cliente (clave = WhatsApp normalizado).
create table if not exists public.notas_clientes (
  telefono    text primary key,
  nota        text not null default '',
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Regla de negocio: sin solapamientos entre turnos no cancelados
-- (inicio_nuevo < fin_existente AND fin_nuevo > inicio_existente)
-- ---------------------------------------------------------------------
create or replace function public.validar_solapamiento_turno()
returns trigger language plpgsql as $$
begin
  if new.estado = 'cancelado' then
    return new;
  end if;
  if exists (
    select 1 from public.turnos t
    where t.fecha = new.fecha
      and t.id <> new.id
      and t.estado <> 'cancelado'
      and new.hora_inicio < t.hora_fin
      and new.hora_fin > t.hora_inicio
  ) then
    raise exception 'El horario % - % del % se superpone con otro turno', new.hora_inicio, new.hora_fin, new.fecha
      using errcode = 'exclusion_violation';
  end if;
  return new;
end $$;

drop trigger if exists turnos_sin_solapamiento on public.turnos;
create trigger turnos_sin_solapamiento
  before insert or update of fecha, hora_inicio, hora_fin, estado on public.turnos
  for each row execute function public.validar_solapamiento_turno();

-- ---------------------------------------------------------------------
-- Helpers de seguridad
-- ---------------------------------------------------------------------
-- El dueño es el usuario cuyo id está en perfil.owner_id.
create or replace function public.es_duenio()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfil where owner_id = auth.uid());
$$;

-- Intervalos ocupados SIN datos personales (para la vista pública).
create or replace function public.horarios_ocupados(desde date, hasta date)
returns table (fecha date, hora_inicio time, hora_fin time)
language sql stable security definer set search_path = public as $$
  select t.fecha, t.hora_inicio, t.hora_fin
  from public.turnos t
  where t.fecha between desde and hasta
    and t.estado <> 'cancelado';
$$;

-- Reserva pública: valida jornada, bloqueos y solapamiento en el servidor.
create or replace function public.reservar_turno(
  p_servicio_id uuid,
  p_fecha date,
  p_hora_inicio time,
  p_nombre text,
  p_apellido text,
  p_whatsapp text,
  p_nota text default ''
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  s public.servicios%rowtype;
  v_fin time;
  v_id uuid;
begin
  select * into s from public.servicios where id = p_servicio_id and activo;
  if not found then
    raise exception 'Servicio no disponible';
  end if;
  if coalesce(trim(p_nombre), '') = '' or length(regexp_replace(coalesce(p_whatsapp, ''), '\D', '', 'g')) < 8 then
    raise exception 'Datos de contacto incompletos';
  end if;
  if p_fecha < current_date then
    raise exception 'La fecha ya pasó';
  end if;

  v_fin := p_hora_inicio + make_interval(mins => s.duracion_min);
  if v_fin <= p_hora_inicio then
    raise exception 'El turno excede el día';
  end if;

  -- Debe caer completo dentro de una franja de ese día de la semana.
  if not exists (
    select 1 from public.franjas_horarias f
    where f.dia_semana = extract(dow from p_fecha)
      and p_hora_inicio >= f.inicio and v_fin <= f.fin
  ) then
    raise exception 'Fuera del horario de atención';
  end if;

  -- No puede pisar un bloqueo.
  if exists (
    select 1 from public.bloqueos b
    where b.fecha = p_fecha
      and (b.inicio is null or (p_hora_inicio < b.fin and v_fin > b.inicio))
  ) then
    raise exception 'Horario bloqueado';
  end if;

  insert into public.turnos (servicio_id, servicio_nombre, duracion_min, precio, fecha, hora_inicio, hora_fin,
                             cliente_nombre, cliente_apellido, cliente_whatsapp, nota, estado, estado_pago, origen)
  values (s.id, s.nombre, s.duracion_min, s.precio, p_fecha, p_hora_inicio, v_fin,
          trim(p_nombre), trim(coalesce(p_apellido, '')), regexp_replace(p_whatsapp, '\D', '', 'g'),
          left(coalesce(p_nota, ''), 500), 'pendiente', 'pendiente', 'web')
  returning id into v_id;   -- el trigger impide solapamientos

  return v_id;
end $$;

grant execute on function public.horarios_ocupados(date, date) to anon, authenticated;
grant execute on function public.reservar_turno(uuid, date, time, text, text, text, text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.perfil            enable row level security;
alter table public.servicios         enable row level security;
alter table public.franjas_horarias  enable row level security;
alter table public.bloqueos          enable row level security;
alter table public.turnos            enable row level security;
alter table public.notas_clientes    enable row level security;

-- Lectura pública de lo que muestra la landing
drop policy if exists perfil_lectura_publica on public.perfil;
create policy perfil_lectura_publica on public.perfil for select using (true);

drop policy if exists servicios_lectura_publica on public.servicios;
create policy servicios_lectura_publica on public.servicios for select using (activo or public.es_duenio());

drop policy if exists franjas_lectura_publica on public.franjas_horarias;
create policy franjas_lectura_publica on public.franjas_horarias for select using (true);

drop policy if exists bloqueos_lectura_publica on public.bloqueos;
create policy bloqueos_lectura_publica on public.bloqueos for select using (true);

-- Escritura sólo del dueño
drop policy if exists perfil_duenio on public.perfil;
create policy perfil_duenio on public.perfil for update using (public.es_duenio()) with check (public.es_duenio());

drop policy if exists servicios_duenio on public.servicios;
create policy servicios_duenio on public.servicios for all using (public.es_duenio()) with check (public.es_duenio());

drop policy if exists franjas_duenio on public.franjas_horarias;
create policy franjas_duenio on public.franjas_horarias for all using (public.es_duenio()) with check (public.es_duenio());

drop policy if exists bloqueos_duenio on public.bloqueos;
create policy bloqueos_duenio on public.bloqueos for all using (public.es_duenio()) with check (public.es_duenio());

-- Turnos y notas: datos personales → sólo el dueño. El público reserva vía RPC reservar_turno().
drop policy if exists turnos_duenio on public.turnos;
create policy turnos_duenio on public.turnos for all using (public.es_duenio()) with check (public.es_duenio());

drop policy if exists notas_duenio on public.notas_clientes;
create policy notas_duenio on public.notas_clientes for all using (public.es_duenio()) with check (public.es_duenio());

-- =====================================================================
-- SEED DEMOSTRABLE · "Valentina Sosa — Estética & Cuidado Personal"
-- =====================================================================
insert into public.perfil (nombre, rubro, bio, direccion, whatsapp, instagram, acento, porcentaje_sena)
select 'Valentina Sosa', 'Estética & Cuidado Personal',
       'Más de 8 años cuidando tu imagen. Atención personalizada, sin apuros y con productos de primera línea. ✨',
       'Av. Santa Fe 1234, Palermo, CABA', '5491155550000', 'valentina.estetica', 'esmeralda', 30
where not exists (select 1 from public.perfil);

insert into public.servicios (nombre, descripcion, duracion_min, precio, orden)
select * from (values
  ('Perfilado de cejas',       'Diseño y perfilado con pinza e hilo según tu rostro.', 20,  6000, 1),
  ('Corte & brushing',         'Lavado, corte personalizado y peinado final.',         30, 12000, 2),
  ('Manicura semipermanente',  'Limado, cutículas y esmaltado de larga duración.',     45, 15000, 3),
  ('Limpieza facial profunda', 'Higiene, extracción, máscara y humectación.',          60, 22000, 4),
  ('Masaje descontracturante', 'Espalda, cuello y hombros con aceites esenciales.',    90, 30000, 5)
) v(nombre, descripcion, duracion_min, precio, orden)
where not exists (select 1 from public.servicios);

-- Lunes a Sábado; Lun/Mié/Vie con horario cortado; Domingo cerrado.
insert into public.franjas_horarias (dia_semana, inicio, fin)
select * from (values
  (1, time '09:00', time '13:00'), (1, time '16:00', time '20:30'),
  (2, time '10:00', time '19:00'),
  (3, time '09:00', time '13:00'), (3, time '16:00', time '20:30'),
  (4, time '10:00', time '19:00'),
  (5, time '09:00', time '13:00'), (5, time '16:00', time '20:30'),
  (6, time '09:00', time '14:00')
) v(dia_semana, inicio, fin)
where not exists (select 1 from public.franjas_horarias);

insert into public.bloqueos (fecha, inicio, fin, motivo)
select * from (values
  (current_date + 6,  time '16:00', time '18:00', 'Trámite personal'),
  (current_date + 13, null::time,   null::time,   'Día libre')
) v(fecha, inicio, fin, motivo)
where not exists (select 1 from public.bloqueos);

-- 6 turnos: hoy y mañana (horarios fijos de mañana para que entren en cualquier jornada).
insert into public.turnos (servicio_id, servicio_nombre, duracion_min, precio, fecha, hora_inicio, hora_fin,
                           cliente_nombre, cliente_apellido, cliente_whatsapp, nota, estado, estado_pago, origen)
select s.id, s.nombre, s.duracion_min, s.precio, v.fecha, v.ini, v.ini + make_interval(mins => s.duracion_min),
       v.nom, v.ape, v.tel, v.nota, v.estado::estado_turno, v.pago::estado_pago, v.origen
from (values
  (current_date,     time '10:00', 'Corte & brushing',         'Camila',  'Fernández', '5491161234567', 'Es mi primera vez',             'completado', 'pagado',    'web'),
  (current_date,     time '11:00', 'Limpieza facial profunda', 'Lucía',   'Martínez',  '5491162345678', '',                              'confirmado', 'senado',    'manual'),
  (current_date,     time '12:15', 'Manicura semipermanente',  'Sofía',   'Gómez',     '5491163456789', 'Tono nude, por favor',          'pendiente',  'pendiente', 'web'),
  (current_date + 1, time '10:00', 'Perfilado de cejas',       'Martina', 'López',     '5491164567890', '',                              'confirmado', 'senado',    'web'),
  (current_date + 1, time '10:30', 'Masaje descontracturante', 'Julieta', 'Romero',    '5491165678901', 'Contractura en hombro derecho', 'pendiente',  'pendiente', 'manual'),
  (current_date + 1, time '12:00', 'Corte & brushing',         'Camila',  'Fernández', '5491161234567', 'Corte + brushing',              'confirmado', 'pendiente', 'web')
) v(fecha, ini, servicio, nom, ape, tel, nota, estado, pago, origen)
join public.servicios s on s.nombre = v.servicio
where not exists (select 1 from public.turnos);

insert into public.notas_clientes (telefono, nota) values
  ('5491161234567', 'Usa tintura N° 7. Prefiere turnos temprano.'),
  ('5491165678901', 'Piel sensible: evitar aceites con fragancia.')
on conflict (telefono) do nothing;

-- =====================================================================
-- ÚLTIMO PASO (manual): vincular tu usuario como dueño
--   1) Supabase → Authentication → Users → Add user (email + contraseña)
--   2) Ejecutá (reemplazando el email):
--      update public.perfil set owner_id = (select id from auth.users where email = 'tu@email.com');
--   3) Recomendado: Authentication → Providers → Email → desactivar "Allow new users to sign up".
-- =====================================================================
