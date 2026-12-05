"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Loader2, Lock, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Iniciales } from "@/components/estado";
import { iniciarSesion } from "@/lib/auth";
import { DEMO_EMAIL, DEMO_PASSWORD } from "@/lib/seed";
import { useStore } from "@/lib/store";

export function LoginPage() {
  const router = useRouter();
  const { db, modo } = useStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [cargando, setCargando] = useState(false);

  async function entrar(e?: React.FormEvent, cred?: { email: string; password: string }) {
    e?.preventDefault();
    setCargando(true);
    try {
      await iniciarSesion(cred?.email ?? email, cred?.password ?? password);
      router.replace("/admin");
    } catch (err) {
      toast.error((err as Error).message);
      setCargando(false);
    }
  }

  return (
    <div className="fondo-publico flex flex-1 items-center justify-center px-4 py-10">
      <div className="aparecer w-full max-w-sm">
        <Link href="/" className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Volver al perfil
        </Link>
        <Card className="gap-5 p-6">
          <div className="flex flex-col items-center text-center">
            {db.perfil.nombre ? <Iniciales nombre={db.perfil.nombre} className="size-14 text-lg" /> : <Lock className="size-8" />}
            <h1 className="mt-3 text-lg font-semibold">Panel del profesional</h1>
            <p className="text-sm text-muted-foreground">Ingresá para gestionar tu agenda</p>
          </div>

          {modo === "demo" && (
            <div className="rounded-xl bg-accent-soft p-3 text-accent-soft-foreground">
              <p className="text-xs font-medium">Acceso de prueba</p>
              <p className="mt-0.5 font-mono text-xs">
                {DEMO_EMAIL} · {DEMO_PASSWORD}
              </p>
              <Button className="mt-2 h-9 w-full" disabled={cargando} onClick={() => entrar(undefined, { email: DEMO_EMAIL, password: DEMO_PASSWORD })}>
                <Zap /> Ingreso rápido demo
              </Button>
            </div>
          )}

          <form onSubmit={entrar} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="h-10" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Contraseña</Label>
              <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="h-10" />
            </div>
            <Button type="submit" variant={modo === "demo" ? "outline" : "default"} className="h-10 w-full" disabled={cargando}>
              {cargando && <Loader2 className="animate-spin" />} Ingresar
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
