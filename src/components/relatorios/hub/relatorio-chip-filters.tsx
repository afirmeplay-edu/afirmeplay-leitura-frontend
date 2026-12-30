"use client";

import { Eraser } from "lucide-react";
import { AvaliacaoPicker } from "@/components/shared/avaliacao-picker";
import { ChipFilter } from "@/components/shared/chip-filter";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useRelatorioFluencia } from "@/lib/relatorios-fluencia/store";
import { avaliacoesDoFiltro, EDICAO_LABEL, type EdicaoCode, type TurnoCode } from "@/lib/relatorios-fluencia/types";

const TODOS = "__todos__";

function val(v: string) {
  return v || TODOS;
}

function fromVal(v: string) {
  return v === TODOS ? "" : v;
}

export function RelatorioChipFilters({
  alunos,
  alunoId,
  onAlunoChange,
}: {
  alunos?: Array<{ id: string; nome: string }>;
  alunoId?: string;
  onAlunoChange?: (id: string) => void;
} = {}) {
  const { filtros, setFiltros, limparFiltros, catalog, catalogLoading } = useRelatorioFluencia();
  const showAluno = Boolean(onAlunoChange);

  const avaliacoes = avaliacoesDoFiltro(catalog, filtros.ano, filtros.edicao);
  const avaliacaoSel = avaliacoes.find((a) => a.id === filtros.avaliacaoId) ?? null;

  const escolas = catalog.escolas.filter((e) => {
    if (!e.id) return false;
    if (avaliacaoSel?.escolaIds?.length && !avaliacaoSel.escolaIds.includes(e.id)) return false;
    return true;
  });
  const series = catalog.series.filter((s) => {
    if (!s.id) return false;
    if (avaliacaoSel?.serieIds?.length && !avaliacaoSel.serieIds.includes(s.id)) return false;
    return true;
  });
  const turmas = catalog.turmas.filter((t) => {
    if (!t.id) return false;
    if (avaliacaoSel?.turmaIds?.length && !avaliacaoSel.turmaIds.includes(t.id)) return false;
    if (filtros.escolaId && t.escolaId !== filtros.escolaId) return false;
    if (filtros.serieId && t.serieId !== filtros.serieId) return false;
    return true;
  });
  const turnos = Array.from(
    new Set(turmas.map((t) => t.turno).filter((t): t is TurnoCode => Boolean(t)))
  );
  const edicoes = (
    catalog.edicoes.length
      ? catalog.edicoes
      : (Object.keys(EDICAO_LABEL) as EdicaoCode[]).map((id) => ({ id, label: EDICAO_LABEL[id] }))
  ).filter((e) => e.id);
  const anos = catalog.anos.length ? catalog.anos : [new Date().getFullYear()];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            limparFiltros();
            onAlunoChange?.("");
          }}
          disabled={catalogLoading}
        >
          <Eraser className="mr-2 h-4 w-4" />
          Limpar
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Ano">
          <Select
            value={String(filtros.ano)}
            onValueChange={(v) => {
              setFiltros({ ano: Number(v), avaliacaoId: "", turmaId: "" });
              onAlunoChange?.("");
            }}
            disabled={catalogLoading}
          >
            <SelectTrigger className="h-10">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {anos.map((ano) => (
                <SelectItem key={ano} value={String(ano)}>
                  {ano}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <AvaliacaoPicker
          value={filtros.avaliacaoId}
          options={avaliacoes.map((a) => ({
            id: a.id,
            titulo: a.titulo,
            status: a.status,
            serieIds: a.serieIds,
            tags: [
              a.edicaoLabel || EDICAO_LABEL[a.edicao],
              a.ano ? String(a.ano) : null,
            ].filter((tag): tag is string => Boolean(tag)),
          }))}
          series={catalog.series.filter((s) => s.id).map((s) => ({ id: s.id, nome: s.nome }))}
          onChange={(id) => {
            setFiltros({ avaliacaoId: id, turmaId: "" });
            onAlunoChange?.("");
          }}
          disabled={catalogLoading}
          allowClear
          clearLabel="Todas"
          placeholder="Selecione"
          emptyMessage="Nenhuma avaliação neste recorte."
        />

        <Field label="Escola">
          <Select
            value={val(filtros.escolaId)}
            onValueChange={(v) => {
              setFiltros({ escolaId: fromVal(v), turmaId: "" });
              onAlunoChange?.("");
            }}
            disabled={catalogLoading}
          >
            <SelectTrigger className="h-10">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS}>Todas</SelectItem>
              {escolas.map((e) => (
                <SelectItem key={e.id} value={e.id}>
                  {e.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <Field label="Série">
          <Select
            value={val(filtros.serieId)}
            onValueChange={(v) => {
              setFiltros({ serieId: fromVal(v), turmaId: "" });
              onAlunoChange?.("");
            }}
            disabled={catalogLoading}
          >
            <SelectTrigger className="h-10">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS}>Todas</SelectItem>
              {series.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <Field label="Turma">
          <Select
            value={val(filtros.turmaId)}
            onValueChange={(v) => {
              setFiltros({ turmaId: fromVal(v) });
              onAlunoChange?.("");
            }}
            disabled={catalogLoading}
          >
            <SelectTrigger className="h-10">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS}>Todas</SelectItem>
              {turmas.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        {showAluno ? (
          <Field label="Aluno">
            <Select
              value={alunoId || TODOS}
              onValueChange={(v) => onAlunoChange?.(fromVal(v))}
              disabled={catalogLoading || !(alunos ?? []).length}
            >
              <SelectTrigger className="h-10">
                <SelectValue placeholder="Selecione o aluno" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={TODOS}>Selecione o aluno</SelectItem>
                {(alunos ?? []).map((aluno) => (
                  <SelectItem key={aluno.id} value={aluno.id}>
                    {aluno.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        ) : null}
      </div>

      <div className="space-y-3">
        <ChipFilter
          label="Edição"
          value={filtros.edicao}
          onChange={(value) => {
            setFiltros({ edicao: value as EdicaoCode, avaliacaoId: "", turmaId: "" });
            onAlunoChange?.("");
          }}
          allValue="__none__"
          options={edicoes.map((e) => ({
            value: e.id,
            label: e.label || EDICAO_LABEL[e.id as EdicaoCode] || e.id,
          }))}
        />
        {turnos.length ? (
          <ChipFilter
            label="Turno"
            value={val(filtros.turno)}
            onChange={(value) => {
              setFiltros({ turno: fromVal(value), turmaId: "" });
              onAlunoChange?.("");
            }}
            allValue={TODOS}
            options={[
              { value: TODOS, label: "Todos" },
              ...turnos.map((t) => ({ value: t, label: t })),
            ]}
          />
        ) : null}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
