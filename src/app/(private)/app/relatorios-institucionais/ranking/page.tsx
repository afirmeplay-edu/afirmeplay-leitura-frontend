"use client";

import { Trophy } from "lucide-react";
import { RelatorioInstitucionalShell } from "@/components/relatorios-institucionais/relatorio-institucional-shell";

export default function Page() {
  return (
    <RelatorioInstitucionalShell
      title="Relatório de ranking"
      description="Ranking de escolas, turmas e alunos em Fluência ou ICA."
      icon={Trophy}
      emConstrucao
    />
  );
}
