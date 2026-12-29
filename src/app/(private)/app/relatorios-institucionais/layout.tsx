"use client";

import { Suspense } from "react";
import { RoleGuard } from "@/components/auth/role-guard";
import { canViewRelatorios } from "@/lib/auth/roles";

export default function RelatoriosInstitucionaisLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard allow={canViewRelatorios}>
      <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Carregando...</div>}>
        {children}
      </Suspense>
    </RoleGuard>
  );
}
