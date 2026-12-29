import type { ReactNode } from "react";
import { DistribuicaoNiveis } from "@/components/relatorios-institucionais/distribuicao-niveis";
import { ProficiencyLevelBadge } from "@/components/shared/proficiency-level-badge";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { RelatorioDistribuicaoItem, RelatorioFonte } from "@/lib/api/afirme-reading/relatorios-types";
import {
  COLUNAS_FLUENCIA,
  COLUNAS_ICA,
  DISTRIBUICAO_LABEL,
  NAO_AVALIADO,
  ordenarSemAvaliadosNoFim,
  semAvaliados,
  type IndicadorColuna,
  type IndicadoresPorFonte,
} from "@/lib/relatorios-institucionais/indicadores";
import { cn } from "@/lib/utils";

export interface RelatorioColunaIdentificacao<T> {
  key: string;
  label: string;
  render: (linha: T) => ReactNode;
}

type Linha<F extends RelatorioFonte> = { indicadores: IndicadoresPorFonte[F] };

interface RelatorioTabelaProps<F extends RelatorioFonte, T extends Linha<F>> {
  fonte: F;
  linhas: T[];
  chave: (linha: T) => string;
  identificacao: RelatorioColunaIdentificacao<T>[];
  total?: { label: string; indicadores: IndicadoresPorFonte[F] };
  acao?: RelatorioColunaIdentificacao<T>;
}

const HEAD = "h-11 whitespace-nowrap px-3 text-xs font-semibold uppercase tracking-wide text-white";
const CELL = "px-3 py-2.5";

export function RelatorioTabela<F extends RelatorioFonte, T extends Linha<F>>({
  fonte,
  linhas,
  chave,
  identificacao,
  total,
  acao,
}: RelatorioTabelaProps<F, T>) {
  const colunas = (fonte === "fluencia" ? COLUNAS_FLUENCIA : COLUNAS_ICA) as unknown as IndicadorColuna<
    IndicadoresPorFonte[F]
  >[];
  const ordenadas = ordenarSemAvaliadosNoFim(linhas);

  const celulas = (indicadores: IndicadoresPorFonte[F]) => (
    <>
      {colunas.map((c) => (
        <TableCell
          key={c.key}
          className={cn(CELL, "whitespace-nowrap tabular-nums", c.tipo === "numero" ? "text-right" : "text-center")}
        >
          {c.tipo === "nivel" ? <ProficiencyLevelBadge level={c.valor(indicadores)} /> : c.valor(indicadores)}
        </TableCell>
      ))}
      <TableCell className={CELL}>
        <DistribuicaoNiveis
          fonte={fonte}
          distribuicao={indicadores.distribuicao as RelatorioDistribuicaoItem[]}
          compacta
        />
      </TableCell>
    </>
  );

  return (
    <Table containerClassName="overflow-x-auto rounded-md border" className="min-w-max">
      <TableHeader>
        <TableRow className="bg-[var(--system-text)] hover:bg-[var(--system-text)]">
          {identificacao.map((c) => (
            <TableHead key={c.key} className={HEAD}>
              {c.label}
            </TableHead>
          ))}
          {colunas.map((c) => (
            <TableHead key={c.key} className={cn(HEAD, c.tipo === "numero" ? "text-right" : "text-center")}>
              {c.label}
            </TableHead>
          ))}
          <TableHead className={HEAD}>{DISTRIBUICAO_LABEL[fonte]}</TableHead>
          {acao ? <TableHead className={HEAD}>{acao.label}</TableHead> : null}
        </TableRow>
      </TableHeader>
      <TableBody>
        {ordenadas.map((linha) => {
          const vazio = semAvaliados(linha.indicadores);
          return (
            <TableRow key={chave(linha)} className={cn(vazio && "bg-muted/30 text-muted-foreground")}>
              {identificacao.map((c, i) => (
                <TableCell key={c.key} className={cn(CELL, "whitespace-nowrap")}>
                  {c.render(linha)}
                  {vazio && i === identificacao.length - 1 ? (
                    <Badge variant="outline" className="ml-2 font-normal text-muted-foreground">
                      {NAO_AVALIADO}
                    </Badge>
                  ) : null}
                </TableCell>
              ))}
              {celulas(linha.indicadores)}
              {acao ? <TableCell className={CELL}>{acao.render(linha)}</TableCell> : null}
            </TableRow>
          );
        })}
        {total ? (
          <TableRow className="bg-muted font-semibold hover:bg-muted">
            <TableCell colSpan={identificacao.length} className={cn(CELL, "whitespace-nowrap")}>
              {total.label}
              {semAvaliados(total.indicadores) ? (
                <Badge variant="outline" className="ml-2 font-normal text-muted-foreground">
                  {NAO_AVALIADO}
                </Badge>
              ) : null}
            </TableCell>
            {celulas(total.indicadores)}
            {acao ? <TableCell className={CELL} /> : null}
          </TableRow>
        ) : null}
      </TableBody>
    </Table>
  );
}
