"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ClipboardCheck,
  FilePlus2,
  GraduationCap,
  LayoutDashboard,
  Library,
  ScanLine,
  Target,
  Users,
} from "lucide-react";
import { DASHBOARD_SHORTCUTS } from "@/config/navigation";
import { ROUTES } from "@/config/routes";
import { canWriteIca } from "@/lib/auth/roles";
import { getIcaDashboard, type IcaDashboard } from "@/lib/api/afirme-reading/ica-results";
import { listWrittenTests } from "@/lib/api/afirme-reading/written-tests";
import { getApiErrorMessage } from "@/lib/api/errors";
import { useAuthStore } from "@/stores/auth-store";
import { ShortcutTile } from "@/components/dashboard/shortcut-tile";
import { IcaCityScope } from "@/components/ica/ica-city-scope";
import { PageHeader } from "@/components/layout/page-header";
import { PageShell } from "@/components/shared/page-shell";
import { SectionCard } from "@/components/shared/section-card";
import { StatCard } from "@/components/shared/stat-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const STEPS = [
  {
    icon: Library,
    title: "Cadastre ou reutilize questões",
    text: "Múltipla escolha, ditado e produção escrita.",
  },
  {
    icon: ClipboardCheck,
    title: "Monte e publique a avaliação",
    text: "19 itens: 16 de múltipla escolha, 2 de ditado e 1 bilhete. Publicada, a prova sai em PDF.",
  },
  {
    icon: ScanLine,
    title: "Aplique às turmas",
    text: "Agende por turma, gere os cartões-resposta e envie as folhas digitalizadas para correção.",
  },
];

function formatNumber(value: number | null | undefined, digits = 1) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return value.toLocaleString("pt-BR", { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

function formatPercent(value: number | null | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return `${value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}

function IcaHomeContent({ canWrite }: { canWrite: boolean }) {
  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState<IcaDashboard | null>(null);
  const [emptyMessage, setEmptyMessage] = useState<string | null>(null);

  useEffect(() => {
    const ac = new AbortController();
    setLoading(true);
    setEmptyMessage(null);

    void (async () => {
      try {
        const list = await listWrittenTests({ per_page: 100 }, { signal: ac.signal });
        if (ac.signal.aborted) return;
        const published = list.data.find((item) => item.status === "publicada") ?? list.data[0];
        if (!published) {
          setDashboard(null);
          setEmptyMessage("Nenhuma avaliação publicada neste município.");
          return;
        }
        const data = await getIcaDashboard(published.id, {}, { signal: ac.signal });
        if (ac.signal.aborted) return;
        setDashboard(data);
      } catch (error) {
        if (ac.signal.aborted) return;
        setDashboard(null);
        setEmptyMessage(getApiErrorMessage(error, "Não foi possível carregar os indicadores do ICA."));
      } finally {
        if (!ac.signal.aborted) setLoading(false);
      }
    })();

    return () => ac.abort();
  }, []);

  const kpis = dashboard?.kpis;

  return (
    <>
      {loading ? (
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </section>
      ) : (
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {emptyMessage ? (
            <p className="col-span-full text-sm text-muted-foreground">{emptyMessage}</p>
          ) : null}
          <StatCard variant="featured" label="Previstos" value={kpis?.previstos ?? "—"} icon={Users} />
          <StatCard
            variant="metric"
            label="Participação"
            value={formatPercent(kpis?.participacao_percentual)}
            icon={Users}
            trend={kpis ? `${kpis.avaliados} avaliados` : undefined}
          />
          <StatCard
            variant="metric"
            label="Alfabetizados"
            value={kpis?.alfabetizados ?? "—"}
            icon={GraduationCap}
            trend={formatPercent(kpis?.percentual_ge_743)}
          />
          <StatCard
            variant="metric"
            label="Proficiência média"
            value={formatNumber(kpis?.proficiencia_media, 0)}
            icon={Target}
          />
        </section>
      )}

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Atalhos do Sistema ICA">
        {DASHBOARD_SHORTCUTS.ica.map((card) => (
          <ShortcutTile
            key={card.href}
            href={card.href}
            label={card.label}
            description={card.description}
            accent={card.accent}
            icon={card.icon}
            disabled={card.disabled}
            badge={card.badge}
          />
        ))}
      </section>

      <SectionCard title="Primeiros passos" icon={ClipboardCheck}>
        <ol className="grid gap-4 sm:grid-cols-3">
          {STEPS.map((step, index) => {
            const Icon = step.icon;
            return (
              <li key={step.title} className="flex gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-highlight/10 text-sm font-semibold text-brand-highlight">
                  {index + 1}
                </span>
                <div className="min-w-0 space-y-1">
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    <Icon className="h-4 w-4 text-brand-highlight" aria-hidden />
                    {step.title}
                  </p>
                  <p className="text-xs text-muted-foreground">{step.text}</p>
                </div>
              </li>
            );
          })}
        </ol>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <Button asChild variant="outline" className="w-full sm:w-auto">
            <Link href={ROUTES.ica.questoes.root}>Ver banco de questões</Link>
          </Button>
          <Button asChild variant="outline" className="w-full sm:w-auto">
            <Link href={ROUTES.ica.avaliacoes.root}>Ver avaliações</Link>
          </Button>
          {canWrite ? (
            <Button asChild className="w-full sm:w-auto">
              <Link href={ROUTES.ica.avaliacoes.nova}>Montar uma avaliação</Link>
            </Button>
          ) : null}
        </div>
      </SectionCard>
    </>
  );
}

export function IcaHome() {
  const role = useAuthStore((state) => state.user?.role);
  const userName = useAuthStore((state) => state.user?.name);
  const canWrite = canWriteIca(role);

  return (
    <PageShell>
      <PageHeader
        title="Painel Geral"
        description={userName ? `Bem-vindo, ${userName}` : "Bem-vindo"}
        icon={LayoutDashboard}
      >
        {canWrite ? (
          <Button asChild className="w-full sm:w-auto">
            <Link href={ROUTES.ica.questoes.nova}>
              <FilePlus2 className="h-4 w-4" />
              Nova questão
            </Link>
          </Button>
        ) : null}
      </PageHeader>

      <IcaCityScope>
        <IcaHomeContent canWrite={canWrite} />
      </IcaCityScope>
    </PageShell>
  );
}
