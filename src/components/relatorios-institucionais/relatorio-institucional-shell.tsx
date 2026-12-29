"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, Construction, Download, Filter, type LucideIcon } from "lucide-react";
import { AdminCityPicker } from "@/components/auth/admin-city-picker";
import { PageHeader } from "@/components/layout/page-header";
import { RelatorioInstitucionalFiltros } from "@/components/relatorios-institucionais/relatorio-institucional-filtros";
import { PageShell } from "@/components/shared/page-shell";
import { SectionCard } from "@/components/shared/section-card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { RelatorioFonte } from "@/lib/api/afirme-reading/relatorios-types";
import { FONTE_LABEL, isRelatorioFonte } from "@/lib/relatorios-institucionais/indicadores";
import type { RelatorioState } from "@/lib/relatorios-institucionais/use-relatorio";
import {
  useRelatorioFiltros,
  type RelatorioFiltrosState,
} from "@/lib/relatorios-institucionais/use-relatorio-filtros";

const FONTES: RelatorioFonte[] = ["fluencia", "ica"];

interface ShellProps {
  title: string;
  description: string;
  icon: LucideIcon;
  emConstrucao?: boolean;
  children?: (filtros: RelatorioFiltrosState) => ReactNode;
}

export function RelatorioInstitucionalShell(props: ShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [cityId, setCityId] = useState<string | null>(null);
  const [limpando, setLimpando] = useState(false);
  const ultimaCidade = useRef<string | null>(null);
  const temFiltros = ["avaliacaoId", "escolaId", "serieId", "turmaId"].some((k) => searchParams.has(k));

  const handleCityReadyChange = useCallback(
    (ready: boolean, next: string | null) => {
      const cidade = ready && next ? next : null;
      if (cidade) {
        if (ultimaCidade.current && ultimaCidade.current !== cidade) {
          const fonte = new URLSearchParams(window.location.search).get("fonte");
          setLimpando(true);
          router.replace(fonte ? `${pathname}?fonte=${fonte}` : pathname, { scroll: false });
        }
        ultimaCidade.current = cidade;
      }
      setCityId(cidade);
    },
    [pathname, router]
  );

  useEffect(() => {
    if (limpando && !temFiltros) setLimpando(false);
  }, [limpando, temFiltros]);

  return (
    <PageShell>
      <PageHeader
        brand="Afirme Educacional · Alfabetização"
        title={props.title}
        description={props.description}
        icon={props.icon}
      >
        <Button type="button" variant="outline" size="sm" disabled title="Exportação em PDF disponível em breve">
          <Download className="mr-2 h-4 w-4" />
          Baixar PDF
        </Button>
      </PageHeader>

      <AdminCityPicker onCityReadyChange={handleCityReadyChange} />

      {cityId && limpando ? (
        <Skeleton className="h-48" />
      ) : cityId ? (
        <ShellConteudo key={cityId} {...props} />
      ) : (
        <RelatorioVazio mensagem="Selecione o município para carregar o relatório." />
      )}
    </PageShell>
  );
}

function ShellConteudo({ emConstrucao, children }: ShellProps) {
  const filtros = useRelatorioFiltros();
  const { fonte } = filtros.filtros;

  return (
    <Tabs
      value={fonte}
      onValueChange={(v) => {
        if (isRelatorioFonte(v)) filtros.setFonte(v);
      }}
    >
      <TabsList className="sm:w-fit">
        {FONTES.map((f) => (
          <TabsTrigger key={f} value={f} className="sm:min-w-32">
            {FONTE_LABEL[f]}
          </TabsTrigger>
        ))}
      </TabsList>

      <TabsContent value={fonte} className="space-y-6">
        <SectionCard title="Filtros" icon={Filter}>
          <RelatorioInstitucionalFiltros state={filtros} />
        </SectionCard>

        {filtros.erro ? (
          <RelatorioErro titulo="Filtros indisponíveis" mensagem={filtros.erro} onRetry={filtros.recarregar} />
        ) : emConstrucao ? (
          <RelatorioVazio icon={Construction} mensagem="Este relatório está em construção." />
        ) : !filtros.filtros.avaliacaoId ? (
          <RelatorioVazio mensagem="Selecione uma avaliação para gerar o relatório." />
        ) : (
          children?.(filtros)
        )}
      </TabsContent>
    </Tabs>
  );
}

export function RelatorioErro({
  titulo = "Relatório indisponível",
  mensagem,
  onRetry,
}: {
  titulo?: string;
  mensagem: string;
  onRetry?: () => void;
}) {
  return (
    <Alert variant="destructive">
      <AlertTriangle className="h-4 w-4" />
      <AlertTitle>{titulo}</AlertTitle>
      <AlertDescription className="flex flex-wrap items-center gap-3">
        <span>{mensagem}</span>
        {onRetry ? (
          <Button type="button" size="sm" variant="outline" onClick={onRetry}>
            Tentar de novo
          </Button>
        ) : null}
      </AlertDescription>
    </Alert>
  );
}

export function RelatorioVazio({ mensagem, icon: Icon = Filter }: { mensagem: string; icon?: LucideIcon }) {
  return (
    <div className="surface-panel flex flex-col items-center gap-3 border-dashed px-4 py-10 text-center">
      <Icon className="h-7 w-7 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">{mensagem}</p>
    </div>
  );
}

/** Estados de carregamento, erro e vazio de um relatório. */
export function RelatorioEstado<T>({
  state,
  vazio,
  mensagemVazio = "Nenhum dado encontrado para os filtros selecionados.",
  children,
}: {
  state: RelatorioState<T>;
  vazio: (dados: T) => boolean;
  mensagemVazio?: string;
  children: (dados: T) => ReactNode;
}) {
  if (state.erro) return <RelatorioErro mensagem={state.erro} onRetry={state.recarregar} />;

  if (state.carregando || state.dados === null) {
    const p = state.progresso;
    return (
      <div className="space-y-4" role="status" aria-live="polite">
        {p && p.total > 1 ? (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Carregando escolas: {p.concluidas} de {p.total}
            </p>
            <Progress value={(p.concluidas / p.total) * 100} />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Carregando relatório...</p>
        )}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-56" />
      </div>
    );
  }

  if (vazio(state.dados)) return <RelatorioVazio mensagem={mensagemVazio} />;
  return <>{children(state.dados)}</>;
}
