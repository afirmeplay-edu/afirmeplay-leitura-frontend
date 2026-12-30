"use client";

import { useEffect, useMemo, useState } from "react";
import { BookMarked } from "lucide-react";
import { IcaCityScope } from "@/components/ica/ica-city-scope";
import { IcaStudentItemsTable } from "@/components/ica/results/ica-student-items-table";
import { PageHeader } from "@/components/layout/page-header";
import { IcaRelatorioFiltrosBar } from "@/components/relatorios/ica/ica-relatorio-filtros";
import { PageShell } from "@/components/shared/page-shell";
import { SectionCard } from "@/components/shared/section-card";
import { StatCard } from "@/components/shared/stat-card";
import { ProficiencyLevelBadge } from "@/components/shared/proficiency-level-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { getIcaDashboard, type IcaDashboard } from "@/lib/api/afirme-reading/ica-results";
import { getApiErrorMessage } from "@/lib/api/errors";
import { useIcaRelatorioFiltros } from "@/lib/relatorios-institucionais/use-ica-relatorio-filtros";
import { GraduationCap, Target, Users } from "lucide-react";

function BoletimContent() {
  const filtros = useIcaRelatorioFiltros();
  const [lista, setLista] = useState<IcaDashboard | null>(null);
  const [detalhe, setDetalhe] = useState<IcaDashboard | null>(null);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const queryBase = useMemo(
    () => ({
      escolaId: filtros.filtros.escolaId || undefined,
      serieId: filtros.filtros.serieId || undefined,
      turmaId: filtros.filtros.turmaId || undefined,
    }),
    [filtros.filtros.escolaId, filtros.filtros.serieId, filtros.filtros.turmaId]
  );

  useEffect(() => {
    if (!filtros.filtros.avaliacaoId) {
      setLista(null);
      return;
    }
    const ac = new AbortController();
    setLoading(true);
    setErro(null);
    void getIcaDashboard(filtros.filtros.avaliacaoId, queryBase, { signal: ac.signal })
      .then((data) => {
        if (!ac.signal.aborted) setLista(data);
      })
      .catch((error) => {
        if (ac.signal.aborted) return;
        setLista(null);
        setErro(getApiErrorMessage(error, "Não foi possível carregar os alunos."));
      })
      .finally(() => {
        if (!ac.signal.aborted) setLoading(false);
      });
    return () => ac.abort();
  }, [filtros.filtros.avaliacaoId, queryBase]);

  useEffect(() => {
    if (!filtros.filtros.avaliacaoId || !filtros.filtros.alunoId) {
      setDetalhe(null);
      return;
    }
    const ac = new AbortController();
    void getIcaDashboard(
      filtros.filtros.avaliacaoId,
      { ...queryBase, estudanteId: filtros.filtros.alunoId },
      { signal: ac.signal }
    )
      .then((data) => {
        if (!ac.signal.aborted) setDetalhe(data);
      })
      .catch((error) => {
        if (ac.signal.aborted) return;
        setDetalhe(null);
        setErro(getApiErrorMessage(error, "Não foi possível carregar o boletim."));
      });
    return () => ac.abort();
  }, [filtros.filtros.avaliacaoId, filtros.filtros.alunoId, queryBase]);

  const alunos = (lista?.students ?? [])
    .map((row) => ({
      id: row.studentId || row.id,
      nome: row.name,
    }))
    .filter((item) => item.id);

  const student = detalhe?.student ?? null;

  return (
    <PageShell>
      <PageHeader title="Boletim do aluno" icon={BookMarked} />
      <SectionCard title="Filtros">
        <IcaRelatorioFiltrosBar
          filtros={filtros.filtros}
          catalogo={filtros.catalogo}
          carregando={filtros.carregando}
          alunos={alunos}
          showAluno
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

      {loading ? <Skeleton className="h-32" /> : null}

      {!filtros.filtros.alunoId ? (
        <p className="text-sm text-muted-foreground">Selecione o aluno para ver o boletim.</p>
      ) : null}

      {student ? (
        <>
          <SectionCard title={student.student_name}>
            <p className="text-sm text-muted-foreground">
              {[student.school_name, student.serie_name, student.class_name].filter(Boolean).join(" · ")}
            </p>
            {student.nivel_aprendizagem ? (
              <div className="mt-3">
                <ProficiencyLevelBadge level={student.nivel_aprendizagem} />
              </div>
            ) : null}
          </SectionCard>
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard variant="metric" label="Pontos" value={student.pontos_34 ?? "—"} icon={Users} />
            <StatCard variant="metric" label="Nota" value={student.nota_tct_0_10 ?? "—"} icon={BookMarked} />
            <StatCard variant="metric" label="Proficiência" value={student.proficiencia ?? "—"} icon={Target} />
            <StatCard
              variant="metric"
              label="Situação"
              value={student.status || "—"}
              icon={GraduationCap}
            />
          </section>
          <IcaStudentItemsTable student={student} />
        </>
      ) : null}
    </PageShell>
  );
}

export function BoletimAlunoIcaPage() {
  return (
    <IcaCityScope emptyMessage="Selecione o município para carregar o boletim.">
      <BoletimContent />
    </IcaCityScope>
  );
}
