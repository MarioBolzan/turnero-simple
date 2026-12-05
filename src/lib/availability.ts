import type { Bloqueo, Franja, Ocupado } from "./types";
import { dayOfWeek, nowMin, toHHMM, toMin, today } from "./time";

export const PASO_MIN = 15;

interface Contexto {
  franjas: Franja[];
  bloqueos: Bloqueo[];
  ocupados: Ocupado[]; // turnos no cancelados (o intervalos ocupados) — ya filtrados
}

/** Regla de solapamiento: inicio_nuevo < fin_existente AND fin_nuevo > inicio_existente */
export function seSolapan(aIni: number, aFin: number, bIni: number, bFin: number): boolean {
  return aIni < bFin && aFin > bIni;
}

function franjasDelDia(fecha: string, franjas: Franja[]) {
  const dow = dayOfWeek(fecha);
  return franjas
    .filter((f) => f.dia_semana === dow)
    .map((f) => ({ ini: toMin(f.inicio), fin: toMin(f.fin) }))
    .sort((a, b) => a.ini - b.ini);
}

function ocupadosDelDia(fecha: string, ctx: Contexto) {
  const res: { ini: number; fin: number }[] = [];
  for (const b of ctx.bloqueos) {
    if (b.fecha !== fecha) continue;
    if (!b.inicio || !b.fin) return null; // día completo bloqueado
    res.push({ ini: toMin(b.inicio), fin: toMin(b.fin) });
  }
  for (const t of ctx.ocupados) {
    if (t.fecha !== fecha) continue;
    res.push({ ini: toMin(t.hora_inicio), fin: toMin(t.hora_fin) });
  }
  return res;
}

/** Devuelve los horarios de inicio (HH:MM) libres para un servicio de `duracion` minutos. */
export function horariosLibres(fecha: string, duracion: number, ctx: Contexto): string[] {
  const ocupados = ocupadosDelDia(fecha, ctx);
  if (ocupados === null) return [];
  const esHoy = fecha === today();
  const ahora = nowMin();
  const libres: string[] = [];
  for (const fr of franjasDelDia(fecha, ctx.franjas)) {
    for (let ini = fr.ini; ini + duracion <= fr.fin; ini += PASO_MIN) {
      const fin = ini + duracion;
      if (esHoy && ini <= ahora) continue;
      if (ocupados.some((o) => seSolapan(ini, fin, o.ini, o.fin))) continue;
      libres.push(toHHMM(ini));
    }
  }
  return libres;
}

export function diaAbierto(fecha: string, ctx: Omit<Contexto, "ocupados">): boolean {
  if (ctx.bloqueos.some((b) => b.fecha === fecha && (!b.inicio || !b.fin))) return false;
  return franjasDelDia(fecha, ctx.franjas).length > 0;
}

/**
 * Valida un turno concreto. Por defecto exige que caiga dentro de la jornada;
 * para turnos manuales del dueño se puede omitir (`dentroDeJornada: false`) pero
 * nunca se permite solapamiento con otros turnos ni con bloqueos.
 */
export function validarTurno(
  fecha: string,
  inicio: string,
  duracion: number,
  ctx: Contexto,
  opts: { dentroDeJornada?: boolean } = {}
): string | null {
  const ini = toMin(inicio);
  const fin = ini + duracion;
  if (fin > 24 * 60) return "El turno termina después de medianoche.";
  const ocupados = ocupadosDelDia(fecha, ctx);
  if (ocupados === null) return "Ese día está bloqueado.";
  if (opts.dentroDeJornada !== false) {
    const fr = franjasDelDia(fecha, ctx.franjas);
    if (!fr.some((f) => ini >= f.ini && fin <= f.fin)) return "El horario está fuera de la jornada laboral.";
  }
  if (ocupados.some((o) => seSolapan(ini, fin, o.ini, o.fin))) return "Ese horario se superpone con otro turno o bloqueo.";
  return null;
}
