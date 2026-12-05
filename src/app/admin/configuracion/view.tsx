"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Copy, ExternalLink, Loader2, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Iniciales } from "@/components/estado";
import { PALETAS, aplicarPaleta } from "@/lib/palettes";
import { useStore } from "@/lib/store";
import { soloDigitos } from "@/lib/time";
import type { Perfil } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ConfiguracionPage() {
  const { db, actualizarPerfil, modo, resetDemo } = useStore();
  const [form, setForm] = useState<Perfil>(db.perfil);
  const [base, setBase] = useState(db.perfil);
  if (base !== db.perfil) {
    setBase(db.perfil);
    setForm(db.perfil);
  }
  const [guardando, setGuardando] = useState(false);
  const [confirmarReset, setConfirmarReset] = useState(false);
  const sucio = JSON.stringify(form) !== JSON.stringify(db.perfil);

  const set = <K extends keyof Perfil>(k: K, v: Perfil[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!form.nombre.trim()) return toast.error("El nombre es obligatorio.");
    setGuardando(true);
    try {
      await actualizarPerfil({ ...form, whatsapp: soloDigitos(form.whatsapp), instagram: form.instagram.replace(/^@/, "").trim() });
      toast.success("Perfil actualizado", { description: "Los cambios ya se ven en tu página pública." });
    } finally {
      setGuardando(false);
    }
  }

  async function elegirPaleta(id: Perfil["acento"]) {
    set("acento", id);
    aplicarPaleta(id); // vista previa instantánea
    await actualizarPerfil({ acento: id });
  }

  const link = typeof window !== "undefined" ? window.location.origin : "";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Personalización</h1>
        <p className="text-sm text-muted-foreground">Tu marca, tus datos de contacto y el color de tu página.</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <form onSubmit={guardar} className="space-y-5">
          <Card className="gap-4 p-4">
            <h2 className="font-semibold">Color de acento</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {PALETAS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => elegirPaleta(p.id)}
                  className={cn(
                    "relative flex flex-col items-center gap-2 rounded-xl border p-3 text-xs font-medium transition hover:-translate-y-0.5 hover:shadow-md",
                    form.acento === p.id && "border-primary ring-2 ring-primary/30"
                  )}
                >
                  <span className="flex">
                    <span className="size-7 rounded-full ring-2 ring-background" style={{ background: p.muestra[0] }} />
                    <span className="-ml-2 size-7 rounded-full ring-2 ring-background" style={{ background: p.muestra[1] }} />
                  </span>
                  {p.nombre}
                  {form.acento === p.id && (
                    <span className="absolute right-1.5 top-1.5 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Check className="size-3" />
                    </span>
                  )}
                </button>
              ))}
            </div>
          </Card>

          <Card className="gap-4 p-4">
            <h2 className="font-semibold">Perfil público</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo id="nombre" label="Nombre del profesional o estudio" value={form.nombre} onChange={(v) => set("nombre", v)} />
              <Campo id="rubro" label="Rubro / subtítulo" value={form.rubro} onChange={(v) => set("rubro", v)} placeholder="Ej. Barbería & Estética" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bio">Bio corta</Label>
              <Textarea id="bio" rows={3} maxLength={220} value={form.bio} onChange={(e) => set("bio", e.target.value)} />
              <p className="text-right text-[11px] text-muted-foreground">{form.bio.length}/220</p>
            </div>
            <Campo id="direccion" label="Dirección" value={form.direccion} onChange={(v) => set("direccion", v)} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo id="whatsapp" label="WhatsApp (con código de país)" value={form.whatsapp} onChange={(v) => set("whatsapp", v)} placeholder="5491155550000" />
              <Campo id="instagram" label="Instagram" value={form.instagram} onChange={(v) => set("instagram", v)} placeholder="usuario (sin @)" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo
                id="sena"
                label="Seña (% del precio)"
                type="number"
                value={String(form.porcentaje_sena)}
                onChange={(v) => set("porcentaje_sena", Math.max(0, Math.min(100, Number(v))))}
              />
            </div>
            <Button type="submit" disabled={!sucio || guardando} className="w-full sm:w-auto">
              {guardando ? <Loader2 className="animate-spin" /> : <Save />} Guardar cambios
            </Button>
          </Card>
        </form>

        <div className="space-y-5">
          <Card className="fondo-publico items-center gap-2 p-6 text-center">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Vista previa</p>
            <Iniciales nombre={form.nombre || "?"} className="size-16 text-xl shadow-lg" />
            <p className="text-lg font-semibold">{form.nombre || "Tu nombre"}</p>
            <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-medium text-accent-soft-foreground">{form.rubro || "Tu rubro"}</span>
            <p className="text-xs text-muted-foreground">{form.bio}</p>
            <span className="mt-1 rounded-full bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground">Reservar turno</span>
          </Card>

          <Card className="gap-3 p-4">
            <h2 className="font-semibold">Tu link para Instagram / WhatsApp</h2>
            <div className="flex gap-2">
              <Input readOnly value={link} className="h-9 font-mono text-xs" />
              <Button
                variant="outline"
                onClick={() => {
                  navigator.clipboard?.writeText(link);
                  toast.success("Link copiado");
                }}
              >
                <Copy />
              </Button>
            </div>
            <Link href="/" target="_blank" className={cn(buttonVariants({ variant: "secondary" }), "w-full")}>
              <ExternalLink /> Abrir página pública
            </Link>
          </Card>

          {modo === "demo" && (
            <Card className="gap-2 p-4">
              <h2 className="font-semibold">Modo demo</h2>
              <p className="text-xs text-muted-foreground">Los datos se guardan en este navegador. Podés volver al estado inicial de demostración cuando quieras.</p>
              <Button variant="outline" onClick={() => setConfirmarReset(true)}>
                <RotateCcw /> Restaurar datos de ejemplo
              </Button>
            </Card>
          )}
        </div>
      </div>

      <Dialog open={confirmarReset} onOpenChange={setConfirmarReset}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿Restaurar datos de ejemplo?</DialogTitle>
            <DialogDescription>Se reemplazan perfil, servicios, horarios, turnos y notas por el set de demostración.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmarReset(false)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                resetDemo();
                setConfirmarReset(false);
                toast.success("Datos de demostración restaurados");
              }}
            >
              Restaurar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Campo({ id, label, value, onChange, placeholder, type = "text" }: { id: string; label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type={type} className="h-10" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
