"use client";

import { useMemo, useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { horariosLibres } from "@/lib/availability";
import { useStore } from "@/lib/store";
import { formatDuracion, formatPrecio, soloDigitos } from "@/lib/time";
import type { EstadoTurno } from "@/lib/types";

export const selectClass =
  "h-10 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function NuevoTurnoDialog({ open, onOpenChange, fechaInicial }: { open: boolean; onOpenChange: (o: boolean) => void; fechaInicial: string }) {
  const { db, ocupados, crearTurno } = useStore();
  const activos = db.servicios.filter((s) => s.activo).sort((a, b) => a.orden - b.orden);
  const [servicioId, setServicioId] = useState(activos[0]?.id ?? "");
  const [fecha, setFecha] = useState(fechaInicial);
  const [hora, setHora] = useState("");
  const [libre, setLibre] = useState(false);
  const [estado, setEstado] = useState<EstadoTurno>("confirmado");
  const [form, setForm] = useState({ nombre: "", apellido: "", whatsapp: "", nota: "" });
  const [guardando, setGuardando] = useState(false);
  const [ultimaFecha, setUltimaFecha] = useState(fechaInicial);

  // Si cambia el día elegido en la agenda, el diálogo arranca en ese día.
  if (fechaInicial !== ultimaFecha) {
    setUltimaFecha(fechaInicial);
    setFecha(fechaInicial);
    setHora("");
  }

  const servicio = db.servicios.find((s) => s.id === servicioId);
  const libres = useMemo(
    () => (servicio && fecha ? horariosLibres(fecha, servicio.duracion_min, { franjas: db.franjas, bloqueos: db.bloqueos, ocupados }) : []),
    [servicio, fecha, db.franjas, db.bloqueos, ocupados]
  );

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!servicio || !fecha || !hora) return toast.error("Elegí servicio, fecha y horario.");
    if (!form.nombre.trim()) return toast.error("Ingresá el nombre del cliente.");
    setGuardando(true);
    try {
      await crearTurno(
        {
          servicio_id: servicio.id,
          fecha,
          hora_inicio: hora,
          cliente_nombre: form.nombre.trim(),
          cliente_apellido: form.apellido.trim(),
          cliente_whatsapp: soloDigitos(form.whatsapp),
          nota: form.nota.trim(),
          estado,
          estado_pago: "pendiente",
          origen: "manual",
        },
        { publico: false, forzarFueraDeJornada: libre }
      );
      toast.success("Turno agendado", { description: `${form.nombre} · ${hora} hs` });
      setForm({ nombre: "", apellido: "", whatsapp: "", nota: "" });
      setHora("");
      onOpenChange(false);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="size-4" /> Nuevo turno manual
          </DialogTitle>
          <DialogDescription>Para clientes que te escribieron por WhatsApp o te llamaron.</DialogDescription>
        </DialogHeader>
        <form id="nuevo-turno" onSubmit={guardar} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="nt-servicio">Servicio</Label>
            <select id="nt-servicio" className={selectClass} value={servicioId} onChange={(e) => { setServicioId(e.target.value); setHora(""); }}>
              {activos.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nombre} · {formatDuracion(s.duracion_min)} · {formatPrecio(s.precio)}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="nt-fecha">Fecha</Label>
              <Input id="nt-fecha" type="date" className="h-10" value={fecha} onChange={(e) => { setFecha(e.target.value); setHora(""); }} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="nt-hora">Horario</Label>
              {libre ? (
                <Input id="nt-hora" type="time" step={300} className="h-10" value={hora} onChange={(e) => setHora(e.target.value)} />
              ) : (
                <select id="nt-hora" className={selectClass} value={hora} onChange={(e) => setHora(e.target.value)}>
                  <option value="">{libres.length ? "Elegir…" : "Sin horarios libres"}</option>
                  {libres.map((h) => (
                    <option key={h} value={h}>
                      {h} hs
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
          <label className="flex items-center justify-between gap-3 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
            Horario libre (fuera de la jornada habitual)
            <Switch checked={libre} onCheckedChange={(v) => { setLibre(v); setHora(""); }} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="nt-nombre">Nombre</Label>
              <Input id="nt-nombre" className="h-10" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="nt-apellido">Apellido</Label>
              <Input id="nt-apellido" className="h-10" value={form.apellido} onChange={(e) => setForm({ ...form, apellido: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="nt-wa">WhatsApp</Label>
              <Input id="nt-wa" type="tel" className="h-10" placeholder="54911…" value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="nt-estado">Estado</Label>
              <select id="nt-estado" className={selectClass} value={estado} onChange={(e) => setEstado(e.target.value as EstadoTurno)}>
                <option value="confirmado">Confirmado</option>
                <option value="pendiente">Pendiente</option>
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="nt-nota">Nota</Label>
            <Textarea id="nt-nota" rows={2} value={form.nota} onChange={(e) => setForm({ ...form, nota: e.target.value })} />
          </div>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" form="nuevo-turno" disabled={guardando}>
            {guardando && <Loader2 className="animate-spin" />} Agendar turno
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
