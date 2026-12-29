import type {
  IndicadoresFluencia,
  IndicadoresIca,
  RelatorioFonte,
} from "@/lib/api/afirme-reading/relatorios-types";
import { classifyIcaProficienciaNivel, getProficiencyLevelStyle } from "@/lib/colors/proficiency-levels";
import {
  getPerfilLeitorStyle,
  PERFIL_ALFABETOMETRO_LABEL,
  type PerfilLeitorCode,
} from "@/lib/colors/reading-levels";

/** Rótulos, formatos e colunas compartilhados pela tela e pelo PDF. */

export const VAZIO = "—";
export const NAO_AVALIADO = "não avaliado";

export const FONTE_LABEL: Record<RelatorioFonte, string> = {
  fluencia: "Fluência",
  ica: "ICA",
};

export function isRelatorioFonte(value: unknown): value is RelatorioFonte {
  return value === "fluencia" || value === "ica";
}

export type IndicadoresPorFonte = {
  fluencia: IndicadoresFluencia;
  ica: IndicadoresIca;
};

/** Indicadores acompanhados da fonte, para discriminar os campos. */
export type IndicadoresFonte =
  | { fonte: "fluencia"; indicadores: IndicadoresFluencia }
  | { fonte: "ica"; indicadores: IndicadoresIca };

