"use client";

import { useState } from "react";
import { Building2, Users2 } from "lucide-react";
import { DistribuicaoNiveis } from "@/components/relatorios-institucionais/distribuicao-niveis";
import { HABILIDADES_RESUMO, HabilidadesIca } from "@/components/relatorios-institucionais/habilidades-ica";
import { IndicadoresCards } from "@/components/relatorios-institucionais/indicadores-cards";
import {
  RelatorioEstado,
  RelatorioInstitucionalShell,
} from "@/components/relatorios-institucionais/relatorio-institucional-shell";
import {
  RelatorioTabela,
  type RelatorioColunaIdentificacao,
} from "@/components/relatorios-institucionais/relatorio-tabela";
import { Button } from "@/components/ui/button";
import { getRelatorioTurma } from "@/lib/api/afirme-reading/relatorios";
import type {
  RelatorioIdentificacaoTurma,
  RelatoriosFiltrosCatalogo,
  RelatorioTurma,
} from "@/lib/api/afirme-reading/relatorios-types";
import {
  DISTRIBUICAO_LABEL,
  formatTexto,
  ordenarSemAvaliadosNoFim,
  semAvaliados,
} from "@/lib/relatorios-institucionais/indicadores";
import { carregarEmLote, useRelatorio } from "@/lib/relatorios-institucionais/use-relatorio";
import type { RelatorioFiltros, RelatorioFiltrosState } from "@/lib/relatorios-institucionais/use-relatorio-filtros";

interface EscolaRelatorio {
  id: string;
  nome: string;
  relatorio: RelatorioTurma;
}

const IDENTIFICACAO: RelatorioColunaIdentificacao<RelatorioIdentificacaoTurma>[] = [
  { key: "serie", label: "Série", render: (t) => formatTexto(t.serieNome) },
  { key: "turma", label: "Turma", render: (t) => formatTexto(t.turmaNome) },
  { key: "turno", label: "Turno", render: (t) => formatTexto(t.turno) },
];

/** Escolas com ao menos uma turma no recorte atual. */
function escolasDoRecorte(catalogo: RelatoriosFiltrosCatalogo, filtros: RelatorioFiltros) {
  if (filtros.escolaId) return catalogo.escolas.filter((e) => e.id === filtros.escolaId);
  const comTurma = new Set(
    catalogo.turmas.filter((t) => !filtros.turmaId || t.id === filtros.turmaId).map((t) => t.escolaId)
  );
  return catalogo.escolas.filter((e) => comTurma.has(e.id));
}

export function RelatorioTurmaPage() {
  return (
    <RelatorioInstitucionalShell
      title="Relatório por turma"
      description="Indicadores por turma, agrupados por escola, em Fluência ou ICA."
      icon={Users2}
    >
      {(filtros) => <RelatorioTurmaConteudo state={filtros} />}
    </RelatorioInstitucionalShell>
  );
}

function RelatorioTurmaConteudo({ state }: { state: RelatorioFiltrosState }) {
  const { filtros, catalogo, carregando, avaliacaoForaDoCatalogo } = state;
  const { fonte, avaliacaoId, escolaId, serieId, turmaId } = filtros;
  const chave = !carregando && catalogo ? [fonte, avaliacaoId, escolaId, serieId, turmaId].join("|") : null;

  const relatorio = useRelatorio<EscolaRelatorio[]>(chave, async (ctx) => {
    const config = { signal: ctx.signal };
    const recorte = { fonte, serieId, turmaId };

    if (escolaId || avaliacaoForaDoCatalogo || !catalogo) {
      const dados = await getRelatorioTurma(avaliacaoId, { ...recorte, escolaId }, config);
      const nome =
        catalogo?.escolas.find((e) => e.id === escolaId)?.nome ?? dados.turmas[0]?.escolaNome ?? "Escola";
      return [{ id: escolaId || "recorte", nome, relatorio: dados }];
    }

    const escolas = escolasDoRecorte(catalogo, filtros);
    const resultados = await carregarEmLote(
      escolas,
      async (escola) => ({
        id: escola.id,
        nome: escola.nome,
        relatorio: await getRelatorioTurma(avaliacaoId, { ...recorte, escolaId: escola.id }, config),
      }),
      ctx
    );
    const comTurmas = resultados.filter((e) => e.relatorio.turmas.length > 0);
    return [
      ...comTurmas.filter((e) => !semAvaliados(e.relatorio.total.indicadores)),
      ...comTurmas.filter((e) => semAvaliados(e.relatorio.total.indicadores)),
    ];
  });

  return (
    <RelatorioEstado
      state={relatorio}
      vazio={(escolas) => !escolas.some((e) => e.relatorio.turmas.length > 0)}
      mensagemVazio="Nenhuma turma encontrada para os filtros selecionados."
    >
      {(escolas) => (
        <div className="space-y-10">
          <div className="space-y-1 border-b pb-4">
            <h2 className="break-words text-xl font-semibold tracking-tight text-foreground">
              {escolas[0].relatorio.avaliacao.titulo}
            </h2>
            <p className="text-sm text-muted-foreground">
              {escolas[0].relatorio.municipio.nome} · {escolas.length} {escolas.length === 1 ? "escola" : "escolas"}
            </p>
          </div>
          {escolas.map((escola) => (
            <EscolaBloco key={`${chave}-${escola.id}`} escola={escola} />
          ))}
        </div>
      )}
    </RelatorioEstado>
  );
}

