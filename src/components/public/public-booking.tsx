"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  AtSign,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  Loader2,
  MapPin,
  MessageCircle,
  Sparkles,
  Sun,
  Sunset,
} from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DateStrip } from "@/components/date-strip";
import { Iniciales } from "@/components/estado";
import { useStore } from "@/lib/store";
import { diaAbierto, horariosLibres } from "@/lib/availability";
import { addDays, formatDuracion, formatFechaLarga, formatPrecio, soloDigitos, today, toMin, waLink } from "@/lib/time";
import type { Servicio, Turno } from "@/lib/types";
import { cn } from "@/lib/utils";
import { descargarIcs, googleCalendarUrl } from "./calendar-links";

const DIAS_VISIBLES = 30;

export function PublicBooking() {
  const { ready, db, ocupados, crearTurno, modo } = useStore();
  const { perfil } = db;
  const [paso, setPaso] = useState<1 | 2 | 3>(1);
  const [servicio, setServicio] = useState<Servicio | null>(null);
  const [fecha, setFecha] = useState<string | null>(null);
  const [hora, setHora] = useState<string | null>(null);
  const [form, setForm] = useState({ nombre: "", apellido: "", whatsapp: "", nota: "" });
  const [enviando, setEnviando] = useState(false);
  const [confirmado, setConfirmado] = useState<Turno | null>(null);

  const servicios = useMemo(() => db.servicios.filter((s) => s.activo).sort((a, b) => a.orden - b.orden), [db.servicios]);
  // Las fechas dependen del reloj del cliente: se calculan recién cuando hay datos (nunca en el prerender).
  const dias = useMemo(() => (ready ? Array.from({ length: DIAS_VISIBLES }, (_, i) => addDays(today(), i)) : []), [ready]);
  const ctx = { franjas: db.franjas, bloqueos: db.bloqueos, ocupados };

  const libresPorDia = useMemo(() => {
    const m = new Map<string, string[]>();
    if (!servicio) return m;
    for (const d of dias) m.set(d, horariosLibres(d, servicio.duracion_min, { franjas: db.franjas, bloqueos: db.bloqueos, ocupados }));
    return m;
  }, [dias, servicio, db.franjas, db.bloqueos, ocupados]);

  const libres = fecha ? libresPorDia.get(fecha) ?? [] : [];
  const manana = libres.filter((h) => toMin(h) < 14 * 60);
  const tarde = libres.filter((h) => toMin(h) >= 14 * 60);

  function elegirServicio(s: Servicio) {
    setServicio(s);
    setHora(null);
    const primero = dias.find((d) => (horariosLibres(d, s.duracion_min, ctx).length > 0)) ?? null;
    setFecha(primero);
    setPaso(2);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function elegirHora(h: string) {
    setHora(h);
    setPaso(3);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function confirmar(e: React.FormEvent) {
    e.preventDefault();
    if (!servicio || !fecha || !hora) return;
    if (!form.nombre.trim() || !form.apellido.trim()) return toast.error("Completá tu nombre y apellido.");
    if (soloDigitos(form.whatsapp).length < 8) return toast.error("Ingresá un número de WhatsApp válido.");
    setEnviando(true);
    try {
      const t = await crearTurno(
        {
          servicio_id: servicio.id,
          fecha,
          hora_inicio: hora,
          cliente_nombre: form.nombre.trim(),
          cliente_apellido: form.apellido.trim(),
          cliente_whatsapp: form.whatsapp,
          nota: form.nota.trim(),
          estado: "pendiente",
          estado_pago: "pendiente",
          origen: "web",
        },
        { publico: true }
      );
      setConfirmado(t);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      toast.error("No pudimos reservar ese horario", { description: (err as Error).message });
      setPaso(2);
      setHora(null);
    } finally {
      setEnviando(false);
    }
  }

  function reiniciar() {
    setConfirmado(null);
    setServicio(null);
    setFecha(null);
    setHora(null);
    setForm({ nombre: "", apellido: "", whatsapp: "", nota: "" });
    setPaso(1);
  }

  if (!ready) {
    return (
      <div className="flex flex-1 items-center justify-center fondo-publico">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const mensajeWa = confirmado
    ? `¡Hola ${perfil.nombre.split(" ")[0]}! Soy ${confirmado.cliente_nombre} ${confirmado.cliente_apellido}. Acabo de reservar *${confirmado.servicio_nombre}* para el *${formatFechaLarga(confirmado.fecha)}* a las *${confirmado.hora_inicio} hs*.${confirmado.nota ? ` Nota: ${confirmado.nota}.` : ""} ¿Me lo confirmás? 🙌`
    : `¡Hola ${perfil.nombre.split(" ")[0]}! Quería hacer una consulta.`;

  return (
    <div className="fondo-publico flex-1">
      <main className="mx-auto w-full max-w-md px-4 pb-28 pt-8 sm:pt-12">
        {/* Perfil */}
        <section className="aparecer flex flex-col items-center text-center">
          <div className="relative">
            <Iniciales nombre={perfil.nombre} className="size-24 text-3xl shadow-xl shadow-primary/20 ring-4 ring-background" />
            <span className="absolute bottom-1 right-1 flex size-5 items-center justify-center rounded-full bg-emerald-500 ring-2 ring-background" title="Agenda online">
              <Check className="size-3 text-white" />
            </span>
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">{perfil.nombre}</h1>
          <p className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-accent-soft px-3 py-1 text-xs font-medium text-accent-soft-foreground">
            <Sparkles className="size-3" />
            {perfil.rubro}
          </p>
          {perfil.bio && <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">{perfil.bio}</p>}

          <div className="mt-5 grid w-full grid-cols-3 gap-2">
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(perfil.direccion)}`}
              target="_blank"
              rel="noreferrer"
              className="group flex flex-col items-center gap-1 rounded-2xl border bg-card/80 px-2 py-3 text-xs backdrop-blur transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <MapPin className="size-5 text-primary transition group-hover:scale-110" />
              Cómo llegar
            </a>
            <a
              href={`https://instagram.com/${perfil.instagram}`}
              target="_blank"
              rel="noreferrer"
              className="group flex flex-col items-center gap-1 rounded-2xl border bg-card/80 px-2 py-3 text-xs backdrop-blur transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <AtSign className="size-5 text-primary transition group-hover:scale-110" />
              Instagram
            </a>
            <a
              href={waLink(perfil.whatsapp, mensajeWa)}
              target="_blank"
              rel="noreferrer"
              className="group flex flex-col items-center gap-1 rounded-2xl border bg-card/80 px-2 py-3 text-xs backdrop-blur transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <MessageCircle className="size-5 text-primary transition group-hover:scale-110" />
              WhatsApp
            </a>
          </div>
          <p className="mt-3 flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="size-3" /> {perfil.direccion}
          </p>
        </section>

        {/* Comprobante */}
        {confirmado ? (
          <Comprobante turno={confirmado} onOtro={reiniciar} mensajeWa={mensajeWa} />
        ) : (
          <section className="mt-8">
            <Stepper paso={paso} />

            {paso === 1 && (
              <div className="aparecer mt-4 space-y-3">
                <h2 className="px-1 text-sm font-semibold text-muted-foreground">Elegí un servicio</h2>
                {servicios.length === 0 && <p className="text-sm text-muted-foreground">No hay servicios disponibles por el momento.</p>}
                {servicios.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => elegirServicio(s)}
                    className="group flex w-full items-center gap-3 rounded-2xl border bg-card p-4 text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg active:scale-[0.99]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{s.nombre}</p>
                      {s.descripcion && <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{s.descripcion}</p>}
                      <div className="mt-2 flex items-center gap-3 text-xs">
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <Clock className="size-3.5" />
                          {formatDuracion(s.duracion_min)}
                        </span>
                        <span className="font-semibold text-foreground">{formatPrecio(s.precio)}</span>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition group-hover:gap-2">
                      Seleccionar <ChevronRight className="size-3.5" />
                    </span>
                  </button>
                ))}
              </div>
            )}

            {paso === 2 && servicio && (
              <div className="aparecer mt-4 space-y-4">
                <ResumenServicio servicio={servicio} onCambiar={() => setPaso(1)} />
                <div>
                  <h2 className="mb-2 px-1 text-sm font-semibold text-muted-foreground">Elegí el día</h2>
                  <DateStrip
                    dias={dias}
                    seleccionado={fecha}
                    onSelect={(d) => {
                      setFecha(d);
                      setHora(null);
                    }}
                    deshabilitado={(d) => !diaAbierto(d, db) || (libresPorDia.get(d)?.length ?? 0) === 0}
                  />
                </div>
                <Card className="gap-3 p-4">
                  <p className="text-sm font-medium">{fecha ? formatFechaLarga(fecha) : "Sin días disponibles"}</p>
                  {fecha && libres.length === 0 && <p className="text-sm text-muted-foreground">No quedan horarios libres este día. Probá con otra fecha.</p>}
                  {[
                    { titulo: "Mañana", icono: Sun, lista: manana },
                    { titulo: "Tarde", icono: Sunset, lista: tarde },
                  ].map(
                    (g) =>
                      g.lista.length > 0 && (
                        <div key={g.titulo}>
                          <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                            <g.icono className="size-3.5" /> {g.titulo}
                          </p>
                          <div className="grid grid-cols-4 gap-2">
                            {g.lista.map((h) => (
                              <button
                                key={h}
                                onClick={() => elegirHora(h)}
                                className={cn(
                                  "rounded-xl border py-2 text-sm font-medium tabular-nums transition-all hover:border-primary hover:bg-accent-soft hover:text-accent-soft-foreground active:scale-95",
                                  hora === h && "border-primary bg-primary text-primary-foreground"
                                )}
                              >
                                {h}
                              </button>
                            ))}
                          </div>
                        </div>
                      )
                  )}
                </Card>
              </div>
            )}

            {paso === 3 && servicio && fecha && hora && (
              <form onSubmit={confirmar} className="aparecer mt-4 space-y-4">
                <Card className="gap-1 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">{servicio.nombre}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatFechaLarga(fecha)} · {hora} hs
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDuracion(servicio.duracion_min)} · {formatPrecio(servicio.precio)}
                      </p>
                    </div>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setPaso(2)}>
                      <ArrowLeft /> Cambiar
                    </Button>
                  </div>
                </Card>
                <Card className="gap-4 p-4">
                  <h2 className="text-sm font-semibold">Tus datos</h2>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="nombre">Nombre</Label>
                      <Input id="nombre" autoComplete="given-name" required value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} className="h-10" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="apellido">Apellido</Label>
                      <Input id="apellido" autoComplete="family-name" required value={form.apellido} onChange={(e) => setForm({ ...form, apellido: e.target.value })} className="h-10" />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="whatsapp">WhatsApp</Label>
                    <Input id="whatsapp" type="tel" inputMode="tel" autoComplete="tel" placeholder="Ej. 11 5555 1234" required value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} className="h-10" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="nota">
                      Nota <span className="font-normal text-muted-foreground">(opcional)</span>
                    </Label>
                    <Textarea id="nota" rows={2} placeholder="Ej. Es mi primera vez" value={form.nota} onChange={(e) => setForm({ ...form, nota: e.target.value })} />
                  </div>
                </Card>
                <Button type="submit" disabled={enviando} className="h-12 w-full rounded-2xl text-base shadow-lg shadow-primary/25">
                  {enviando ? <Loader2 className="animate-spin" /> : <CalendarPlus />}
                  Confirmar turno
                </Button>
                <p className="text-center text-xs text-muted-foreground">Sin registro. Sólo usamos tu WhatsApp para confirmarte el turno.</p>
              </form>
            )}
          </section>
        )}

        <footer className="mt-12 flex flex-col items-center gap-1 text-center text-xs text-muted-foreground">
          <Link href="/admin" className="hover:text-foreground hover:underline">
            Soy {perfil.nombre.split(" ")[0]} · Ingresar al panel
          </Link>
          {modo === "demo" && <span className="opacity-70">Modo demo · los datos se guardan en este navegador</span>}
        </footer>
      </main>

      {/* Botón flotante de WhatsApp */}
      <a
        href={waLink(perfil.whatsapp, `¡Hola ${perfil.nombre.split(" ")[0]}! Quería hacer una consulta.`)}
        target="_blank"
        rel="noreferrer"
        aria-label="Escribir por WhatsApp"
        className="fixed bottom-5 right-5 z-40 flex size-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-xl shadow-black/20 transition hover:scale-110 active:scale-95"
      >
        <MessageCircle className="size-7" />
      </a>
    </div>
  );
}

