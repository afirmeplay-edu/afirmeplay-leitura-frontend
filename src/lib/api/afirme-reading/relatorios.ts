import { afirmeReadingApi } from "@/lib/api/afirme-reading/client";
import type {
  RelatorioEscolar,
  RelatorioEscolarQuery,
  RelatorioRanking,
  RelatorioRankingQuery,
  RelatoriosFiltrosCatalogo,
  RelatoriosFiltrosQuery,
  RelatorioTurma,
  RelatorioTurmaQuery,
} from "@/lib/api/afirme-reading/relatorios-types";

type RequestConfig = { signal?: AbortSignal };

function compactQuery(query: object): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(query)) {
    if (typeof value === "number" && Number.isFinite(value)) params[key] = value;
    else if (typeof value === "string" && value.trim()) params[key] = value.trim();
  }
  return params;
}

async function get<T>(path: string, query: object, config?: RequestConfig) {
  const { data } = await afirmeReadingApi.get<T>(`/relatorios${path}`, {
    params: compactQuery(query),
    signal: config?.signal,
  });
  return data;
}

/** GET /afirme-reading/relatorios/filtros */
export function getRelatoriosFiltros(query: RelatoriosFiltrosQuery, config?: RequestConfig) {
  return get<RelatoriosFiltrosCatalogo>("/filtros", query, config);
}

/** GET /afirme-reading/relatorios/turma/:avaliacaoId */
export function getRelatorioTurma(avaliacaoId: string, query: RelatorioTurmaQuery, config?: RequestConfig) {
  return get<RelatorioTurma>(`/turma/${encodeURIComponent(avaliacaoId)}`, query, config);
}

/** GET /afirme-reading/relatorios/escolar */
export function getRelatorioEscolar(query: RelatorioEscolarQuery, config?: RequestConfig) {
  return get<RelatorioEscolar>("/escolar", query, config);
}

/** GET /afirme-reading/relatorios/ranking */
export function getRelatorioRanking(query: RelatorioRankingQuery, config?: RequestConfig) {
  return get<RelatorioRanking>("/ranking", query, config);
}
