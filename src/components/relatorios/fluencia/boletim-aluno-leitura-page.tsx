"use client";

import { useEffect, useMemo, useState } from "react";
import { BookMarked } from "lucide-react";
import { AdminCityPicker } from "@/components/auth/admin-city-picker";
import { PageHeader } from "@/components/layout/page-header";
import { RelatorioChipFilters } from "@/components/relatorios/hub/relatorio-chip-filters";
import { PageShell } from "@/components/shared/page-shell";
import { SectionCard } from "@/components/shared/section-card";
import { StatCard } from "@/components/shared/stat-card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  getPerfilEstudanteResultados,
  getStudentApplication,
} from "@/lib/api/afirme-reading/resultados";
import type { StudentApplicationResult } from "@/lib/api/afirme-reading/types";
import { getApiErrorMessage } from "@/lib/api/errors";
import { formatDecimal, formatPct } from "@/lib/relatorios-fluencia/format";
import { RelatorioFluenciaProvider, useRelatorioFluencia } from "@/lib/relatorios-fluencia/store";
import type { PerfilEstudanteRelatorio } from "@/lib/relatorios-fluencia/types";
import { BookOpen, Gauge, Users } from "lucide-react";

function BoletimLeituraContent() {
  const { filtros, relatorio, catalogLoading, reportLoading, catalogError, reportError } = useRelatorioFluencia();
  const [alunoId, setAlunoId] = useState("");
  const [perfil, setPerfil] = useState<PerfilEstudanteRelatorio | null>(null);
  const [aplicacao, setAplicacao] = useState<StudentApplicationResult | null>(null);
  const [loadingAluno, setLoadingAluno] = useState(false);
  const [erroAluno, setErroAluno] = useState<string | null>(null);

  const alunos = useMemo(
    () => [...(relatorio?.estudantes ?? [])].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    [relatorio?.estudantes]
  );
  const estudante = alunos.find((item) => item.id === alunoId) ?? null;

  useEffect(() => {
    setAlunoId("");
    setPerfil(null);
    setAplicacao(null);
  }, [filtros.avaliacaoId, filtros.escolaId, filtros.serieId, filtros.turmaId]);

  useEffect(() => {
    if (!alunoId || !filtros.avaliacaoId) {
      setPerfil(null);
      setAplicacao(null);
      return;
    }
    const ac = new AbortController();
    setLoadingAluno(true);
    setErroAluno(null);
    void Promise.all([
      getPerfilEstudanteResultados(alunoId, {
        ano: filtros.ano,
        edicao: filtros.edicao,
        avaliacaoId: filtros.avaliacaoId,
        signal: ac.signal,
      }),
      getStudentApplication(alunoId, filtros.avaliacaoId, { signal: ac.signal }),
    ])
      .then(([perfilData, aplicacaoData]) => {
        if (ac.signal.aborted) return;
        setPerfil(perfilData);
        setAplicacao(aplicacaoData);
      })
      .catch((error) => {
        if (ac.signal.aborted) return;
        setPerfil(null);
        setAplicacao(null);
        setErroAluno(getApiErrorMessage(error, "Não foi possível carregar o boletim."));
      })
      .finally(() => {
        if (!ac.signal.aborted) setLoadingAluno(false);
      });
    return () => ac.abort();
  }, [alunoId, filtros.ano, filtros.avaliacaoId, filtros.edicao]);

  return (
    <>
      <PageHeader title="Boletim do aluno" icon={BookMarked} />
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

      {perfil && estudante ? (
        <>
          <SectionCard title={perfil.nome}>
            <p className="text-sm text-muted-foreground">
              {[perfil.escolaNome, perfil.serieNome, perfil.turmaNome, perfil.matricula].filter(Boolean).join(" · ")}
            </p>
          </SectionCard>
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard variant="metric" label="Perfil leitor" value={estudante.nivelLabel || "—"} icon={BookOpen} />
            <StatCard variant="metric" label="PPM" value={formatDecimal(estudante.ppm)} icon={Gauge} />
            <StatCard variant="metric" label="Precisão" value={formatPct(estudante.precisao)} icon={Users} />
            <StatCard
              variant="metric"
              label="Compreensão"
              value={formatPct(estudante.compreensaoPct)}
              icon={BookMarked}
            />
          </section>
          {aplicacao?.compreensao?.answers?.length ? (
            <SectionCard title="Compreensão">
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
                    {aplicacao.compreensao.answers.map((item, index) => (
                      <TableRow key={item.readingTextQuestionId || item.questionId || String(index)}>
                        <TableCell>{item.statement || item.question || `Questão ${index + 1}`}</TableCell>
                        <TableCell>{item.selectedOptionText || "—"}</TableCell>
                        <TableCell>
                          {item.isCorrect == null ? "—" : item.isCorrect ? "Acertou" : "Errou"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </SectionCard>
          ) : null}
        </>
      ) : null}
    </>
  );
}

export function BoletimAlunoLeituraPage() {
  return (
    <PageShell>
      <AdminCityPicker />
      <RelatorioFluenciaProvider>
        <BoletimLeituraContent />
      </RelatorioFluenciaProvider>
    </PageShell>
  );
}