function Stepper({ paso }: { paso: number }) {
  const pasos = ["Servicio", "Día y hora", "Tus datos"];
  return (
    <ol className="flex items-center gap-2">
      {pasos.map((p, i) => {
        const n = i + 1;
        const hecho = paso > n;
        const actual = paso === n;
        return (
          <li key={p} className="flex flex-1 items-center gap-2">
            <span
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors",
                hecho || actual ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
              )}
            >
              {hecho ? <Check className="size-3.5" /> : n}
            </span>
            <span className={cn("text-xs", actual ? "font-medium" : "text-muted-foreground")}>{p}</span>
            {n < pasos.length && <span className={cn("h-px flex-1", hecho ? "bg-primary" : "bg-border")} />}
          </li>
        );
      })}
    </ol>
  );
}

function ResumenServicio({ servicio, onCambiar }: { servicio: Servicio; onCambiar: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-accent-soft px-4 py-3 text-accent-soft-foreground">
      <div>
        <p className="text-sm font-medium">{servicio.nombre}</p>
        <p className="text-xs opacity-80">
          {formatDuracion(servicio.duracion_min)} · {formatPrecio(servicio.precio)}
        </p>
      </div>
      <button onClick={onCambiar} className="text-xs font-medium underline-offset-2 hover:underline">
        Cambiar
      </button>
    </div>
  );
}

