"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { useActiveSystem } from "@/hooks/use-active-system";
import { getRelatoriosFiltros } from "@/lib/api/afirme-reading/relatorios";
import type { RelatorioFonte, RelatoriosFiltrosCatalogo } from "@/lib/api/afirme-reading/relatorios-types";
import { normalizeApiError } from "@/lib/api/errors";
import { isRelatorioFonte } from "@/lib/relatorios-institucionais/indicadores";

export interface RelatorioFiltros {
  fonte: RelatorioFonte;
  avaliacaoId: string;
  escolaId: string;
  serieId: string;
  turmaId: string;
}

export type RelatorioFiltroCampo = Exclude<keyof RelatorioFiltros, "fonte">;

const CASCATA: RelatorioFiltroCampo[] = ["avaliacaoId", "escolaId", "serieId", "turmaId"];

function toQuery(filtros: RelatorioFiltros) {
  const params = new URLSearchParams({ fonte: filtros.fonte });
  for (const campo of CASCATA) {
    if (filtros[campo]) params.set(campo, filtros[campo]);
  }
  return params.toString();
}

function chave(filtros: RelatorioFiltros) {
  return toQuery(filtros);
}

interface CatalogoState {
  chave: string;
  catalogo: RelatoriosFiltrosCatalogo | null;
  erro: string | null;
  /** A avaliação da URL não está no catálogo; o relatório devolve o motivo. */
  avaliacaoForaDoCatalogo: boolean;
}

export function useRelatorioFiltros() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const system = useActiveSystem();

  const fonteParam = searchParams.get("fonte");
  const fonte: RelatorioFonte = isRelatorioFonte(fonteParam) ? fonteParam : system === "ica" ? "ica" : "fluencia";
  const avaliacaoId = searchParams.get("avaliacaoId") ?? "";
  const escolaParam = searchParams.get("escolaId") ?? "";
  const serieId = searchParams.get("serieId") ?? "";
  const turmaId = searchParams.get("turmaId") ?? "";

  const [state, setState] = useState<CatalogoState>({
    chave: "",
    catalogo: null,
    erro: null,
    avaliacaoForaDoCatalogo: false,
  });
  const [reload, setReload] = useState(0);
  const [escolaTravada, setEscolaTravada] = useState<string | null>(null);

  const filtros = useMemo<RelatorioFiltros>(
    () => ({ fonte, avaliacaoId, escolaId: escolaTravada ?? escolaParam, serieId, turmaId }),
    [fonte, avaliacaoId, escolaTravada, escolaParam, serieId, turmaId]
  );
  const atual = chave(filtros);

  const navegar = useCallback(
    (proximos: RelatorioFiltros) => {
      router.replace(`${pathname}?${toQuery(proximos)}`, { scroll: false });
    },
    [pathname, router]
  );

  useEffect(() => {
    const controller = new AbortController();
    const query = {
      fonte: filtros.fonte,
      avaliacaoId: filtros.avaliacaoId,
      escolaId: filtros.escolaId,
      serieId: filtros.serieId,
      turmaId: filtros.turmaId,
    };

    async function carregar() {
      try {
        let catalogo: RelatoriosFiltrosCatalogo;
        let foraDoCatalogo = false;
        try {
          catalogo = await getRelatoriosFiltros(query, { signal: controller.signal });
        } catch (error) {
          if (controller.signal.aborted) return;
          if (!query.avaliacaoId || normalizeApiError(error, "").status !== 404) throw error;
          foraDoCatalogo = true;
          catalogo = await getRelatoriosFiltros(
            { fonte: query.fonte, escolaId: query.escolaId },
            { signal: controller.signal }
          );
        }
        if (controller.signal.aborted) return;
        const { escopo } = catalogo;
        setEscolaTravada(escopo.nivel === "escola" && escopo.escolaId ? escopo.escolaId : null);
        setState({ chave: atual, catalogo, erro: null, avaliacaoForaDoCatalogo: foraDoCatalogo });
      } catch (error) {
        if (controller.signal.aborted) return;
        const { message } = normalizeApiError(error, "Não foi possível carregar os filtros do relatório.");
        toast.error(message);
        setState((prev) => ({
          chave: atual,
          catalogo: prev.catalogo?.fonte === query.fonte ? prev.catalogo : null,
          erro: message,
          avaliacaoForaDoCatalogo: false,
        }));
      }
    }

    void carregar();
    return () => controller.abort();
  }, [atual, filtros, reload]);

  useEffect(() => {
    if (escolaTravada && escolaParam !== escolaTravada) navegar(filtros);
  }, [escolaTravada, escolaParam, filtros, navegar]);

  const catalogo = state.catalogo?.fonte === fonte ? state.catalogo : null;
  const carregando = state.chave !== atual;
  const erro = carregando ? null : state.erro;

  const setFonte = useCallback(
    (proxima: RelatorioFonte) => {
      if (proxima === fonte) return;
      navegar({ fonte: proxima, avaliacaoId: "", escolaId: escolaTravada ?? "", serieId: "", turmaId: "" });
    },
    [escolaTravada, fonte, navegar]
  );

  const setFiltro = useCallback(
    (campo: RelatorioFiltroCampo, valor: string) => {
      if (campo === "escolaId" && escolaTravada) return;
      const proximos = { ...filtros, [campo]: valor };
      for (const dependente of CASCATA.slice(CASCATA.indexOf(campo) + 1)) {
        proximos[dependente] = dependente === "escolaId" && escolaTravada ? escolaTravada : "";
      }
      navegar(proximos);
    },
    [escolaTravada, filtros, navegar]
  );

  const limpar = useCallback(() => {
    navegar({ fonte, avaliacaoId: "", escolaId: escolaTravada ?? "", serieId: "", turmaId: "" });
  }, [escolaTravada, fonte, navegar]);

  const recarregar = useCallback(() => {
    setState((prev) => ({ ...prev, chave: "" }));
    setReload((n) => n + 1);
  }, []);

  return {
    filtros,
    catalogo,
    carregando,
    erro,
    avaliacaoForaDoCatalogo: !carregando && state.avaliacaoForaDoCatalogo,
    escolaTravada: Boolean(escolaTravada),
    setFonte,
    setFiltro,
    limpar,
    recarregar,
  };
}

export type RelatorioFiltrosState = ReturnType<typeof useRelatorioFiltros>;
