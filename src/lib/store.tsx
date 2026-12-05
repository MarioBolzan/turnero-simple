"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { adapter } from "./adapter";
import { validarTurno } from "./availability";
import { aplicarPaleta } from "./palettes";
import { soloDigitos, toHHMM, toMin, uid } from "./time";
import type { Bloqueo, DB, Franja, NotaCliente, NuevoTurno, Ocupado, Perfil, Servicio, Turno } from "./types";

interface StoreValue {
  ready: boolean;
  modo: "demo" | "supabase";
  db: DB;
  /** Intervalos ocupados (sin datos personales) usados por el motor de disponibilidad. */
  ocupados: Ocupado[];
  recargar(): Promise<void>;
  actualizarPerfil(patch: Partial<Perfil>): Promise<void>;
  guardarServicio(s: Servicio): Promise<void>;
  eliminarServicio(id: string): Promise<void>;
  guardarFranjasDia(dia: number, franjas: Omit<Franja, "id" | "dia_semana">[]): Promise<void>;
  agregarBloqueo(b: Omit<Bloqueo, "id">): Promise<void>;
  eliminarBloqueo(id: string): Promise<void>;
  crearTurno(t: NuevoTurno, opts: { publico: boolean; forzarFueraDeJornada?: boolean }): Promise<Turno>;
  actualizarTurno(id: string, patch: Partial<Turno>): Promise<void>;
  guardarNota(telefono: string, nota: string): Promise<void>;
  resetDemo(): void;
}

const Ctx = createContext<StoreValue | null>(null);

const VACIO: DB = {
  perfil: { id: "", nombre: "", rubro: "", bio: "", direccion: "", whatsapp: "", instagram: "", acento: "esmeralda", porcentaje_sena: 30 },
  servicios: [],
  franjas: [],
  bloqueos: [],
  turnos: [],
  notas: [],
};

