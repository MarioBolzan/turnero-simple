"use client";

import { useState } from "react";
import { Clock, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useStore } from "@/lib/store";
import { formatDuracion, formatPrecio, uid } from "@/lib/time";
import type { Servicio } from "@/lib/types";
import { cn } from "@/lib/utils";

const DURACIONES = [15, 20, 30, 45, 60, 75, 90, 120];

export function ServiciosPage() {
  const { db, guardarServicio, eliminarServicio } = useStore();
  const [editando, setEditando] = useState<Servicio | null>(null);
  const [borrar, setBorrar] = useState<Servicio | null>(null);
  const servicios = [...db.servicios].sort((a, b) => a.orden - b.orden);

  function nuevo() {
    setEditando({ id: uid(), nombre: "", descripcion: "", duracion_min: 30, precio: 0, activo: true, orden: (servicios.at(-1)?.orden ?? 0) + 1 });
  }

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Mis servicios</h1>
          <p className="text-sm text-muted-foreground">
            {servicios.filter((s) => s.activo).length} activos de {servicios.length}
          </p>
        </div>
        <Button onClick={nuevo}>
          <Plus /> Nuevo servicio
        </Button>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {servicios.map((s) => (
          <Card key={s.id} className={cn("gap-3 p-4 transition-all", !s.activo && "opacity-60")}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium">{s.nombre}</p>
                <p className="line-clamp-2 text-xs text-muted-foreground">{s.descripcion || "Sin descripción"}</p>
              </div>
              <Switch
                checked={s.activo}
                onCheckedChange={async (v) => {
                  await guardarServicio({ ...s, activo: v });
                  toast.success(v ? "Servicio activado" : "Servicio pausado", { description: s.nombre });
                }}
                aria-label="Activo"
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 text-sm">
                <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent-soft-foreground">
                  <Clock className="size-3" /> {formatDuracion(s.duracion_min)}
                </span>
                <span className="font-semibold">{formatPrecio(s.precio)}</span>
                {!s.activo && <span className="text-xs text-muted-foreground">Pausado</span>}
              </div>
              <div className="flex gap-1">
                <Button variant="ghost" size="icon-sm" onClick={() => setEditando(s)} aria-label="Editar">
                  <Pencil />
                </Button>
                <Button variant="ghost" size="icon-sm" className="text-destructive" onClick={() => setBorrar(s)} aria-label="Eliminar">
                  <Trash2 />
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <EditorServicio
        servicio={editando}
        onClose={() => setEditando(null)}
        onSave={async (s) => {
          await guardarServicio(s);
          toast.success("Servicio guardado");
          setEditando(null);
        }}
      />

      <Dialog open={!!borrar} onOpenChange={(o) => !o && setBorrar(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿Eliminar “{borrar?.nombre}”?</DialogTitle>
            <DialogDescription>Los turnos ya reservados con este servicio se conservan. Si sólo querés ocultarlo, pausalo.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBorrar(null)}>
              Volver
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                if (!borrar) return;
                await eliminarServicio(borrar.id);
                toast.success("Servicio eliminado");
                setBorrar(null);
              }}
            >
              <Trash2 /> Eliminar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EditorServicio({ servicio, onClose, onSave }: { servicio: Servicio | null; onClose: () => void; onSave: (s: Servicio) => Promise<void> }) {
  const [form, setForm] = useState<Servicio | null>(servicio);
  const [guardando, setGuardando] = useState(false);
  const [origen, setOrigen] = useState<Servicio | null>(servicio);
  if (servicio !== origen) {
    setOrigen(servicio);
    setForm(servicio);
  }

  return (
    <Dialog open={!!servicio} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{servicio?.nombre ? "Editar servicio" : "Nuevo servicio"}</DialogTitle>
          <DialogDescription>Se muestra en tu página pública si está activo.</DialogDescription>
        </DialogHeader>
        {form && (
          <form
            id="form-servicio"
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!form.nombre.trim()) return toast.error("El nombre es obligatorio.");
              if (form.duracion_min < 5) return toast.error("La duración mínima es 5 minutos.");
              setGuardando(true);
              try {
                await onSave({ ...form, nombre: form.nombre.trim(), descripcion: form.descripcion.trim() });
              } finally {
                setGuardando(false);
              }
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="s-nombre">Nombre</Label>
              <Input id="s-nombre" className="h-10" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} placeholder="Ej. Corte de pelo" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-desc">Descripción breve</Label>
              <Textarea id="s-desc" rows={2} value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Duración</Label>
              <div className="flex flex-wrap gap-1.5">
                {DURACIONES.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setForm({ ...form, duracion_min: d })}
                    className={cn("rounded-lg border px-2.5 py-1 text-xs font-medium transition", form.duracion_min === d ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}
                  >
                    {d} min
                  </button>
                ))}
              </div>
              <Input type="number" min={5} step={5} className="h-10" value={form.duracion_min} onChange={(e) => setForm({ ...form, duracion_min: Number(e.target.value) })} aria-label="Duración en minutos" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="s-precio">Precio ($)</Label>
                <Input id="s-precio" type="number" min={0} step={100} className="h-10" value={form.precio} onChange={(e) => setForm({ ...form, precio: Number(e.target.value) })} />
              </div>
              <label className="flex items-end justify-between gap-2 pb-2.5 text-sm">
                Activo
                <Switch checked={form.activo} onCheckedChange={(v) => setForm({ ...form, activo: v })} />
              </label>
            </div>
          </form>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="form-servicio" disabled={guardando}>
            {guardando && <Loader2 className="animate-spin" />} Guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