function Comprobante({ turno, onOtro, mensajeWa }: { turno: Turno; onOtro: () => void; mensajeWa: string }) {
  const { db } = useStore();
  const p = db.perfil;
  return (
    <section className="aparecer mt-8 space-y-4">
      <Card className="relative gap-0 overflow-hidden p-0">
        <div className="bg-primary px-5 py-6 text-center text-primary-foreground">
          <CheckCircle2 className="mx-auto size-10" />
          <h2 className="mt-2 text-lg font-semibold">¡Turno reservado!</h2>
          <p className="text-sm opacity-90">Te esperamos, {turno.cliente_nombre}.</p>
        </div>
        <dl className="divide-y px-5 text-sm">
          {[
            ["Servicio", turno.servicio_nombre],
            ["Fecha", formatFechaLarga(turno.fecha)],
            ["Horario", `${turno.hora_inicio} a ${turno.hora_fin} hs`],
            ["Precio", formatPrecio(turno.precio)],
            ["Dirección", p.direccion],
            ...(turno.nota ? [["Nota", turno.nota]] : []),
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 py-3">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="text-right font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="border-t border-dashed px-5 py-3 text-center text-xs text-muted-foreground">Estado: pendiente de confirmación</div>
      </Card>

      <a
        href={waLink(p.whatsapp, mensajeWa)}
        target="_blank"
        rel="noreferrer"
        className={cn(buttonVariants(), "h-12 w-full rounded-2xl bg-[#25D366] text-base text-white shadow-lg hover:bg-[#1fb857]")}
      >
        <MessageCircle /> Confirmar por WhatsApp
      </a>
      <div className="grid grid-cols-2 gap-2">
        <a href={googleCalendarUrl(turno, p)} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: "outline" }), "h-10 rounded-xl")}>
          <CalendarPlus /> Google Calendar
        </a>
        <Button variant="outline" className="h-10 rounded-xl" onClick={() => descargarIcs(turno, p)}>
          <Download /> Archivo .ics
        </Button>
      </div>
      <Button variant="ghost" className="w-full" onClick={onOtro}>
        Reservar otro turno
      </Button>
    </section>
  );
}