export function StoreProvider({ scope, children }: { scope: "public" | "admin"; children: React.ReactNode }) {
  const [db, setDb] = useState<DB>(VACIO);
  const [ocupadosRemotos, setOcupadosRemotos] = useState<Ocupado[]>([]);
  const [ready, setReady] = useState(false);
  const dbRef = useRef(db);

  const commit = useCallback((next: DB) => {
    dbRef.current = next;
    setDb(next);
    adapter.persistirLocal(next);
  }, []);

  const recargar = useCallback(async () => {
    try {
      const { db, ocupados } = await adapter.cargar(scope);
      dbRef.current = db;
      setDb(db);
      setOcupadosRemotos(ocupados);
    } catch (e) {
      toast.error("No se pudieron cargar los datos", { description: (e as Error).message });
    } finally {
      setReady(true);
    }
  }, [scope]);

  useEffect(() => {
    // Carga inicial desde localStorage / Supabase (sólo existe en el cliente).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    recargar();
  }, [recargar]);

  // Sincroniza entre pestañas en modo demo (ej. reservar en "/" y ver el turno en "/admin").
  useEffect(() => {
    if (adapter.modo !== "demo") return;
    const onStorage = () => recargar();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [recargar]);

  useEffect(() => {
    if (ready) aplicarPaleta(db.perfil.acento);
  }, [ready, db.perfil.acento]);

  const ocupados = useMemo<Ocupado[]>(() => {
    if (adapter.modo === "supabase" && scope === "public") return ocupadosRemotos;
    return db.turnos.filter((t) => t.estado !== "cancelado").map(({ fecha, hora_inicio, hora_fin }) => ({ fecha, hora_inicio, hora_fin }));
  }, [db.turnos, ocupadosRemotos, scope]);

  /** Aplica el cambio local, lo escribe en el backend y revierte si falla. */
  const mutar = useCallback(
    async (next: DB, remoto: () => Promise<void>) => {
      const prev = dbRef.current;
      commit(next);
      try {
        await remoto();
      } catch (e) {
        commit(prev);
        toast.error("No se pudo guardar", { description: (e as Error).message });
        throw e;
      }
    },
    [commit]
  );

  const value = useMemo<StoreValue>(() => {
    const cur = () => dbRef.current;
    return {
      ready,
      modo: adapter.modo,
      db,
      ocupados,
      recargar,
      async actualizarPerfil(patch) {
        const perfil = { ...cur().perfil, ...patch };
        await mutar({ ...cur(), perfil }, () => adapter.guardarPerfil(perfil));
      },
      async guardarServicio(s) {
        const existe = cur().servicios.some((x) => x.id === s.id);
        const servicios = existe ? cur().servicios.map((x) => (x.id === s.id ? s : x)) : [...cur().servicios, s];
        await mutar({ ...cur(), servicios }, () => adapter.guardarServicio(s));
      },
      async eliminarServicio(id) {
        await mutar({ ...cur(), servicios: cur().servicios.filter((s) => s.id !== id) }, () => adapter.eliminarServicio(id));
      },
      async guardarFranjasDia(dia, lista) {
        const nuevas: Franja[] = lista.map((f) => ({ id: uid(), dia_semana: dia, inicio: f.inicio, fin: f.fin }));
        const franjas = [...cur().franjas.filter((f) => f.dia_semana !== dia), ...nuevas];
        await mutar({ ...cur(), franjas }, () => adapter.reemplazarFranjasDia(dia, nuevas));
      },
      async agregarBloqueo(b) {
        const nuevo = { ...b, id: uid() };
        await mutar({ ...cur(), bloqueos: [...cur().bloqueos, nuevo] }, () => adapter.agregarBloqueo(nuevo));
      },
      async eliminarBloqueo(id) {
        await mutar({ ...cur(), bloqueos: cur().bloqueos.filter((b) => b.id !== id) }, () => adapter.eliminarBloqueo(id));
      },
      async crearTurno(t, opts) {
        const s = cur().servicios.find((x) => x.id === t.servicio_id);
        if (!s) throw new Error("Servicio inexistente");
        const error = validarTurno(t.fecha, t.hora_inicio, s.duracion_min, { franjas: cur().franjas, bloqueos: cur().bloqueos, ocupados }, { dentroDeJornada: !opts.forzarFueraDeJornada });
        if (error) throw new Error(error);
        const turno: Turno = {
          ...t,
          id: uid(),
          cliente_whatsapp: soloDigitos(t.cliente_whatsapp),
          servicio_nombre: s.nombre,
          duracion_min: s.duracion_min,
          precio: s.precio,
          hora_fin: toHHMM(toMin(t.hora_inicio) + s.duracion_min),
          creado_en: new Date().toISOString(),
        };
        if (opts.publico && adapter.modo === "supabase") {
          await adapter.reservarPublico(turno);
          setOcupadosRemotos((o) => [...o, { fecha: turno.fecha, hora_inicio: turno.hora_inicio, hora_fin: turno.hora_fin }]);
          return turno;
        }
        await mutar({ ...cur(), turnos: [...cur().turnos, turno] }, () => adapter.insertarTurno(turno));
        return turno;
      },
      async actualizarTurno(id, patch) {
        const turnos = cur().turnos.map((t) => (t.id === id ? { ...t, ...patch } : t));
        await mutar({ ...cur(), turnos }, () => adapter.actualizarTurno(id, patch));
      },
      async guardarNota(telefono, nota) {
        const n: NotaCliente = { telefono: soloDigitos(telefono), nota };
        const notas = [...cur().notas.filter((x) => x.telefono !== n.telefono), n];
        await mutar({ ...cur(), notas }, () => adapter.guardarNota(n));
      },
      resetDemo() {
        const fresh = adapter.reset();
        dbRef.current = fresh;
        setDb(fresh);
      },
    };
  }, [ready, db, ocupados, recargar, mutar]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): StoreValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore debe usarse dentro de <StoreProvider>");
  return v;
}
