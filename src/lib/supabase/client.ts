import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const forzarDemo = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

/** true sólo si hay claves reales (no los placeholders de .env.local) y no se forzó el modo demo. */
export const supabaseConfigurado =
  !forzarDemo &&
  url.startsWith("https://") &&
  !url.includes("TU-PROYECTO") &&
  key.length > 40 &&
  !key.includes("TU_");

let cliente: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!supabaseConfigurado) throw new Error("Supabase no está configurado");
  if (!cliente) cliente = createBrowserClient(url, key);
  return cliente;
}