function isNumero(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function formatInteiro(value: number | null | undefined) {
  return isNumero(value) ? value.toLocaleString("pt-BR") : VAZIO;
}

export function formatDecimal(value: number | null | undefined, casas = 1) {
  if (!isNumero(value)) return VAZIO;
  return value.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

export function formatPercentual(value: number | null | undefined, casas = 1) {
  return isNumero(value) ? `${formatDecimal(value, casas)}%` : VAZIO;
}

export function formatTexto(value: string | null | undefined) {
  return value?.trim() || VAZIO;
}

/** Mesma precisão das telas atuais: 2 casas na Fluência e 1 no ICA. */
export function casasDaFonte(fonte: RelatorioFonte) {
  return fonte === "fluencia" ? 2 : 1;
}

export function semAvaliados(indicadores: { avaliados: number }) {
  return !indicadores.avaliados;
}

/** Mantém a ordem do backend e leva as linhas sem avaliados para o fim. */
export function ordenarSemAvaliadosNoFim<T extends { indicadores: { avaliados: number } }>(linhas: T[]): T[] {
  return [
    ...linhas.filter((linha) => !semAvaliados(linha.indicadores)),
    ...linhas.filter((linha) => semAvaliados(linha.indicadores)),
  ];
}

export function nivelIca(proficiencia: number | null | undefined) {
  return classifyIcaProficienciaNivel(proficiencia);
}

export interface NivelVisual {
  code: string;
  label: string;
  hex: string;
  fgHex: string;
}

export function nivelVisual(fonte: RelatorioFonte, code: string, label?: string): NivelVisual {
  if (fonte === "fluencia") {
    const style = getPerfilLeitorStyle(code);
    return {
      code,
      label: PERFIL_ALFABETOMETRO_LABEL[code as PerfilLeitorCode] ?? label ?? code,
      hex: style.hex,
      fgHex: style.fgHex,
    };
  }
  const style = getProficiencyLevelStyle(code);
  return {
    code,
    label: style?.label ?? label ?? code,
    hex: style?.hex ?? "#94a3b8",
    fgHex: style?.fgHex ?? "#ffffff",
  };
}

export type IndicadorIcone = "participacao" | "ifl" | "leitores" | "ppm" | "nota" | "proficiencia" | "alfabetizados";

export interface IndicadorCard<I> {
  key: string;
  label: string;
  icone: IndicadorIcone;
  valor: (indicadores: I) => string;
  detalhe?: (indicadores: I) => string;
  /** Nível ICA exibido como selo. */
  nivel?: (indicadores: I) => string | null;
}

export interface IndicadorColuna<I> {
  key: string;
  label: string;
  tipo: "numero" | "nivel";
  valor: (indicadores: I) => string;
}

function participacaoDetalhe(i: { avaliados: number; previstos: number }) {
  return `${formatInteiro(i.avaliados)} de ${formatInteiro(i.previstos)} avaliados`;
}

const f2 = (v: number | null) => formatDecimal(v, 2);
const p2 = (v: number | null) => formatPercentual(v, 2);
const f1 = (v: number | null) => formatDecimal(v, 1);
const p1 = (v: number | null) => formatPercentual(v, 1);

export const CARDS_FLUENCIA: IndicadorCard<IndicadoresFluencia>[] = [
  {
    key: "participacao",
    label: "Participação",
    icone: "participacao",
    valor: (i) => p2(i.participacao),
    detalhe: participacaoDetalhe,
  },
  { key: "ifl", label: "IFL", icone: "ifl", valor: (i) => f2(i.ifl), detalhe: () => "Escala 0–10" },
  {
    key: "leitoresFluentesPct",
    label: "% Leitores Fluentes",
    icone: "leitores",
    valor: (i) => p2(i.leitoresFluentesPct),
    detalhe: () => "Perfil LF",
  },
  {
    key: "ppmMedio",
    label: "PPM médio",
    icone: "ppm",
    valor: (i) => f2(i.ppmMedio),
    detalhe: () => "Palavras por minuto",
  },
];

export const CARDS_ICA: IndicadorCard<IndicadoresIca>[] = [
  {
    key: "participacao",
    label: "Participação",
    icone: "participacao",
    valor: (i) => p1(i.participacao),
    detalhe: participacaoDetalhe,
  },
  {
    key: "notaTctMedia",
    label: "Nota média",
    icone: "nota",
    valor: (i) => f1(i.notaTctMedia),
    detalhe: () => "0–10 · pontos / 34",
  },
  {
    key: "proficienciaMedia",
    label: "Proficiência média",
    icone: "proficiencia",
    valor: (i) => f1(i.proficienciaMedia),
    detalhe: () => "Escala 0–1000",
    nivel: (i) => nivelIca(i.proficienciaMedia)?.label ?? null,
  },
  {
    key: "percentualGe743",
    label: "% alfabetizados",
    icone: "alfabetizados",
    valor: (i) => p1(i.percentualGe743),
    detalhe: (i) => `${formatInteiro(i.alfabetizados)} com proficiência ≥ 743`,
  },
];

export const COLUNAS_FLUENCIA: IndicadorColuna<IndicadoresFluencia>[] = [
  { key: "previstos", label: "Previstos", tipo: "numero", valor: (i) => formatInteiro(i.previstos) },
  { key: "avaliados", label: "Avaliados", tipo: "numero", valor: (i) => formatInteiro(i.avaliados) },
  { key: "participacao", label: "Participação", tipo: "numero", valor: (i) => p2(i.participacao) },
  { key: "ifl", label: "IFL", tipo: "numero", valor: (i) => f2(i.ifl) },
  { key: "leitoresFluentesPct", label: "% LF", tipo: "numero", valor: (i) => p2(i.leitoresFluentesPct) },
  { key: "preLeitoresPct", label: "% pré-leitores", tipo: "numero", valor: (i) => p2(i.preLeitoresPct) },
  { key: "ppmMedio", label: "PPM", tipo: "numero", valor: (i) => f2(i.ppmMedio) },
  { key: "precisaoMedia", label: "Precisão", tipo: "numero", valor: (i) => p2(i.precisaoMedia) },
];

export const COLUNAS_ICA: IndicadorColuna<IndicadoresIca>[] = [
  { key: "previstos", label: "Previstos", tipo: "numero", valor: (i) => formatInteiro(i.previstos) },
  { key: "avaliados", label: "Avaliados", tipo: "numero", valor: (i) => formatInteiro(i.avaliados) },
  { key: "participacao", label: "Participação", tipo: "numero", valor: (i) => p1(i.participacao) },
  { key: "notaTctMedia", label: "Nota", tipo: "numero", valor: (i) => f1(i.notaTctMedia) },
  { key: "proficienciaMedia", label: "Proficiência", tipo: "numero", valor: (i) => f1(i.proficienciaMedia) },
  {
    key: "nivel",
    label: "Nível",
    tipo: "nivel",
    valor: (i) => nivelIca(i.proficienciaMedia)?.label ?? VAZIO,
  },
  {
    key: "alfabetizados",
    label: "Alfabetizados",
    tipo: "numero",
    valor: (i) =>
      isNumero(i.alfabetizados) ? `${formatInteiro(i.alfabetizados)} (${p1(i.percentualGe743)})` : VAZIO,
  },
];

export const DISTRIBUICAO_LABEL: Record<RelatorioFonte, string> = {
  fluencia: "Distribuição PL1–LF",
  ica: "Distribuição por nível",
};

export function formatFaixa(
  fonte: RelatorioFonte,
  faixa: { estudantes: number | null; percentual: number | null }
) {
  if (!isNumero(faixa.estudantes) && !isNumero(faixa.percentual)) return VAZIO;
  return `${formatInteiro(faixa.estudantes)} (${formatPercentual(faixa.percentual, casasDaFonte(fonte))})`;
}
