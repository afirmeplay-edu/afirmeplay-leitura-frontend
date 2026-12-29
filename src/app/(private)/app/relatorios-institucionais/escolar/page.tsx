"use client";

import { FileText } from "lucide-react";
import { RelatorioInstitucionalShell } from "@/components/relatorios-institucionais/relatorio-institucional-shell";

export default function Page() {
  return (
    <RelatorioInstitucionalShell
      title="Relatório escolar"
      description="Indicadores por escola, turma e aluno em Fluência ou ICA."
      icon={FileText}
      emConstrucao
    />
  );
}
