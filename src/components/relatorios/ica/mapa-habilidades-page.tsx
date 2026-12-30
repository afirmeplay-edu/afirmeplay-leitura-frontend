"use client";

import { useEffect, useState } from "react";
import { Thermometer } from "lucide-react";
import { IcaCityScope } from "@/components/ica/ica-city-scope";
import { PageHeader } from "@/components/layout/page-header";
import { IcaRelatorioFiltrosBar } from "@/components/relatorios/ica/ica-relatorio-filtros";
import { PageShell } from "@/components/shared/page-shell";
import { SectionCard } from "@/components/shared/section-card";
import { StatCard } from "@/components/shared/stat-card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { getIcaSkillMap, type IcaSkill, type IcaSkillMap } from "@/lib/api/afirme-reading/ica-results";
import { getApiErrorMessage } from "@/lib/api/errors";
import {
  classifyHabilidadePercentual,
  HABILIDADE_PERCENT_INTERVALOS,
  PROFICIENCY_LEVELS,
} from "@/lib/colors/proficiency-levels";
import { formatIcaSkillDisplay } from "@/lib/ica/skill-display";
import { useIcaRelatorioFiltros } from "@/lib/relatorios-institucionais/use-ica-relatorio-filtros";
import { cn } from "@/lib/utils";
import { Users } from "lucide-react";

function formatPercent(value: number | null | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return `${value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}

function SkillCard({ skill }: { skill: IcaSkill }) {
  const display = formatIcaSkillDisplay(skill.skill_code, skill.skill_label);
  const faixa = classifyHabilidadePercentual(skill.performance_percentage);
  return (
    <article className={cn("rounded-xl border p-3", faixa?.softClass.bg, faixa?.softClass.border)}>
      <p className={cn("text-xs font-semibold", faixa?.softClass.text)}>{display?.code ?? skill.skill_code}</p>
      <p className="mt-1 text-sm font-medium leading-snug">{display?.label || skill.skill_label}</p>
      <p className={cn("mt-2 text-xl font-semibold tabular-nums", faixa?.softClass.text)}>
        {formatPercent(skill.performance_percentage)}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        Itens: {skill.items.length ? skill.items.join(", ") : "—"}
      </p>
    </article>
  );
}

function MapaHabilidadesContent() {
  const filtros = useIcaRelatorioFiltros();
  const [skillMap, setSkillMap] = useState<IcaSkillMap | null>(null);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!filtros.filtros.avaliacaoId) {
      setSkillMap(null);
      return;
    }
    const ac = new AbortController();
    setLoading(true);
    setErro(null);
    void getIcaSkillMap(
      filtros.filtros.avaliacaoId,
      {
        escolaId: filtros.filtros.escolaId || undefined,
        serieId: filtros.filtros.serieId || undefined,
        turmaId: filtros.filtros.turmaId || undefined,
      },
      { signal: ac.signal }
    )
      .then((data) => {
        if (!ac.signal.aborted) setSkillMap(data);
      })
      .catch((error) => {
        if (ac.signal.aborted) return;
        setSkillMap(null);
        setErro(getApiErrorMessage(error, "Não foi possível carregar o mapa de habilidades."));
      })
      .finally(() => {
        if (!ac.signal.aborted) setLoading(false);
      });
    return () => ac.abort();
  }, [filtros.filtros.avaliacaoId, filtros.filtros.escolaId, filtros.filtros.serieId, filtros.filtros.turmaId]);

  const skills = skillMap?.skills ?? [];

  return (
    <PageShell>
      <PageHeader title="Mapa de habilidades" icon={Thermometer} />
      <SectionCard title="Filtros">
        <IcaRelatorioFiltrosBar
          filtros={filtros.filtros}
          catalogo={filtros.catalogo}
          carregando={filtros.carregando}
          onChange={filtros.setCampo}
          onLimpar={filtros.limpar}
        />
      </SectionCard>

      {filtros.erro || erro ? (
        <Alert variant="destructive">
          <AlertTitle>Relatório indisponível</AlertTitle>
          <AlertDescription>{filtros.erro || erro}</AlertDescription>
        </Alert>
      ) : null}

      {loading ? <Skeleton className="h-48" /> : null}

      {!loading && skillMap ? (
        <>
          <section className="grid gap-3 sm:grid-cols-2">
            <StatCard variant="metric" label="Tentativas válidas" value={skillMap.valid_attempts} icon={Users} />
            <StatCard variant="metric" label="Habilidades" value={skills.length} icon={Thermometer} />
          </section>
          <div className="grid gap-3 lg:grid-cols-4">
            {PROFICIENCY_LEVELS.map((level) => {
              const coluna = skills.filter(
                (skill) => classifyHabilidadePercentual(skill.performance_percentage)?.key === level.key
              );
              return (
                <SectionCard key={level.key} title={`${HABILIDADE_PERCENT_INTERVALOS[level.key]} ${level.label}`}>
                  <div className="space-y-3">
                    {coluna.length ? coluna.map((skill) => <SkillCard key={skill.skill_code} skill={skill} />) : (
                      <p className="text-sm text-muted-foreground">Nenhuma habilidade nesta faixa.</p>
                    )}
                  </div>
                </SectionCard>
              );
            })}
          </div>
        </>
      ) : null}
    </PageShell>
  );
}

export function MapaHabilidadesPage() {
  return (
    <IcaCityScope emptyMessage="Selecione o município para carregar o mapa de habilidades.">
      <MapaHabilidadesContent />
    </IcaCityScope>
  );
}
