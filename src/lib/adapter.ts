import type { Bloqueo, DB, Franja, NotaCliente, Ocupado, Perfil, Servicio, Turno } from "./types";
import { crearSeed } from "./seed";
import { getSupabase, supabaseConfigurado } from "./supabase/client";
import { addDays, today } from "./time";

/**
 * Capa de datos. En modo demo todo vive en localStorage; en modo Supabase cada
 * operación se escribe en la base (con RLS). La UI usa siempre la misma interfaz.
 */
export interface Adapter {
  modo: "demo" | "supabase";
  cargar(scope: "public" | "admin"): Promise<{ db: DB; ocupados: Ocupado[] }>;
  guardarPerfil(p: Perfil): Promise<void>;
  guardarServicio(s: Servicio): Promise<void>;
  eliminarServicio(id: string): Promise<void>;
  reemplazarFranjasDia(dia: number, franjas: Franja[]): Promise<void>;
  agregarBloqueo(b: Bloqueo): Promise<void>;
  eliminarBloqueo(id: string): Promise<void>;
  reservarPublico(t: Turno): Promise<void>;
  insertarTurno(t: Turno): Promise<void>;
  actualizarTurno(id: string, patch: Partial<Turno>): Promise<void>;
  guardarNota(n: NotaCliente): Promise<void>;
  persistirLocal(db: DB): void;
  reset(): DB;
}

const LS_KEY = "turnero-unipersonal:db:v1";

const demoAdapter: Adapter = {
  modo: "demo",
  async cargar() {
    let db: DB | null = null;
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) db = JSON.parse(raw) as DB;
    } catch {
      db = null;
    }
    if (!db || !db.perfil) {
      db = crearSeed();
      localStorage.setItem(LS_KEY, JSON.stringify(db));
    }
    return { db, ocupados: [] };
  },
  async guardarPerfil() {},
  async guardarServicio() {},
  async eliminarServicio() {},
  async reemplazarFranjasDia() {},
  async agregarBloqueo() {},
  async eliminarBloqueo() {},
  async reservarPublico() {},
  async insertarTurno() {},
  async actualizarTurno() {},
  async guardarNota() {},
  persistirLocal(db) {
    localStorage.setItem(LS_KEY, JSON.stringify(db));
  },
  reset() {
    const db = crearSeed();
    localStorage.setItem(LS_KEY, JSON.stringify(db));
    return db;
  },
};

function chk<T extends { error: { message: string } | null }>(r: T): T {
  if (r.error) throw new Error(r.error.message);
  return r;
}

const trimHora = (h: string | null) => (h ? h.slice(0, 5) : h);

const supabaseAdapter: Adapter = {
  modo: "supabase",
  async cargar(scope) {
    const sb = getSupabase();
    const [perfil, servicios, franjas, bloqueos] = await Promise.all([
      sb.from("perfil").select("*").limit(1).single(),
      sb.from("servicios").select("*").order("orden"),
      sb.from("franjas_horarias").select("*"),
      sb.from("bloqueos").select("*"),
    ]);
    chk(perfil); chk(servicios); chk(franjas); chk(bloqueos);
    let turnos: Turno[] = [];
    let notas: NotaCliente[] = [];
    let ocupados: Ocupado[] = [];
    if (scope === "admin") {
      const [t, n] = await Promise.all([
        sb.from("turnos").select("*").order("fecha").order("hora_inicio"),
        sb.from("notas_clientes").select("telefono, nota"),
      ]);
      chk(t); chk(n);
      turnos = (t.data as Turno[]).map((x) => ({ ...x, hora_inicio: trimHora(x.hora_inicio)!, hora_fin: trimHora(x.hora_fin)!, precio: Number(x.precio) }));
      notas = n.data as NotaCliente[];
    } else {
      const o = chk(await sb.rpc("horarios_ocupados", { desde: today(), hasta: addDays(today(), 60) }));
      ocupados = (o.data as Ocupado[]).map((x) => ({ ...x, hora_inicio: trimHora(x.hora_inicio)!, hora_fin: trimHora(x.hora_fin)! }));
    }
    return {
      db: {
        perfil: { ...(perfil.data as Perfil), porcentaje_sena: Number((perfil.data as Perfil).porcentaje_sena) },
        servicios: (servicios.data as Servicio[]).map((s) => ({ ...s, precio: Number(s.precio) })),
        franjas: (franjas.data as Franja[]).map((f) => ({ ...f, inicio: trimHora(f.inicio)!, fin: trimHora(f.fin)! })),
        bloqueos: (bloqueos.data as Bloqueo[]).map((b) => ({ ...b, inicio: trimHora(b.inicio), fin: trimHora(b.fin) })),
        turnos,
        notas,
      },
      ocupados,
    };
  },
  async guardarPerfil(p) {
    chk(await getSupabase().from("perfil").update(p).eq("id", p.id));
  },
  async guardarServicio(s) {
    chk(await getSupabase().from("servicios").upsert(s));
  },
  async eliminarServicio(id) {
    chk(await getSupabase().from("servicios").delete().eq("id", id));
  },
  async reemplazarFranjasDia(dia, franjas) {
    const sb = getSupabase();
    chk(await sb.from("franjas_horarias").delete().eq("dia_semana", dia));
    if (franjas.length) chk(await sb.from("franjas_horarias").insert(franjas));
  },
  async agregarBloqueo(b) {
    chk(await getSupabase().from("bloqueos").insert(b));
  },
  async eliminarBloqueo(id) {
    chk(await getSupabase().from("bloqueos").delete().eq("id", id));
  },
  async reservarPublico(t) {
    chk(
      await getSupabase().rpc("reservar_turno", {
        p_servicio_id: t.servicio_id,
        p_fecha: t.fecha,
        p_hora_inicio: t.hora_inicio,
        p_nombre: t.cliente_nombre,
        p_apellido: t.cliente_apellido,
        p_whatsapp: t.cliente_whatsapp,
        p_nota: t.nota,
      })
    );
  },
  async insertarTurno(t) {
    chk(await getSupabase().from("turnos").insert(t));
  },
  async actualizarTurno(id, patch) {
    chk(await getSupabase().from("turnos").update(patch).eq("id", id));
  },
  async guardarNota(n) {
    chk(await getSupabase().from("notas_clientes").upsert(n));
  },
  persistirLocal() {},
  reset() {
    throw new Error("El reinicio de datos sólo está disponible en modo demo.");
  },
};

export const adapter: Adapter = supabaseConfigurado ? supabaseAdapter : demoAdapter;
