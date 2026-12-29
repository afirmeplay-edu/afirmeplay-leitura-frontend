"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { normalizeApiError } from "@/lib/api/errors";

export interface RelatorioProgresso {
  concluidas: number;
  total: number;
}

export interface RelatorioLoadContext {
  signal: AbortSignal;
  progresso: (concluidas: number, total: number) => void;
}

interface State<T> {
  chave: string | null;
  dados: T | null;
  erro: string | null;
  progresso: RelatorioProgresso | null;
}

/**
 * Carrega um relatório sempre que `chave` muda e cancela a carga anterior.
 * `chave` nula mantém o estado vazio.
 */
export function useRelatorio<T>(
  chave: string | null,
  carregar: (ctx: RelatorioLoadContext) => Promise<T>,
  fallbackErro = "Não foi possível carregar o relatório."
) {
  const carregarRef = useRef(carregar);
  useEffect(() => {
    carregarRef.current = carregar;
  });

  const [state, setState] = useState<State<T>>({ chave: null, dados: null, erro: null, progresso: null });
  const [reload, setReload] = useState(0);
  const alvo = chave ? `${reload}:${chave}` : null;

  useEffect(() => {
    if (!alvo) return;
    const controller = new AbortController();
    const progresso = (concluidas: number, total: number) => {
      if (controller.signal.aborted) return;
      setState({ chave: null, dados: null, erro: null, progresso: { concluidas, total } });
    };

    carregarRef
      .current({ signal: controller.signal, progresso })
      .then((dados) => {
        if (controller.signal.aborted) return;
        setState({ chave: alvo, dados, erro: null, progresso: null });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const { message } = normalizeApiError(error, fallbackErro);
        controller.abort();
        toast.error(message);
        setState({ chave: alvo, dados: null, erro: message, progresso: null });
      });

    return () => {
      controller.abort();
      setState((prev) => (prev.progresso ? { ...prev, progresso: null } : prev));
    };
  }, [alvo, fallbackErro]);

  const recarregar = useCallback(() => setReload((n) => n + 1), []);
  const pronto = alvo !== null && state.chave === alvo;

  return {
    dados: pronto ? state.dados : null,
    erro: pronto ? state.erro : null,
    carregando: alvo !== null && !pronto,
    progresso: alvo !== null && !pronto ? state.progresso : null,
    recarregar,
  };
}

export type RelatorioState<T> = ReturnType<typeof useRelatorio<T>>;

/** Executa tarefas com concorrência limitada, preservando a ordem. */
export async function carregarEmLote<E, S>(
  entradas: E[],
  tarefa: (entrada: E) => Promise<S>,
  ctx: RelatorioLoadContext,
  concorrencia = 4
): Promise<S[]> {
  const saidas = new Array<S>(entradas.length);
  let proxima = 0;
  let concluidas = 0;
  ctx.progresso(0, entradas.length);

  async function worker() {
    while (proxima < entradas.length && !ctx.signal.aborted) {
      const indice = proxima++;
      saidas[indice] = await tarefa(entradas[indice]);
      concluidas += 1;
      ctx.progresso(concluidas, entradas.length);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concorrencia, entradas.length) }, worker));
  return saidas;
}
