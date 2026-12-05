"use client";

import { useMemo, useState } from "react";
import { Ban, CalendarOff, Loader2, Plus, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { seSolapan } from "@/lib/availability";
import { useStore } from "@/lib/store";
import { DIAS, ORDEN_SEMANA, formatFechaLarga, today, toMin } from "@/lib/time";
import { cn } from "@/lib/utils";

type Rango = { inicio: string; fin: string };

export function HorariosPage() {
  const { db, guardarFranjasDia, agregarBloqueo, eliminarBloqueo } = useStore();

  const original = useMemo(() => {
    const m: Record<number, Rango[]> = {};
    for (const d of ORDEN_SEMANA) {
      m[d] = db.franjas
        .filter((f) => f.dia_semana === d)
        .sort((a, b) => toMin(a.inicio) - toMin(b.inicio))
        .map(({ inicio, fin }) => ({ inicio, fin }));
    }
    return m;
  }, [db.franjas]);

  const [borrador, setBorrador] = useState<Record<number, Rango[]>>(original);
  const [base, setBase] = useState(original);
  if (base !== original) {
    setBase(original);
    setBorrador(original);
  }
  const [guardando, setGuardando] = useState(false);
  const cambios = ORDEN_SEMANA.filter((d) => JSON.stringify(borrador[d]) !== JSON.stringify(original[d]));

  function setDia(d: number, rangos: Rango[]) {
    setBorrador((b) => ({ ...b, [d]: rangos }));
  }

  async function guardar() {
    for (const d of cambios) {
      const r = borrador[d];
      for (const x of r) {
        if (!x.inicio || !x.fin || toMin(x.inicio) >= toMin(x.fin)) return toast.error(`${DIAS[d]}: la hora de inicio debe ser anterior al fin.`);
      }
      if (r.length === 2 && seSolapan(toMin(r[0].inicio), toMin(r[0].fin), toMin(r[1].inicio), toMin(r[1].fin)))
        return toast.error(`${DIAS[d]}: las dos franjas se superponen.`);
    }
    setGuardando(true);
    try {
      for (const d of cambios) await guardarFranjasDia(d, [...borrador[d]].sort((a, b) => toMin(a.inicio) - toMin(b.inicio)));
      toast.success("Horarios actualizados");
    } finally {
      setGuardando(false);
    }
  }

  // Bloqueos
  const [bq, setBq] = useState({ fecha: today(), completo: true, inicio: "14:00", fin: "16:00", motivo: "" });
  const futuros = db.bloqueos.filter((b) => b.fecha >= today()).sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.inicio ?? "").localeCompare(b.inicio ?? ""));

  async function crearBloqueo(e: React.FormEvent) {
    e.preventDefault();
    if (!bq.fecha) return toast.error("Elegí una fecha.");
    if (!bq.completo && toMin(bq.inicio) >= toMin(bq.fin)) return toast.error("El horario del bloqueo no es válido.");
    const afectados = db.turnos.filter(
      (t) => t.fecha === bq.fecha && t.estado !== "cancelado" && (bq.completo || seSolapan(toMin(t.hora_inicio), toMin(t.hora_fin), toMin(bq.inicio), toMin(bq.fin)))
    ).length;
    await agregarBloqueo({ fecha: bq.fecha, inicio: bq.completo ? null : bq.inicio, fin: bq.completo ? null : bq.fin, motivo: bq.motivo.trim() });
    toast.success("Bloqueo agregado", afectados ? { description: `Ojo: hay ${afectados} turno(s) ya reservados en ese período. Revisalos en la agenda.` } : undefined);
    setBq({ ...bq, motivo: "" });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Horarios y bloqueos</h1>
          <p className="text-sm text-muted-foreground">Tu jornada habitual y los días u horas que no atendés.</p>
        </div>
        <Button onClick={guardar} disabled={!cambios.length || guardando}>
          {guardando ? <Loader2 className="animate-spin" /> : <Save />} Guardar{cambios.length ? ` (${cambios.length})` : ""}
        </Button>
      </div>

      <Card className="gap-0 divide-y p-0">
        {ORDEN_SEMANA.map((d) => {
          const rangos = borrador[d] ?? [];
          const abierto = rangos.length > 0;
          return (
            <div key={d} className={cn("flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center", cambios.includes(d) && "bg-accent-soft/60")}>
              <div className="flex w-40 items-center gap-3">
                <Switch checked={abierto} onCheckedChange={(v) => setDia(d, v ? [{ inicio: "09:00", fin: "18:00" }] : [])} aria-label={`Abrir ${DIAS[d]}`} />
                <span className="font-medium">{DIAS[d]}</span>
              </div>
              {!abierto ? (
                <span className="text-sm text-muted-foreground">Cerrado</span>
              ) : (
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  {rangos.map((r, i) => (
                    <div key={i} className="flex items-center gap-1.5 rounded-xl border bg-background px-2 py-1">
                      <span className="hidden w-12 text-[11px] text-muted-foreground sm:inline">{rangos.length === 2 ? (i === 0 ? "Mañana" : "Tarde") : "Jornada"}</span>
                      <Input type="time" step={900} value={r.inicio} onChange={(e) => setDia(d, rangos.map((x, j) => (j === i ? { ...x, inicio: e.target.value } : x)))} className="h-8 w-[6.4rem] px-2" />
                      <span className="text-muted-foreground">–</span>
                      <Input type="time" step={900} value={r.fin} onChange={(e) => setDia(d, rangos.map((x, j) => (j === i ? { ...x, fin: e.target.value } : x)))} className="h-8 w-[6.4rem] px-2" />
                      {rangos.length === 2 && (
                        <button type="button" onClick={() => setDia(d, rangos.filter((_, j) => j !== i))} className="rounded p-1 text-muted-foreground hover:bg-muted" aria-label="Quitar franja">
                          <X className="size-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                  {rangos.length === 1 && (
                    <Button variant="ghost" size="sm" onClick={() => setDia(d, [{ ...rangos[0], fin: rangos[0].fin > "13:00" ? "13:00" : rangos[0].fin }, { inicio: "16:00", fin: "20:00" }])}>
                      <Plus /> Horario cortado
                    </Button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <Card className="gap-4 p-4">
          <div>
            <h2 className="flex items-center gap-2 font-semibold">
              <CalendarOff className="size-4" /> Nuevo bloqueo
            </h2>
            <p className="text-xs text-muted-foreground">Días libres, vacaciones o unas horas por trámites.</p>
          </div>
          <form onSubmit={crearBloqueo} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="bq-fecha">Fecha</Label>
              <Input id="bq-fecha" type="date" min={today()} className="h-10" value={bq.fecha} onChange={(e) => setBq({ ...bq, fecha: e.target.value })} />
            </div>
            <label className="flex items-center justify-between rounded-lg bg-muted/60 px-3 py-2 text-sm">
              Todo el día
              <Switch checked={bq.completo} onCheckedChange={(v) => setBq({ ...bq, completo: v })} />
            </label>
            {!bq.completo && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="bq-ini">Desde</Label>
                  <Input id="bq-ini" type="time" className="h-10" value={bq.inicio} onChange={(e) => setBq({ ...bq, inicio: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bq-fin">Hasta</Label>
                  <Input id="bq-fin" type="time" className="h-10" value={bq.fin} onChange={(e) => setBq({ ...bq, fin: e.target.value })} />
                </div>
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="bq-motivo">Motivo (interno)</Label>
              <Input id="bq-motivo" className="h-10" placeholder="Ej. Vacaciones, trámite, capacitación" value={bq.motivo} onChange={(e) => setBq({ ...bq, motivo: e.target.value })} />
            </div>
            <Button type="submit" className="w-full">
              <Ban /> Bloquear
            </Button>
          </form>
        </Card>

        <Card className="gap-3 p-4">
          <h2 className="font-semibold">Próximos bloqueos</h2>
          {futuros.length === 0 && <p className="text-sm text-muted-foreground">No tenés bloqueos programados.</p>}
          <ul className="space-y-2">
            {futuros.map((b) => (
              <li key={b.id} className="flex items-center gap-3 rounded-xl border px-3 py-2.5">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600">
                  <Ban className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{formatFechaLarga(b.fecha)}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {b.inicio ? `${b.inicio} a ${b.fin} hs` : "Todo el día"} · {b.motivo || "Sin motivo"}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-destructive"
                  aria-label="Eliminar bloqueo"
                  onClick={async () => {
                    await eliminarBloqueo(b.id);
                    toast.success("Bloqueo eliminado");
                  }}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
