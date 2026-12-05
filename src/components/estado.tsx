import { cn } from "@/lib/utils";
import type { EstadoPago, EstadoTurno } from "@/lib/types";

export const ESTADOS_TURNO: Record<EstadoTurno, { label: string; clase: string; punto: string }> = {
  pendiente: { label: "Pendiente", clase: "bg-amber-100 text-amber-800 ring-amber-200", punto: "bg-amber-400" },
  confirmado: { label: "Confirmado", clase: "bg-blue-100 text-blue-800 ring-blue-200", punto: "bg-blue-500" },
  completado: { label: "Completado", clase: "bg-emerald-100 text-emerald-800 ring-emerald-200", punto: "bg-emerald-500" },
  ausente: { label: "Ausente", clase: "bg-orange-100 text-orange-800 ring-orange-200", punto: "bg-orange-500" },
  cancelado: { label: "Cancelado", clase: "bg-red-100 text-red-700 ring-red-200", punto: "bg-red-500" },
};

export const ESTADOS_PAGO: Record<EstadoPago, { label: string; clase: string }> = {
  pendiente: { label: "Sin pagar", clase: "bg-zinc-100 text-zinc-600 ring-zinc-200" },
  senado: { label: "Señado", clase: "bg-violet-100 text-violet-800 ring-violet-200" },
  pagado: { label: "Pagado", clase: "bg-emerald-100 text-emerald-800 ring-emerald-200" },
};

export function EstadoBadge({ estado, className }: { estado: EstadoTurno; className?: string }) {
  const e = ESTADOS_TURNO[estado];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset", e.clase, className)}>
      <span className={cn("size-1.5 rounded-full", e.punto)} />
      {e.label}
    </span>
  );
}

export function PagoBadge({ estado, className }: { estado: EstadoPago; className?: string }) {
  const e = ESTADOS_PAGO[estado];
  return (
    <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset", e.clase, className)}>{e.label}</span>
  );
}

export function Iniciales({ nombre, className }: { nombre: string; className?: string }) {
  const ini = nombre
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  return (
    <div className={cn("flex items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground", className)}>{ini || "?"}</div>
  );
}
