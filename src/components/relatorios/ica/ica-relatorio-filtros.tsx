"use client";

import { Eraser, Loader2 } from "lucide-react";
import { AvaliacaoPicker } from "@/components/shared/avaliacao-picker";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { RelatoriosFiltrosCatalogo } from "@/lib/api/afirme-reading/relatorios-types";
import type { IcaRelatorioFiltros } from "@/lib/relatorios-institucionais/use-ica-relatorio-filtros";

const TODOS = "__todos__";

function FiltroSelect({
  id,
  label,
  todos,
  value,
  options,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  todos: string;
  value: string;
  options: Array<{ id: string; nome: string }>;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <Select value={value || TODOS} onValueChange={(v) => onChange(v === TODOS ? "" : v)} disabled={disabled}>
        <SelectTrigger id={id} className="h-10">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={TODOS}>{todos}</SelectItem>
          {options.map((option) => (
            <SelectItem key={option.id} value={option.id}>
              {option.nome}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function IcaRelatorioFiltrosBar({
  filtros,
  catalogo,
  carregando,
  alunos,
  showAluno,
  turmaObrigatoria,
  onChange,
  onLimpar,
}: {
  filtros: IcaRelatorioFiltros;
  catalogo: RelatoriosFiltrosCatalogo | null;
  carregando: boolean;
  alunos?: Array<{ id: string; nome: string }>;
  showAluno?: boolean;
  turmaObrigatoria?: boolean;
  onChange: (campo: keyof IcaRelatorioFiltros, value: string) => void;
  onLimpar: () => void;
}) {
  const avaliacoes =
    catalogo?.fonte === "ica"
      ? catalogo.avaliacoes.map((item) => ({
          id: item.id,
          titulo: item.titulo,
          status: item.status,
          serieIds: item.serieIds,
          tags: item.subjectName ? [item.subjectName] : [],
        }))
      : [];
  const semAvaliacao = !filtros.avaliacaoId || !catalogo || carregando;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AvaliacaoPicker
          value={filtros.avaliacaoId}
          options={avaliacoes}
          onChange={(id) => onChange("avaliacaoId", id)}
          disabled={!catalogo}
          placeholder={carregando && !catalogo ? "Carregando avaliações..." : "Selecione a avaliação"}
          emptyMessage="Nenhuma avaliação disponível neste município."
        />
        <FiltroSelect
          id="ica-escola"
          label="Escola"
          todos="Todas as escolas"
          value={filtros.escolaId}
          options={catalogo?.escolas ?? []}
          disabled={semAvaliacao}
          onChange={(value) => onChange("escolaId", value)}
        />
        <FiltroSelect
          id="ica-serie"
          label="Série"
          todos="Todas as séries"
          value={filtros.serieId}
          options={catalogo?.series ?? []}
          disabled={semAvaliacao}
          onChange={(value) => onChange("serieId", value)}
        />
        <FiltroSelect
          id="ica-turma"
          label="Turma"
          todos={turmaObrigatoria ? "Selecione a turma" : "Todas as turmas"}
          value={filtros.turmaId}
          options={catalogo?.turmas ?? []}
          disabled={semAvaliacao}
          onChange={(value) => onChange("turmaId", value)}
        />
        {showAluno ? (
          <FiltroSelect
            id="ica-aluno"
            label="Aluno"
            todos="Todos os alunos"
            value={filtros.alunoId}
            options={alunos ?? []}
            disabled={semAvaliacao || !(alunos ?? []).length}
            onChange={(value) => onChange("alunoId", value)}
          />
        ) : null}
      </div>
      <div className="flex justify-end">
        <Button type="button" variant="outline" size="sm" onClick={onLimpar} disabled={!filtros.avaliacaoId}>
          {carregando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Eraser className="mr-2 h-4 w-4" />}
          Limpar filtros
        </Button>
      </div>
    </div>
  );
}
