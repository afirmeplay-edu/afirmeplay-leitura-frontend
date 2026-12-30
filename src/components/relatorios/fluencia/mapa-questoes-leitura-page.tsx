"use client";

import { useEffect, useMemo, useState } from "react";
import { ListChecks } from "lucide-react";
import { AdminCityPicker } from "@/components/auth/admin-city-picker";
import { PageHeader } from "@/components/layout/page-header";
import { RelatorioChipFilters } from "@/components/relatorios/hub/relatorio-chip-filters";
import { PageShell } from "@/components/shared/page-shell";
import { SectionCard } from "@/components/shared/section-card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getStudentApplication } from "@/lib/api/afirme-reading/resultados";
import type { StudentApplicationResult } from "@/lib/api/afirme-reading/types";
import { getApiErrorMessage } from "@/lib/api/errors";
import { RelatorioFluenciaProvider, useRelatorioFluencia } from "@/lib/relatorios-fluencia/store";

function MapaQuestoesLeituraContent() {
  const { filtros, relatorio, catalogLoading, reportLoading, catalogError, reportError } = useRelatorioFluencia();
  const [alunoId, setAlunoId] = useState("");
  const [aplicacao, setAplicacao] = useState<StudentApplicationResult | null>(null);
  const [loadingAluno, setLoadingAluno] = useState(false);
  const [erroAluno, setErroAluno] = useState<string | null>(null);

  const alunos = useMemo(
    () =>
      [...(relatorio?.estudantes ?? [])]
        .filter((item) => item.avaliado)
        .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    [relatorio?.estudantes]
  );

  useEffect(() => {
    setAlunoId("");
    setAplicacao(null);
  }, [filtros.avaliacaoId, filtros.escolaId, filtros.serieId, filtros.turmaId]);

  useEffect(() => {
    if (!alunoId || !filtros.avaliacaoId) {
      setAplicacao(null);
      return;
    }
    const ac = new AbortController();
    setLoadingAluno(true);
    setErroAluno(null);
    void getStudentApplication(alunoId, filtros.avaliacaoId, { signal: ac.signal })
      .then((data) => {
        if (!ac.signal.aborted) setAplicacao(data);
      })
      .catch((error) => {
        if (ac.signal.aborted) return;
        setAplicacao(null);
        setErroAluno(getApiErrorMessage(error, "Não foi possível carregar as respostas do aluno."));
      })
      .finally(() => {
        if (!ac.signal.aborted) setLoadingAluno(false);
      });
    return () => ac.abort();
  }, [alunoId, filtros.avaliacaoId]);

  const respostas = aplicacao?.compreensao?.answers ?? [];

  return (
    <>
      <PageHeader title="Mapa de questões" icon={ListChecks} />
      <SectionCard title="Filtros">
        <RelatorioChipFilters alunos={alunos} alunoId={alunoId} onAlunoChange={setAlunoId} />
      </SectionCard>

      {catalogError || reportError || erroAluno ? (
        <Alert variant="destructive">
          <AlertTitle>Relatório indisponível</AlertTitle>
          <AlertDescription>{catalogError || reportError || erroAluno}</AlertDescription>
        </Alert>
      ) : null}

      {catalogLoading || reportLoading || loadingAluno ? <Skeleton className="h-40" /> : null}

      {aplicacao ? (
        <SectionCard title={aplicacao.studentName}>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Questão</TableHead>
                  <TableHead>Resposta</TableHead>
                  <TableHead>Resultado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {respostas.map((item, index) => (
                  <TableRow key={item.readingTextQuestionId || item.questionId || String(index)}>
                    <TableCell>{item.statement || item.question || `Questão ${index + 1}`}</TableCell>
                    <TableCell>{item.selectedOptionText || "—"}</TableCell>
                    <TableCell>
                      {item.isCorrect == null ? "—" : item.isCorrect ? "Acertou" : "Errou"}
                    </TableCell>
                  </TableRow>
                ))}
                {!respostas.length ? (
                  <TableRow>
                    <TableCell colSpan={3} className="py-8 text-center text-muted-foreground">
                      Sem respostas de compreensão neste aluno.
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </div>
        </SectionCard>
      ) : null}
    </>
  );
}

export function MapaQuestoesLeituraPage() {
  return (
    <PageShell>
      <AdminCityPicker />
      <RelatorioFluenciaProvider>
        <MapaQuestoesLeituraContent />
      </RelatorioFluenciaProvider>
    </PageShell>
  );
}