function EscolaBloco({ escola }: { escola: EscolaRelatorio }) {
  const { relatorio } = escola;
  const [habilidade, setHabilidade] = useState(HABILIDADES_RESUMO);
  const habilidadesId = `habilidades-${escola.id}`;
  const qtd = relatorio.turmas.length;

  function verHabilidades(turmaId: string) {
    setHabilidade(turmaId);
    document.getElementById(habilidadesId)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <section className="space-y-4">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--system-text)] text-white">
          <Building2 className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h3 className="break-words text-base font-bold uppercase tracking-tight text-foreground sm:text-lg">
            {escola.nome}
          </h3>
          <p className="text-sm text-muted-foreground">
            {qtd} {qtd === 1 ? "turma" : "turmas"} · {relatorio.municipio.nome}
          </p>
        </div>
      </div>

      {relatorio.fonte === "fluencia" ? (
        <>
          <IndicadoresCards fonte="fluencia" indicadores={relatorio.total.indicadores} />
          <ResumoDistribuicao relatorio={relatorio} />
          <RelatorioTabela
            fonte="fluencia"
            linhas={relatorio.turmas}
            chave={(t) => t.turmaId}
            identificacao={IDENTIFICACAO}
            total={{ label: "Total da escola", indicadores: relatorio.total.indicadores }}
          />
        </>
      ) : (
        <>
          <IndicadoresCards fonte="ica" indicadores={relatorio.total.indicadores} />
          <ResumoDistribuicao relatorio={relatorio} />
          <RelatorioTabela
            fonte="ica"
            linhas={relatorio.turmas}
            chave={(t) => t.turmaId}
            identificacao={IDENTIFICACAO}
            total={{ label: "Total da escola", indicadores: relatorio.total.indicadores }}
            acao={{
              key: "habilidades",
              label: "Habilidades",
              render: (t) => (
                <Button type="button" variant="outline" size="sm" onClick={() => verHabilidades(t.turmaId)}>
                  Ver
                </Button>
              ),
            }}
          />
          <HabilidadesIca
            id={habilidadesId}
            resumo={relatorio.total.habilidades}
            opcoes={ordenarSemAvaliadosNoFim(relatorio.turmas).map((t) => ({
              id: t.turmaId,
              label: formatTexto(t.turmaNome),
              habilidades: t.habilidades,
            }))}
            selecionada={habilidade}
            onSelecionar={setHabilidade}
          />
        </>
      )}
    </section>
  );
}

function ResumoDistribuicao({ relatorio }: { relatorio: RelatorioTurma }) {
  if (semAvaliados(relatorio.total.indicadores)) return null;
  return (
    <div className="surface-panel space-y-3 p-4">
      <p className="text-sm font-medium text-foreground">{DISTRIBUICAO_LABEL[relatorio.fonte]} da escola</p>
      <DistribuicaoNiveis fonte={relatorio.fonte} distribuicao={relatorio.total.indicadores.distribuicao} />
    </div>
  );
}
