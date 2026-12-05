"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CalendarDays, Clock, ExternalLink, Loader2, LogOut, Palette, Scissors, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Iniciales } from "@/components/estado";
import { cerrarSesion, obtenerSesion } from "@/lib/auth";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/admin", label: "Agenda", icon: CalendarDays },
  { href: "/admin/servicios", label: "Servicios", icon: Scissors },
  { href: "/admin/horarios", label: "Horarios", icon: Clock },
  { href: "/admin/clientes", label: "Clientes", icon: Users },
  { href: "/admin/configuracion", label: "Marca", icon: Palette },
] as const;

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { ready, db, modo } = useStore();
  const esLogin = pathname === "/admin/login";
  const [auth, setAuth] = useState<"cargando" | "ok" | "no">("cargando");

  useEffect(() => {
    if (esLogin) return;
    let vivo = true;
    obtenerSesion().then((s) => {
      if (!vivo) return;
      if (s) setAuth("ok");
      else {
        setAuth("no");
        router.replace("/admin/login");
      }
    });
    return () => {
      vivo = false;
    };
  }, [esLogin, router]);

  if (esLogin) return <>{children}</>;

  if (auth !== "ok" || !ready) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  async function salir() {
    await cerrarSesion();
    router.replace("/admin/login");
  }

  return (
    <div className="flex flex-1 flex-col bg-muted/40">
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4">
          <Iniciales nombre={db.perfil.nombre} className="size-8 text-xs" />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-semibold">{db.perfil.nombre}</p>
            <p className="truncate text-[11px] text-muted-foreground">
              Panel del profesional{modo === "demo" && " · Modo demo"}
            </p>
          </div>
          <nav className="hidden items-center gap-1 md:flex">
            {NAV.map((n) => {
              const activo = pathname === n.href;
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition-colors",
                    activo ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <n.icon className="size-4" />
                  {n.label}
                </Link>
              );
            })}
          </nav>
          <Link href="/" target="_blank" className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground" title="Ver página pública">
            <ExternalLink className="size-4" />
          </Link>
          <Button variant="ghost" size="icon" onClick={salir} title="Cerrar sesión">
            <LogOut />
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-5 md:pb-10">{children}</main>

      {/* Navegación inferior mobile */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <div className="grid grid-cols-5">
          {NAV.map((n) => {
            const activo = pathname === n.href;
            return (
              <Link key={n.href} href={n.href} className={cn("flex flex-col items-center gap-0.5 py-2.5 text-[11px] transition-colors", activo ? "text-primary" : "text-muted-foreground")}>
                <n.icon className={cn("size-5 transition-transform", activo && "scale-110")} />
                {n.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
