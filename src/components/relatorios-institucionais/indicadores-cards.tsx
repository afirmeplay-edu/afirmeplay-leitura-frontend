import { BarChart3, BookOpen, Gauge, GraduationCap, Target, Users, type LucideIcon } from "lucide-react";
import { ProficiencyLevelBadge } from "@/components/shared/proficiency-level-badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  CARDS_FLUENCIA,
  CARDS_ICA,
  NAO_AVALIADO,
  semAvaliados,
  type IndicadorCard,
  type IndicadorIcone,
  type IndicadoresFonte,
} from "@/lib/relatorios-institucionais/indicadores";

const ICONES: Record<IndicadorIcone, LucideIcon> = {
  participacao: Users,
  ifl: BarChart3,
  leitores: BookOpen,
  ppm: Gauge,
  nota: BarChart3,
  proficiencia: Target,
  alfabetizados: GraduationCap,
};

function Grade<I extends { avaliados: number }>({ cards, indicadores }: { cards: IndicadorCard<I>[]; indicadores: I }) {
  const vazio = semAvaliados(indicadores);
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = ICONES[card.icone];
        return (
          <Card key={card.key} className="shadow-sm">
            <CardContent className="flex items-start gap-3 p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-highlight/10 text-brand-highlight">
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{card.label}</p>
                <p className="mt-0.5 text-2xl font-bold leading-tight tabular-nums text-foreground">
                  {card.valor(indicadores)}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {vazio && card.key !== "participacao" ? NAO_AVALIADO : card.detalhe?.(indicadores)}
                </p>
                {card.nivel && !vazio ? (
                  <div className="mt-2">
                    <ProficiencyLevelBadge level={card.nivel(indicadores)} />
                  </div>
                ) : null}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

export function IndicadoresCards(props: IndicadoresFonte) {
  return props.fonte === "fluencia" ? (
    <Grade cards={CARDS_FLUENCIA} indicadores={props.indicadores} />
  ) : (
    <Grade cards={CARDS_ICA} indicadores={props.indicadores} />
  );
}
