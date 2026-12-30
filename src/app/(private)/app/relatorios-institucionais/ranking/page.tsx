"use client";

import { Trophy } from "lucide-react";
import { RelatorioInstitucionalShell } from "@/components/relatorios-institucionais/relatorio-institucional-shell";

export default function Page() {
  return (
    <RelatorioInstitucionalShell
      title="Relatório de ranking"
      icon={Trophy}
      emConstrucao
    />
  );
}
