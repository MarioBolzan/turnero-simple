import type { Metadata } from "next";
import { StoreProvider } from "@/lib/store";
import { AdminShell } from "@/components/admin/admin-shell";

export const metadata: Metadata = {
  title: "Panel · Turnero unipersonal",
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <StoreProvider scope="admin">
      <AdminShell>{children}</AdminShell>
    </StoreProvider>
  );
}
