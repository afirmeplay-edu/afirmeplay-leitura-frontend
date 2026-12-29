"use client";

import { Eraser, Loader2, Lock } from "lucide-react";
import { AvaliacaoPicker, type AvaliacaoPickerOption } from "@/components/shared/avaliacao-picker";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { RelatoriosFiltrosCatalogo } from "@/lib/api/afirme-reading/relatorios-types";
import type { RelatorioFiltrosState } from "@/lib/relatorios-institucionais/use-relatorio-filtros";

const TODOS = "__todos__";

function opcoesAvaliacao(catalogo: RelatoriosFiltrosCatalogo | null): AvaliacaoPickerOption[] {
  if (!catalogo) return [];
  if (catalogo.fonte === "fluencia") {
    return catalogo.avaliacoes.map((a) => ({
      id: a.id,
      titulo: a.titulo,
      status: a.status,
      serieIds: a.serieIds,
      tags: [a.edicaoLabel, a.ano ? String(a.ano) : null].filter((t): t is string => Boolean(t)),
    }));
  }
  return catalogo.avaliacoes.map((a) => ({
    id: a.id,
    titulo: a.titulo,
    status: a.status,
    serieIds: a.serieIds,
    tags: a.subjectName ? [a.subjectName] : [],
  }));
}

function FiltroSelect({
  id,
  label,
  todos,
  value,
  options,
  disabled,
  travado,
  onChange,
}: {
  id: string;
  label: string;
  todos: string;
  value: string;
  options: Array<{ id: string; nome: string }>;
  disabled?: boolean;
  travado?: boolean;
  onChange: (value: string) => void;
}) {
  const selecionado = options.find((o) => o.id === value);
  const lista = value && !selecionado ? [{ id: value, nome: travado ? "Minha escola" : "Seleção indisponível" }, ...options] : options;

  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id} className="flex items-center gap-1 text-xs text-muted-foreground">
        {label}
        {travado ? <Lock className="h-3 w-3" aria-label="Travado pelo seu perfil" /> : null}
      </Label>
      <Select
        value={value || TODOS}
        onValueChange={(v) => onChange(v === TODOS ? "" : v)}
        disabled={disabled || travado}
      >
        <SelectTrigger id={id} className="h-10">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {travado ? null : <SelectItem value={TODOS}>{todos}</SelectItem>}
          {lista.map((o) => (
            <SelectItem key={o.id} value={o.id}>
              {o.nome}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function RelatorioInstitucionalFiltros({ state }: { state: RelatorioFiltrosState }) {
  const { filtros, catalogo, carregando, escolaTravada, avaliacaoForaDoCatalogo, setFiltro, limpar } = state;
  const avaliacoes = opcoesAvaliacao(catalogo);
  const semRecorte = !filtros.avaliacaoId || !catalogo || avaliacaoForaDoCatalogo || carregando;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AvaliacaoPicker
          value={filtros.avaliacaoId}
          options={avaliacoes}
          onChange={(id) => setFiltro("avaliacaoId", id)}
          disabled={!catalogo}
          placeholder={carregando && !catalogo ? "Carregando avaliações..." : "Selecione a avaliação"}
          emptyMessage="Nenhuma avaliação disponível neste município."
          municipioLabel={catalogo?.municipio.nome}
        />
        <FiltroSelect
          id="relatorio-escola"
          label="Escola"
          todos="Todas as escolas"
          value={filtros.escolaId}
          options={catalogo?.escolas ?? []}
          disabled={semRecorte}
          travado={escolaTravada}
          onChange={(v) => setFiltro("escolaId", v)}
        />
        <FiltroSelect
          id="relatorio-serie"
          label="Série"
          todos="Todas as séries"
          value={filtros.serieId}
          options={catalogo?.series ?? []}
          disabled={semRecorte}
          onChange={(v) => setFiltro("serieId", v)}
        />
        <FiltroSelect
          id="relatorio-turma"
          label="Turma"
          todos="Todas as turmas"
          value={filtros.turmaId}
          options={catalogo?.turmas ?? []}
          disabled={semRecorte}
          onChange={(v) => setFiltro("turmaId", v)}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          {carregando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          {carregando
            ? "Atualizando filtros..."
            : escolaTravada
              ? "Seu perfil tem acesso apenas à sua escola."
              : catalogo && !avaliacoes.length
                ? "Nenhuma avaliação disponível neste município."
                : "Escolha a avaliação. Escola, série e turma são opcionais."}
        </p>
        <Button type="button" variant="outline" size="sm" onClick={limpar} disabled={!filtros.avaliacaoId}>
          <Eraser className="mr-2 h-4 w-4" />
          Limpar filtros
        </Button>
      </div>
    </div>
  );
}
