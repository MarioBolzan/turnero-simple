"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { DIAS_CORTOS, dayOfWeek, formatMes, parseISO } from "@/lib/time";

interface Props {
  dias: string[];
  seleccionado: string | null;
  onSelect: (d: string) => void;
  deshabilitado?: (d: string) => boolean;
  marcador?: (d: string) => number; // cantidad de turnos (admin)
}

/** Selector horizontal de fechas, cómodo para el pulgar. */
export function DateStrip({ dias, seleccionado, onSelect, deshabilitado, marcador }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>("[data-activo=true]");
    el?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [seleccionado]);

  return (
    <div ref={ref} className="no-scrollbar -mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1">
      {dias.map((d) => {
        const off = deshabilitado?.(d) ?? false;
        const activo = d === seleccionado;
        const n = marcador?.(d) ?? 0;
        return (
          <button
            key={d}
            type="button"
            disabled={off}
            data-activo={activo}
            onClick={() => onSelect(d)}
            className={cn(
              "relative flex w-14 shrink-0 snap-start flex-col items-center rounded-2xl border py-2.5 transition-all duration-200",
              activo
                ? "scale-105 border-primary bg-primary text-primary-foreground shadow-lg shadow-primary/25"
                : "border-border bg-card hover:-translate-y-0.5 hover:border-primary/40",
              off && "cursor-not-allowed opacity-40 hover:translate-y-0 hover:border-border"
            )}
          >
            <span className={cn("text-[11px] font-medium uppercase", activo ? "opacity-90" : "text-muted-foreground")}>{DIAS_CORTOS[dayOfWeek(d)]}</span>
            <span className="text-lg font-semibold leading-tight">{parseISO(d).getDate()}</span>
            <span className={cn("text-[10px] uppercase", activo ? "opacity-80" : "text-muted-foreground")}>{formatMes(d)}</span>
            {n > 0 && (
              <span className={cn("absolute -top-1.5 -right-1 flex size-5 items-center justify-center rounded-full text-[10px] font-semibold", activo ? "bg-foreground text-background" : "bg-primary text-primary-foreground")}>
                {n}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
