import type { DB, EstadoPago, EstadoTurno, Franja, Servicio, Turno } from "./types";
import { addDays, dayOfWeek, toHHMM, toMin, today } from "./time";

export const DEMO_EMAIL = "admin@demo.com";
export const DEMO_PASSWORD = "demo1234";

const servicios: Servicio[] = [
  { id: "srv-cejas", nombre: "Perfilado de cejas", descripcion: "Diseño y perfilado con pinza e hilo según tu rostro.", duracion_min: 20, precio: 6000, activo: true, orden: 1 },
  { id: "srv-corte", nombre: "Corte & brushing", descripcion: "Lavado, corte personalizado y peinado final.", duracion_min: 30, precio: 12000, activo: true, orden: 2 },
  { id: "srv-mani", nombre: "Manicura semipermanente", descripcion: "Limado, cutículas y esmaltado de larga duración.", duracion_min: 45, precio: 15000, activo: true, orden: 3 },
  { id: "srv-facial", nombre: "Limpieza facial profunda", descripcion: "Higiene, extracción, máscara y humectación.", duracion_min: 60, precio: 22000, activo: true, orden: 4 },
  { id: "srv-masaje", nombre: "Masaje descontracturante", descripcion: "Espalda, cuello y hombros con aceites esenciales.", duracion_min: 90, precio: 30000, activo: true, orden: 5 },
];

function f(dia: number, inicio: string, fin: string, n = 1): Franja {
  return { id: `fr-${dia}-${n}`, dia_semana: dia, inicio, fin };
}

/** Lunes a Sábado. Lun/Mié/Vie con horario cortado. Domingo cerrado. */
const franjas: Franja[] = [
  f(1, "09:00", "13:00", 1), f(1, "16:00", "20:30", 2),
  f(2, "10:00", "19:00"),
  f(3, "09:00", "13:00", 1), f(3, "16:00", "20:30", 2),
  f(4, "10:00", "19:00"),
  f(5, "09:00", "13:00", 1), f(5, "16:00", "20:30", 2),
  f(6, "09:00", "14:00"),
];

function proximoDiaAbierto(desde: string): string {
  let d = desde;
  for (let i = 0; i < 7; i++) {
    if (franjas.some((fr) => fr.dia_semana === dayOfWeek(d))) return d;
    d = addDays(d, 1);
  }
  return desde;
}

function primeraFranja(fecha: string): number {
  const fr = franjas.filter((x) => x.dia_semana === dayOfWeek(fecha)).sort((a, b) => toMin(a.inicio) - toMin(b.inicio))[0];
  return fr ? toMin(fr.inicio) : 9 * 60;
}

type Plan = [offset: number, servicioId: string, nombre: string, apellido: string, tel: string, nota: string, estado: EstadoTurno, pago: EstadoPago];

function armarTurnos(fecha: string, plan: Plan[]): Turno[] {
  const base = primeraFranja(fecha);
  return plan.map(([offset, sid, nombre, apellido, tel, nota, estado, pago], i) => {
    const s = servicios.find((x) => x.id === sid)!;
    const ini = base + offset;
    return {
      id: `seed-${fecha}-${i}`,
      servicio_id: s.id,
      servicio_nombre: s.nombre,
      duracion_min: s.duracion_min,
      precio: s.precio,
      fecha,
      hora_inicio: toHHMM(ini),
      hora_fin: toHHMM(ini + s.duracion_min),
      cliente_nombre: nombre,
      cliente_apellido: apellido,
      cliente_whatsapp: tel,
      nota,
      estado,
      estado_pago: pago,
      origen: i % 2 ? "manual" : "web",
      creado_en: new Date().toISOString(),
    };
  });
}

export function crearSeed(): DB {
  const dia1 = proximoDiaAbierto(today());
  const dia2 = proximoDiaAbierto(addDays(dia1, 1));
  const turnos = [
    ...armarTurnos(dia1, [
      [0, "srv-corte", "Camila", "Fernández", "5491161234567", "Es mi primera vez", "completado", "pagado"],
      [60, "srv-facial", "Lucía", "Martínez", "5491162345678", "", "confirmado", "senado"],
      [150, "srv-mani", "Sofía", "Gómez", "5491163456789", "Tono nude, por favor", "pendiente", "pendiente"],
    ]),
    ...armarTurnos(dia2, [
      [0, "srv-cejas", "Martina", "López", "5491164567890", "", "confirmado", "senado"],
      [30, "srv-masaje", "Julieta", "Romero", "5491165678901", "Contractura en hombro derecho", "pendiente", "pendiente"],
      [120, "srv-corte", "Camila", "Fernández", "5491161234567", "Corte + brushing", "confirmado", "pendiente"],
    ]),
  ];

  return {
    perfil: {
      id: "perfil-demo",
      nombre: "Valentina Sosa",
      rubro: "Estética & Cuidado Personal",
      bio: "Más de 8 años cuidando tu imagen. Atención personalizada, sin apuros y con productos de primera línea. ✨",
      direccion: "Av. Santa Fe 1234, Palermo, CABA",
      whatsapp: "5491155550000",
      instagram: "valentina.estetica",
      acento: "esmeralda",
      porcentaje_sena: 30,
    },
    servicios,
    franjas,
    bloqueos: [
      { id: "blq-1", fecha: addDays(today(), 6), inicio: "16:00", fin: "18:00", motivo: "Trámite personal" },
      { id: "blq-2", fecha: addDays(today(), 13), inicio: null, fin: null, motivo: "Día libre" },
    ],
    turnos,
    notas: [
      { telefono: "5491161234567", nota: "Usa tintura N° 7. Prefiere turnos temprano." },
      { telefono: "5491165678901", nota: "Piel sensible: evitar aceites con fragancia." },
    ],
  };
}
