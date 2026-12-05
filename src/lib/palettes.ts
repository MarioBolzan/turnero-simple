import type { Acento } from "./types";

export interface Paleta {
  id: Acento;
  nombre: string;
  primary: string;
  primaryForeground: string;
  soft: string; // fondo suave del acento
  softForeground: string;
  fondo: string; // gradiente de fondo de la vista pública
  muestra: [string, string];
}

export const PALETAS: Paleta[] = [
  {
    id: "esmeralda",
    nombre: "Esmeralda",
    primary: "oklch(0.55 0.13 165)",
    primaryForeground: "oklch(0.99 0 0)",
    soft: "oklch(0.96 0.03 165)",
    softForeground: "oklch(0.38 0.09 165)",
    fondo: "radial-gradient(1200px 500px at 50% -10%, oklch(0.93 0.05 165), transparent), oklch(0.985 0.005 165)",
    muestra: ["#0f9f74", "#d9f5ea"],
  },
  {
    id: "indigo",
    nombre: "Índigo",
    primary: "oklch(0.51 0.2 275)",
    primaryForeground: "oklch(0.99 0 0)",
    soft: "oklch(0.95 0.03 275)",
    softForeground: "oklch(0.4 0.17 275)",
    fondo: "radial-gradient(1200px 500px at 50% -10%, oklch(0.92 0.05 275), transparent), oklch(0.985 0.005 275)",
    muestra: ["#4f46e5", "#e3e4fb"],
  },
  {
    id: "terracota",
    nombre: "Terracota",
    primary: "oklch(0.58 0.14 40)",
    primaryForeground: "oklch(0.99 0 0)",
    soft: "oklch(0.95 0.03 45)",
    softForeground: "oklch(0.45 0.12 40)",
    fondo: "radial-gradient(1200px 500px at 50% -10%, oklch(0.92 0.05 50), transparent), oklch(0.985 0.008 60)",
    muestra: ["#c2603a", "#f8e5da"],
  },
  {
    id: "negro-dorado",
    nombre: "Negro / Dorado",
    primary: "oklch(0.2 0.01 80)",
    primaryForeground: "oklch(0.86 0.12 85)",
    soft: "oklch(0.95 0.03 85)",
    softForeground: "oklch(0.45 0.09 80)",
    fondo: "radial-gradient(1200px 500px at 50% -10%, oklch(0.9 0.06 85), transparent), oklch(0.98 0.006 85)",
    muestra: ["#1c1a17", "#d9b45a"],
  },
  {
    id: "rosa-nude",
    nombre: "Rosa / Nude",
    primary: "oklch(0.62 0.11 10)",
    primaryForeground: "oklch(0.99 0 0)",
    soft: "oklch(0.95 0.025 20)",
    softForeground: "oklch(0.48 0.1 10)",
    fondo: "radial-gradient(1200px 500px at 50% -10%, oklch(0.93 0.04 15), transparent), oklch(0.985 0.008 40)",
    muestra: ["#c8707f", "#f5e3dd"],
  },
];

export function getPaleta(id: Acento): Paleta {
  return PALETAS.find((p) => p.id === id) ?? PALETAS[0];
}

export function aplicarPaleta(id: Acento) {
  const p = getPaleta(id);
  const r = document.documentElement.style;
  r.setProperty("--primary", p.primary);
  r.setProperty("--primary-foreground", p.primaryForeground);
  r.setProperty("--ring", p.primary);
  r.setProperty("--accent-soft", p.soft);
  r.setProperty("--accent-soft-foreground", p.softForeground);
  r.setProperty("--fondo-publico", p.fondo);
}
