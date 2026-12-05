"use client";

import { DEMO_EMAIL, DEMO_PASSWORD } from "./seed";
import { getSupabase, supabaseConfigurado } from "./supabase/client";

const SESSION_KEY = "turnero-unipersonal:demo-session";

export async function obtenerSesion(): Promise<{ email: string } | null> {
  if (supabaseConfigurado) {
    const { data } = await getSupabase().auth.getUser();
    return data.user ? { email: data.user.email ?? "" } : null;
  }
  const raw = localStorage.getItem(SESSION_KEY);
  return raw ? (JSON.parse(raw) as { email: string }) : null;
}

export async function iniciarSesion(email: string, password: string): Promise<void> {
  if (supabaseConfigurado) {
    const { error } = await getSupabase().auth.signInWithPassword({ email, password });
    if (error) throw new Error("Email o contraseña incorrectos.");
    return;
  }
  if (email.trim().toLowerCase() !== DEMO_EMAIL || password !== DEMO_PASSWORD) {
    throw new Error("Credenciales inválidas. Usá el acceso rápido de prueba.");
  }
  localStorage.setItem(SESSION_KEY, JSON.stringify({ email: DEMO_EMAIL }));
}

export async function cerrarSesion(): Promise<void> {
  if (supabaseConfigurado) await getSupabase().auth.signOut();
  localStorage.removeItem(SESSION_KEY);
}
