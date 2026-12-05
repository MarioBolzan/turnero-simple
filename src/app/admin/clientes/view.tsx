"use client";

import { useMemo, useState } from "react";
import { MessageCircle, Search, StickyNote, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Iniciales } from "@/components/estado";
import { useStore } from "@/lib/store";
import { formatFechaLarga, formatPrecio, today, waLink } from "@/lib/time";
import type { Turno } from "@/lib/types";

interface Cliente {
  clave: string;
  telefono: string;
  nombre: string;
  visitas: number;
  reservas: number;
  ausencias: number;
  gastado: number;
  ultimo: Turno;
  proximo?: Turno;
}

export function ClientesPage() {
  const { db, guardarNota } = useStore();
  const [q, setQ] = useState("");
  const [editando, setEditando] = useState<Cliente | null>(null);
  const [texto, setTexto] = useState("");

  const clientes = useMemo(() => {
    const m = new Map<string, Turno[]>();
    for (const t of db.turnos) {
      const clave = t.cliente_whatsapp || `${t.cliente_nombre} ${t.cliente_apellido}`.trim().toLowerCase();
      m.set(clave, [...(m.get(clave) ?? []), t]);
    }
    const hoy = today();
    const lista: Cliente[] = [];
    for (const [clave, ts] of m) {
      const orden = [...ts].sort((a, b) => (a.fecha + a.hora_inicio).localeCompare(b.fecha + b.hora_inicio));
      const pasados = orden.filter((t) => t.fecha <= hoy && t.estado !== "cancelado");
      const ultimo = pasados.at(-1) ?? orden.at(-1)!;
      const completados = orden.filter((t) => t.estado === "completado");
      lista.push({
        clave,
        telefono: ultimo.cliente_whatsapp,
        nombre: `${ultimo.cliente_nombre} ${ultimo.cliente_apellido}`.trim(),
        visitas: completados.length,
        reservas: orden.filter((t) => t.estado !== "cancelado").length,
        ausencias: orden.filter((t) => t.estado === "ausente").length,
        gastado: completados.reduce((a, t) => a + t.precio, 0),
        ultimo,
        proximo: orden.find((t) => t.fecha >= hoy && (t.estado === "pendiente" || t.estado === "confirmado")),
      });
    }
    return lista.sort((a, b) => (b.ultimo.fecha + b.ultimo.hora_inicio).localeCompare(a.ultimo.fecha + a.ultimo.hora_inicio));
  }, [db.turnos]);

  const filtrados = clientes.filter((c) => {
    const s = q.trim().toLowerCase();
    return !s || c.nombre.toLowerCase().includes(s) || c.telefono.includes(s.replace(/\D/g, "") || "§");
  });

  const notaDe = (tel: string) => db.notas.find((n) => n.telefono === tel)?.nota ?? "";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Clientes</h1>
        <p className="text-sm text-muted-foreground">Historial armado automáticamente a partir de tus turnos.</p>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input placeholder="Buscar por nombre o teléfono" className="h-10 bg-background pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {filtrados.length === 0 && (
        <Card className="items-center gap-2 p-8 text-center">
          <Users className="size-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">No hay clientes que coincidan.</p>
        </Card>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {filtrados.map((c) => {
          const nota = notaDe(c.telefono);
          return (
            <Card key={c.clave} className="gap-3 p-4">
              <div className="flex items-center gap-3">
                <Iniciales nombre={c.nombre} className="size-10 text-sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{c.nombre}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">{c.telefono ? `+${c.telefono}` : "Sin teléfono"}</p>
                </div>
                {c.telefono && (
                  <a
                    href={waLink(c.telefono, `¡Hola ${c.nombre.split(" ")[0]}! `)}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg p-2 text-[#128C4A] hover:bg-[#25D366]/10"
                    aria-label="WhatsApp"
                  >
                    <MessageCircle className="size-4" />
                  </a>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <Mini label="Visitas" valor={String(c.visitas)} />
                <Mini label="Reservas" valor={String(c.reservas)} />
                <Mini label="Gastado" valor={formatPrecio(c.gastado)} />
              </div>
              <div className="space-y-0.5 text-xs text-muted-foreground">
                <p>
                  Último servicio: <span className="font-medium text-foreground">{c.ultimo.servicio_nombre}</span> · {formatFechaLarga(c.ultimo.fecha)}
                </p>
                {c.proximo && (
                  <p>
                    Próximo turno: <span className="font-medium text-foreground">{formatFechaLarga(c.proximo.fecha)} {c.proximo.hora_inicio} hs</span>
                  </p>
                )}
                {c.ausencias > 0 && <p className="text-orange-700">Ausencias: {c.ausencias}</p>}
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditando(c);
                  setTexto(nota);
                }}
                className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-left text-xs text-amber-900 transition hover:bg-amber-100"
              >
                <StickyNote className="mt-0.5 size-3.5 shrink-0" />
                {nota || <span className="opacity-70">Agregar nota interna…</span>}
              </button>
            </Card>
          );
        })}
      </div>

      <Dialog open={!!editando} onOpenChange={(o) => !o && setEditando(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nota interna · {editando?.nombre}</DialogTitle>
            <DialogDescription>Sólo la ves vos. Aparece en la agenda junto a sus turnos.</DialogDescription>
          </DialogHeader>
          <Textarea rows={4} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ej. Usa tintura N° 7 · Piel sensible" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditando(null)}>
              Cancelar
            </Button>
            <Button
              onClick={async () => {
                if (!editando) return;
                if (!editando.telefono) return toast.error("Este cliente no tiene teléfono para asociar la nota.");
                await guardarNota(editando.telefono, texto.trim());
                toast.success("Nota guardada");
                setEditando(null);
              }}
            >
              Guardar nota
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Mini({ label, valor }: { label: string; valor: string }) {
  return (
    <div className="rounded-lg bg-muted/60 px-2 py-1.5">
      <p className="truncate text-sm font-semibold tabular-nums">{valor}</p>
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
    </div>
  );
}
