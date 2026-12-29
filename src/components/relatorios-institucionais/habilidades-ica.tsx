"use client";

import { Target } from "lucide-react";
import { SectionCard } from "@/components/shared/section-card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { RelatorioHabilidade, RelatorioHabilidades } from "@/lib/api/afirme-reading/relatorios-types";
import {
  classifyHabilidadePercentual,
  HABILIDADE_PERCENT_INTERVALOS,
  PROFICIENCY_LEVELS,
} from "@/lib/colors/proficiency-levels";
import { formatIcaSkillDisplay } from "@/lib/ica/skill-display";
import { formatInteiro, formatPercentual, VAZIO } from "@/lib/relatorios-institucionais/indicadores";
import { cn } from "@/lib/utils";

export const HABILIDADES_RESUMO = "__resumo__";

export interface HabilidadesOpcao {
  id: string;
  label: string;
  habilidades: RelatorioHabilidades;
}

function Habilidade({ item }: { item: RelatorioHabilidade }) {
  const display = formatIcaSkillDisplay(item.codigo, item.descricao);
  const faixa = classifyHabilidadePercentual(item.desempenhoPct);
  const pct = item.desempenhoPct == null ? null : Math.max(0, Math.min(100, item.desempenhoPct));

  return (
    <article className={cn("flex flex-col gap-3 rounded-xl border p-4", faixa?.softClass.bg, faixa?.softClass.border)}>
      <div className="space-y-1">
        <p className={cn("break-all text-xs font-semibold uppercase tracking-wide", faixa?.softClass.text)}>
          {display?.code ?? VAZIO}
        </p>
        <h4 className="text-sm font-medium leading-snug text-foreground">{display?.label || "Habilidade"}</h4>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <p className={cn("text-2xl font-semibold tabular-nums", faixa?.softClass.text)}>
          {formatPercentual(item.desempenhoPct)}
        </p>
        {faixa ? (
          <span className={cn("rounded-md px-2 py-1 text-xs font-medium", faixa.tagClass)}>
            {HABILIDADE_PERCENT_INTERVALOS[faixa.key]} · {faixa.label}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">Sem tentativas válidas</span>
        )}
      </div>
      {pct != null ? (
        <div className="h-2 overflow-hidden rounded-full bg-black/10">
          <div className={cn("h-full rounded-full", faixa?.softClass.bar)} style={{ width: `${pct}%` }} />
        </div>
      ) : null}
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span>Peso relativo: {formatPercentual(item.pesoRelativoPct)}</span>
        <span>Itens: {item.questoes.length ? item.questoes.join(", ") : VAZIO}</span>
      </div>
    </article>
  );
}

export function HabilidadesIca({
  id,
  resumo,
  resumoLabel = "Resumo da escola",
  opcoes = [],
  selecionada = HABILIDADES_RESUMO,
  onSelecionar,
}: {
  id: string;
  resumo: RelatorioHabilidades;
  resumoLabel?: string;
  opcoes?: HabilidadesOpcao[];
  selecionada?: string;
  onSelecionar?: (id: string) => void;
}) {
  const opcao = opcoes.find((o) => o.id === selecionada);
  const atual = opcao?.habilidades ?? resumo;

  return (
    <div id={id} className="scroll-mt-24">
      <SectionCard
        title="Desempenho por habilidade"
        description={`${opcao?.label ?? resumoLabel} · ${formatInteiro(atual.tentativasValidas)} correções válidas`}
        icon={Target}
      >
        <div className="space-y-4">
          {opcoes.length && onSelecionar ? (
            <div className="max-w-sm space-y-1.5">
              <Label htmlFor={`${id}-select`} className="text-xs text-muted-foreground">
                Ver habilidades de
              </Label>
              <Select value={opcao ? opcao.id : HABILIDADES_RESUMO} onValueChange={onSelecionar}>
                <SelectTrigger id={`${id}-select`} className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={HABILIDADES_RESUMO}>{resumoLabel}</SelectItem>
                  {opcoes.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          {atual.itens.length ? (
            <>
              <div className="flex flex-wrap gap-2">
                {PROFICIENCY_LEVELS.map((level) => (
                  <span key={level.key} className={cn("rounded-md px-2 py-1 text-xs font-medium", level.tagClass)}>
                    {HABILIDADE_PERCENT_INTERVALOS[level.key]} {level.label}
                  </span>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {atual.itens.map((item) => (
                  <Habilidade key={`${item.codigo}-${item.descricao}`} item={item} />
                ))}
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              As questões desta avaliação não têm habilidade vinculada.
            </p>
          )}
        </div>
      </SectionCard>
    </div>
  );
}
