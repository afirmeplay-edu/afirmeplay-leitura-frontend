import { PerfilLeitorBadge } from "@/components/shared/perfil-leitor-badge";
import { ProficiencyLevelBadge } from "@/components/shared/proficiency-level-badge";
import type { RelatorioDistribuicaoItem, RelatorioFonte } from "@/lib/api/afirme-reading/relatorios-types";
import {
  casasDaFonte,
  formatFaixa,
  formatPercentual,
  nivelVisual,
  VAZIO,
} from "@/lib/relatorios-institucionais/indicadores";
import { cn } from "@/lib/utils";

export function DistribuicaoNiveis({
  fonte,
  distribuicao,
  compacta = false,
}: {
  fonte: RelatorioFonte;
  distribuicao: RelatorioDistribuicaoItem[];
  compacta?: boolean;
}) {
  const faixas = distribuicao.map((faixa) => ({ ...faixa, visual: nivelVisual(fonte, faixa.code, faixa.label) }));
  const temDados = faixas.some((f) => f.percentual != null);
  if (!temDados) return <span className="text-sm text-muted-foreground">{VAZIO}</span>;

  const casas = casasDaFonte(fonte);

  return (
    <div className={cn(compacta ? "min-w-[16rem] space-y-1.5" : "space-y-3")}>
      <div className={cn("flex w-full overflow-hidden rounded-md border bg-muted/30", compacta ? "h-2.5" : "h-9")}>
        {faixas.map((f) =>
          f.percentual && f.percentual > 0 ? (
            <div
              key={f.code}
              className="flex items-center justify-center overflow-hidden text-xs font-semibold"
              style={{ width: `${f.percentual}%`, backgroundColor: f.visual.hex, color: f.visual.fgHex }}
              title={`${f.visual.label}: ${formatFaixa(fonte, f)}`}
            >
              {!compacta && f.percentual >= 10 ? formatPercentual(f.percentual, casas) : null}
            </div>
          ) : null
        )}
      </div>

      {compacta ? (
        <div className="flex flex-wrap gap-x-2.5 gap-y-0.5 text-[11px] tabular-nums text-muted-foreground">
          {faixas.map((f) => (
            <span key={f.code} className="inline-flex items-center gap-1 whitespace-nowrap" title={f.visual.label}>
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: f.visual.hex }} />
              {fonte === "fluencia" ? f.code : f.visual.label} {formatFaixa(fonte, f)}
            </span>
          ))}
        </div>
      ) : (
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {faixas.map((f) => (
            <span key={f.code} className="inline-flex items-center gap-1.5 text-xs tabular-nums text-muted-foreground">
              {fonte === "fluencia" ? (
                <PerfilLeitorBadge code={f.code} />
              ) : (
                <ProficiencyLevelBadge level={f.code} />
              )}
              {formatFaixa(fonte, f)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
