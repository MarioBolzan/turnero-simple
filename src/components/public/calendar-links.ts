import type { Perfil, Turno } from "@/lib/types";

function stamp(fecha: string, hora: string) {
  return `${fecha.replace(/-/g, "")}T${hora.replace(":", "")}00`;
}

export function googleCalendarUrl(t: Turno, p: Perfil): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `${t.servicio_nombre} · ${p.nombre}`,
    dates: `${stamp(t.fecha, t.hora_inicio)}/${stamp(t.fecha, t.hora_fin)}`,
    details: `Turno reservado online.${t.nota ? `\nNota: ${t.nota}` : ""}`,
    location: p.direccion,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function descargarIcs(t: Turno, p: Perfil) {
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Turnero Unipersonal//ES",
    "BEGIN:VEVENT",
    `UID:${t.id}@turnero`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z`,
    `DTSTART:${stamp(t.fecha, t.hora_inicio)}`,
    `DTEND:${stamp(t.fecha, t.hora_fin)}`,
    `SUMMARY:${t.servicio_nombre} · ${p.nombre}`,
    `LOCATION:${p.direccion}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "turno.ics";
  a.click();
  URL.revokeObjectURL(url);
}
