import { ConfiguracionPage } from "./view";

// La UI depende de datos del navegador (modo demo) o de la sesión: se renderiza en el cliente.
export const instant = false;

export default function Page() {
  return <ConfiguracionPage />;
}
