"use client";

import { useEffect, useMemo, useState } from "react";
import { ListChecks } from "lucide-react";
import { IcaCityScope } from "@/components/ica/ica-city-scope";
import { PageHeader } from "@/components/layout/page-header";
import { IcaRelatorioFiltrosBar } from "@/components/relatorios/ica/ica-relatorio-filtros";
import { PageShell } from "@/components/shared/page-shell";
import { SectionCard } from "@/components/shared/section-card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getRelatorioEscolar } from "@/lib/api/afirme-reading/relatorios";
import type { RelatorioAlunoIca, RelatorioEscolarIca } from "@/lib/api/afirme-reading/relatorios-types";
import { getApiErrorMessage } from "@/lib/api/errors";
import { useIcaRelatorioFiltros } from "@/lib/relatorios-institucionais/use-ica-relatorio-filtros";

function formatPoints(pontos: number | null, max: number | null) {
  if (pontos == null && max == null) return "—";
  if (max == null) return String(pontos);
  if (pontos == null) return `— / ${max}`;
  return `${pontos} / ${max}`;
}

function MapaQuestoesContent() {
  const filtros = useIcaRelatorioFiltros();
  const [relatorio, setRelatorio] = useState<RelatorioEscolarIca | null>(null);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!filtros.filtros.avaliacaoId || !filtros.filtros.turmaId) {
      setRelatorio(null);
      return;
    }
    const ac = new AbortController();
    setLoading(true);
    setErro(null);
    void getRelatorioEscolar(
      {
        fonte: "ica",
        avaliacaoId: filtros.filtros.avaliacaoId,
        escolaId: filtros.filtros.escolaId || undefined,
        serieId: filtros.filtros.serieId || undefined,
        turmaId: filtros.filtros.turmaId,
        perPage: 100,
      },
      { signal: ac.signal }
    )
      .then((data) => {
        if (!ac.signal.aborted && data.fonte === "ica") setRelatorio(data);
      })
      .catch((error) => {
        if (ac.signal.aborted) return;
        setRelatorio(null);
        setErro(getApiErrorMessage(error, "Não foi possível carregar o mapa de questões."));
      })
      .finally(() => {
        if (!ac.signal.aborted) setLoading(false);
      });
    return () => ac.abort();
  }, [filtros.filtros.avaliacaoId, filtros.filtros.escolaId, filtros.filtros.serieId, filtros.filtros.turmaId]);

  const alunos = useMemo<RelatorioAlunoIca[]>(
    () => (relatorio && relatorio.nivelGranularidade === "aluno" ? relatorio.alunos : []),
    [relatorio]
  );
  const colunas = useMemo(() => {
    const first = alunos.find((aluno) => aluno.questoes.length)?.questoes ?? [];
    return first.map((questao) => ({
      numero: questao.numero,
      codigo: questao.codigo,
      habilidade: questao.habilidadeCodigo,
    }));
  }, [alunos]);

  return (
    <PageShell>
      <PageHeader title="Mapa de questões" icon={ListChecks} />
      <SectionCard title="Filtros">
        <IcaRelatorioFiltrosBar
          filtros={filtros.filtros}
          catalogo={filtros.catalogo}
          carregando={filtros.carregando}
          turmaObrigatoria
          onChange={filtros.setCampo}
          onLimpar={filtros.limpar}
        />
      </SectionCard>

      {!filtros.filtros.turmaId ? (
        <p className="text-sm text-muted-foreground">Selecione a turma para ver os itens de cada aluno.</p>
      ) : null}

      {filtros.erro || erro ? (
        <Alert variant="destructive">
          <AlertTitle>Relatório indisponível</AlertTitle>
          <AlertDescription>{filtros.erro || erro}</AlertDescription>
        </Alert>
      ) : null}

      {loading ? <Skeleton className="h-48" /> : null}

      {!loading && alunos.length ? (
        <SectionCard title="Itens por aluno">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Aluno</TableHead>
                  {colunas.map((coluna) => (
                    <TableHead key={String(coluna.numero ?? coluna.codigo)}>
                      {coluna.codigo || `Q${coluna.numero ?? ""}`}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {alunos.map((aluno) => (
                  <TableRow key={aluno.alunoId}>
                    <TableCell className="font-medium">{aluno.nome || "Aluno"}</TableCell>
                    {colunas.map((coluna) => {
                      const item = aluno.questoes.find(
                        (questao) => questao.numero === coluna.numero || questao.codigo === coluna.codigo
                      );
                      return (
                        <TableCell key={`${aluno.alunoId}-${coluna.numero}-${coluna.codigo}`}>
                          {formatPoints(item?.pontos ?? null, item?.pontosMaximos ?? null)}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </SectionCard>
      ) : null}
    </PageShell>
  );
}

export function MapaQuestoesIcaPage() {
  return (
    <IcaCityScope emptyMessage="Selecione o município para carregar o mapa de questões.">
      <MapaQuestoesContent />
    </IcaCityScope>
  );
}
