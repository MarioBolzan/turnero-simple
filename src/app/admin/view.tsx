"use client";

import { useMemo, useState } from "react";
import {
  Ban,
  CalendarCheck,
  CheckCheck,
  Clock,
  Coins,
  Globe,
  HandCoins,
  MessageCircle,
  PhoneCall,
  Plus,
  StickyNote,
  UserCheck,
  UserX,
  Wallet,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { DateStrip } from "@/components/date-strip";
import { ESTADOS_TURNO, EstadoBadge, PagoBadge } from "@/components/estado";
import { NuevoTurnoDialog } from "@/components/admin/nuevo-turno-dialog";
import { useStore } from "@/lib/store";
import { validarTurno } from "@/lib/availability";
import { addDays, formatDuracion, formatFechaLarga, formatPrecio, nowMin, today, toMin, waLink } from "@/lib/time";
import type { EstadoPago, EstadoTurno, Turno } from "@/lib/types";
import { cn } from "@/lib/utils";

export function AgendaPage() {
  const { db, ocupados, actualizarTurno } = useStore();
  const [fecha, setFecha] = useState(today());
  const [verCancelados, setVerCancelados] = useState(false);
  const [dialogo, setDialogo] = useState(false);
  const dias = useMemo(() => Array.from({ length: 45 }, (_, i) => addDays(today(), i - 7)), []);
  const sena = db.perfil.porcentaje_sena / 100;

  const delDia = useMemo(
    () => db.turnos.filter((t) => t.fecha === fecha).sort((a, b) => toMin(a.hora_inicio) - toMin(b.hora_inicio)),
    [db.turnos, fecha]
  );
  const activos = delDia.filter((t) => t.estado !== "cancelado");
  const visibles = verCancelados ? delDia : activos;
  const bloqueos = db.bloqueos.filter((b) => b.fecha === fecha);

  const cobrado = (t: Turno) => (t.estado_pago === "pagado" ? t.precio : t.estado_pago === "senado" ? Math.round(t.precio * sena) : 0);
  const recaudado = activos.reduce((acc, t) => acc + cobrado(t), 0);
  const pendiente = activos.filter((t) => t.estado !== "ausente").reduce((acc, t) => acc + (t.precio - cobrado(t)), 0);

  const esHoy = fecha === today();
  const proximo = activos.find((t) => (t.estado === "pendiente" || t.estado === "confirmado") && (!esHoy || toMin(t.hora_fin) > nowMin()));

  const notaDe = (tel: string) => db.notas.find((n) => n.telefono === tel)?.nota;

  async function cambiarEstado(t: Turno, estado: EstadoTurno) {
    if (t.estado === "cancelado" && estado !== "cancelado") {
      const error = validarTurno(t.fecha, t.hora_inicio, t.duracion_min, { franjas: db.franjas, bloqueos: db.bloqueos, ocupados }, { dentroDeJornada: false });
      if (error) return toast.error("No se puede restaurar", { description: error });
    }
    await actualizarTurno(t.id, { estado });
    toast.success(`${t.cliente_nombre}: ${ESTADOS_TURNO[estado].label}`, estado === "cancelado" ? { description: "El horario quedó libre para reservar." } : undefined);
  }

  async function cambiarPago(t: Turno, estado_pago: EstadoPago) {
    await actualizarTurno(t.id, { estado_pago: t.estado_pago === estado_pago ? "pendiente" : estado_pago });
  }

  const recordatorio = (t: Turno) =>
    `¡Hola ${t.cliente_nombre}! Te escribe ${db.perfil.nombre.split(" ")[0]} 😊 Te recuerdo tu turno de *${t.servicio_nombre}* el *${formatFechaLarga(t.fecha)}* a las *${t.hora_inicio} hs* en ${db.perfil.direccion}. ¿Me confirmás tu asistencia?`;

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Agenda</h1>
          <p className="text-sm text-muted-foreground">{formatFechaLarga(fecha)}{esHoy && " · Hoy"}</p>
        </div>
        <div className="flex gap-2">
          {!esHoy && (
            <Button variant="outline" onClick={() => setFecha(today())}>
              Hoy
            </Button>
          )}
          <Button onClick={() => setDialogo(true)} className="shadow-md shadow-primary/20">
            <Plus /> Nuevo turno manual
          </Button>
        </div>
      </div>

      <DateStrip dias={dias} seleccionado={fecha} onSelect={setFecha} marcador={(d) => db.turnos.filter((t) => t.fecha === d && t.estado !== "cancelado").length} />

      {/* Resumen */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={CalendarCheck} label={esHoy ? "Turnos de hoy" : "Turnos del día"} valor={String(activos.length)} detalle={`${activos.filter((t) => t.estado === "completado").length} completados`} />
        <Stat
          icon={Clock}
          label="Próximo cliente"
          valor={proximo ? proximo.hora_inicio : "—"}
          detalle={proximo ? `${proximo.cliente_nombre} · ${proximo.servicio_nombre}` : "Sin turnos pendientes"}
        />
        <Stat icon={Wallet} label="Recaudación del día" valor={formatPrecio(recaudado)} detalle="Señado + pagado" acento />
        <Stat icon={HandCoins} label="Pendiente de cobro" valor={formatPrecio(pendiente)} detalle="Sin ausentes ni cancelados" />
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Línea de tiempo</h2>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          Ver cancelados <Switch size="sm" checked={verCancelados} onCheckedChange={setVerCancelados} />
        </label>
      </div>

      <div className="space-y-3">
        {bloqueos.map((b) => (
          <div key={b.id} className="flex items-center gap-3 rounded-2xl border border-dashed bg-background/60 px-4 py-3 text-sm text-muted-foreground">
            <Ban className="size-4" />
            <span className="font-medium tabular-nums">{b.inicio ? `${b.inicio} – ${b.fin}` : "Todo el día"}</span>
            <span>Bloqueado · {b.motivo || "Sin motivo"}</span>
          </div>
        ))}

        {visibles.length === 0 && (
          <Card className="items-center gap-2 p-8 text-center">
            <CalendarCheck className="size-8 text-muted-foreground" />
            <p className="font-medium">Sin turnos para este día</p>
            <p className="text-sm text-muted-foreground">Compartí tu link para recibir reservas o cargá uno manual.</p>
            <Button variant="outline" className="mt-2" onClick={() => setDialogo(true)}>
              <Plus /> Agendar turno
            </Button>
          </Card>
        )}

        {visibles.map((t) => {
          const nota = notaDe(t.cliente_whatsapp);
          const cancelado = t.estado === "cancelado";
          return (
            <div key={t.id} className={cn("aparecer flex gap-3", cancelado && "opacity-55")}>
              <div className="flex w-12 shrink-0 flex-col items-end pt-3 text-right">
                <span className="text-sm font-semibold tabular-nums">{t.hora_inicio}</span>
                <span className="text-[11px] text-muted-foreground tabular-nums">{t.hora_fin}</span>
              </div>
              <Card className="relative flex-1 gap-3 p-4 pl-5 transition-shadow hover:shadow-md">
                <span className={cn("absolute inset-y-3 left-0 w-1 rounded-r-full", ESTADOS_TURNO[t.estado].punto)} />
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className={cn("font-medium", cancelado && "line-through")}>
                      {t.cliente_nombre} {t.cliente_apellido}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t.servicio_nombre} · {formatDuracion(t.duracion_min)} · {formatPrecio(t.precio)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span title={t.origen === "web" ? "Reservado online" : "Cargado manualmente"} className="text-muted-foreground">
                      {t.origen === "web" ? <Globe className="size-3.5" /> : <PhoneCall className="size-3.5" />}
                    </span>
                    <EstadoBadge estado={t.estado} />
                    <PagoBadge estado={t.estado_pago} />
                  </div>
                </div>

                {(t.nota || nota) && (
                  <div className="space-y-1 text-xs">
                    {t.nota && <p className="rounded-lg bg-muted px-2.5 py-1.5">💬 {t.nota}</p>}
                    {nota && (
                      <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-amber-900">
                        <StickyNote className="mt-0.5 size-3 shrink-0" /> {nota}
                      </p>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {t.estado === "pendiente" && (
                    <Accion onClick={() => cambiarEstado(t, "confirmado")} icon={UserCheck} className="text-blue-700 hover:bg-blue-50">
                      Confirmar
                    </Accion>
                  )}
                  {!cancelado && t.estado !== "completado" && (
                    <Accion onClick={() => cambiarEstado(t, "completado")} icon={CheckCheck} className="text-emerald-700 hover:bg-emerald-50">
                      Completado
                    </Accion>
                  )}
                  {!cancelado && t.estado !== "ausente" && t.estado !== "completado" && (
                    <Accion onClick={() => cambiarEstado(t, "ausente")} icon={UserX} className="text-orange-700 hover:bg-orange-50">
                      Ausente
                    </Accion>
                  )}
                  {!cancelado ? (
                    <Accion onClick={() => cambiarEstado(t, "cancelado")} icon={XCircle} className="text-red-700 hover:bg-red-50">
                      Cancelar
                    </Accion>
                  ) : (
                    <Accion onClick={() => cambiarEstado(t, "pendiente")} icon={CalendarCheck}>
                      Restaurar
                    </Accion>
                  )}
                  <span className="mx-0.5 hidden w-px bg-border sm:block" />
                  <Accion onClick={() => cambiarPago(t, "senado")} icon={Coins} activo={t.estado_pago === "senado"}>
                    Señado
                  </Accion>
                  <Accion onClick={() => cambiarPago(t, "pagado")} icon={Wallet} activo={t.estado_pago === "pagado"}>
                    Pagado
                  </Accion>
                  {t.cliente_whatsapp && (
                    <a
                      href={waLink(t.cliente_whatsapp, recordatorio(t))}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#25D366]/10 px-2.5 text-xs font-medium text-[#128C4A] transition hover:bg-[#25D366]/20"
                    >
                      <MessageCircle className="size-3.5" /> WhatsApp
                    </a>
                  )}
                </div>
              </Card>
            </div>
          );
        })}
      </div>

      <NuevoTurnoDialog open={dialogo} onOpenChange={setDialogo} fechaInicial={fecha} />
    </div>
  );
}

function Stat({ icon: Icon, label, valor, detalle, acento }: { icon: React.ElementType; label: string; valor: string; detalle: string; acento?: boolean }) {
  return (
    <Card className={cn("gap-1 p-4", acento && "bg-primary text-primary-foreground ring-0")}>
      <div className={cn("flex items-center gap-1.5 text-xs", acento ? "opacity-85" : "text-muted-foreground")}>
        <Icon className="size-3.5" /> {label}
      </div>
      <p className="truncate text-xl font-semibold tracking-tight tabular-nums">{valor}</p>
      <p className={cn("truncate text-[11px]", acento ? "opacity-75" : "text-muted-foreground")}>{detalle}</p>
    </Card>
  );
}

function Accion({
  onClick,
  icon: Icon,
  children,
  className,
  activo,
}: {
  onClick: () => void;
  icon: React.ElementType;
  children: React.ReactNode;
  className?: string;
  activo?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition active:scale-95",
        activo ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted",
        className && !activo && className
      )}
    >
      <Icon className="size-3.5" /> {children}
    </button>
  );
}
