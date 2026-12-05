export type EstadoTurno = "pendiente" | "confirmado" | "completado" | "ausente" | "cancelado";
export type EstadoPago = "pendiente" | "senado" | "pagado";
export type Acento = "esmeralda" | "indigo" | "terracota" | "negro-dorado" | "rosa-nude";

export interface Perfil {
  id: string;
  nombre: string;
  rubro: string;
  bio: string;
  direccion: string;
  whatsapp: string; // solo dígitos con código de país, ej. 5491155550000
  instagram: string; // usuario sin @
  acento: Acento;
  porcentaje_sena: number; // % del precio que se toma como seña
}

export interface Servicio {
  id: string;
  nombre: string;
  descripcion: string;
  duracion_min: number;
  precio: number;
  activo: boolean;
  orden: number;
}

/** Franja de atención habitual. Un día puede tener 0 (cerrado), 1 o 2 franjas. */
export interface Franja {
  id: string;
  dia_semana: number; // 0 = Domingo ... 6 = Sábado
  inicio: string; // HH:MM
  fin: string; // HH:MM
}

/** Bloqueo puntual. Si inicio/fin son null bloquea el día completo. */
export interface Bloqueo {
  id: string;
  fecha: string; // YYYY-MM-DD
  inicio: string | null;
  fin: string | null;
  motivo: string;
}

export interface Turno {
  id: string;
  servicio_id: string | null;
  servicio_nombre: string;
  duracion_min: number;
  precio: number;
  fecha: string; // YYYY-MM-DD
  hora_inicio: string; // HH:MM
  hora_fin: string; // HH:MM
  cliente_nombre: string;
  cliente_apellido: string;
  cliente_whatsapp: string;
  nota: string;
  estado: EstadoTurno;
  estado_pago: EstadoPago;
  origen: "web" | "manual";
  creado_en: string;
}

export interface NotaCliente {
  telefono: string; // dígitos normalizados
  nota: string;
}

/** Intervalo ocupado sin datos personales (lo que ve la vista pública en modo Supabase). */
export interface Ocupado {
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
}

export interface DB {
  perfil: Perfil;
  servicios: Servicio[];
  franjas: Franja[];
  bloqueos: Bloqueo[];
  turnos: Turno[];
  notas: NotaCliente[];
}

export type NuevoTurno = Omit<Turno, "id" | "creado_en" | "hora_fin" | "servicio_nombre" | "duracion_min" | "precio"> & {
  servicio_id: string;
};
