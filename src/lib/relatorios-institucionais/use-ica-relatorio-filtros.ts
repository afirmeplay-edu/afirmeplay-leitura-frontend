"use client";

import { useCallback, useEffect, useState } from "react";
import { getRelatoriosFiltros } from "@/lib/api/afirme-reading/relatorios";
import type { RelatoriosFiltrosCatalogo } from "@/lib/api/afirme-reading/relatorios-types";
import { getApiErrorMessage } from "@/lib/api/errors";

export interface IcaRelatorioFiltros {
  avaliacaoId: string;
  escolaId: string;
  serieId: string;
  turmaId: string;
  alunoId: string;
}

const VAZIO: IcaRelatorioFiltros = {
  avaliacaoId: "",
  escolaId: "",
  serieId: "",
  turmaId: "",
  alunoId: "",
};

export function useIcaRelatorioFiltros() {
  const [filtros, setFiltros] = useState<IcaRelatorioFiltros>(VAZIO);
  const [catalogo, setCatalogo] = useState<RelatoriosFiltrosCatalogo | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const recarregar = useCallback(
    (signal?: AbortSignal) => {
      setCarregando(true);
      setErro(null);
      void getRelatoriosFiltros(
        {
          fonte: "ica",
          avaliacaoId: filtros.avaliacaoId || undefined,
          escolaId: filtros.escolaId || undefined,
          serieId: filtros.serieId || undefined,
          turmaId: filtros.turmaId || undefined,
        },
        { signal }
      )
        .then((data) => {
          if (signal?.aborted) return;
          setCatalogo(data);
          setFiltros((current) => ({
            ...current,
            avaliacaoId: current.avaliacaoId || data.avaliacoes[0]?.id || "",
          }));
        })
        .catch((error) => {
          if (signal?.aborted) return;
          setCatalogo(null);
          setErro(getApiErrorMessage(error, "Não foi possível carregar os filtros."));
        })
        .finally(() => {
          if (!signal?.aborted) setCarregando(false);
        });
    },
    [filtros.avaliacaoId, filtros.escolaId, filtros.serieId, filtros.turmaId]
  );

  useEffect(() => {
    const ac = new AbortController();
    recarregar(ac.signal);
    return () => ac.abort();
  }, [recarregar]);

  function setCampo(campo: keyof IcaRelatorioFiltros, value: string) {
    setFiltros((current) => {
      const next = { ...current, [campo]: value };
      if (campo === "avaliacaoId") {
        next.escolaId = "";
        next.serieId = "";
        next.turmaId = "";
        next.alunoId = "";
      }
      if (campo === "escolaId" || campo === "serieId") {
        next.turmaId = "";
        next.alunoId = "";
      }
      if (campo === "turmaId") next.alunoId = "";
      return next;
    });
  }

  function limpar() {
    setFiltros({ ...VAZIO, avaliacaoId: catalogo?.avaliacoes[0]?.id || "" });
  }

  return { filtros, catalogo, carregando, erro, setCampo, limpar, recarregar };
}
