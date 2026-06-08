import type { LucideIcon } from "lucide-react";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

/**
 * Statut « feux tricolores » d'un KPI.
 * La couleur est TOUJOURS accompagnée d'un libellé + d'une icône (jamais seule).
 */
export type KpiStatus = "good" | "warning" | "critical" | "neutral";

const STATUS_META: Record<
  KpiStatus,
  {
    label: string;
    badge: "success" | "warning" | "danger" | "primary";
    chip: string; // fond + texte de la pastille d'icône
    stroke: string; // couleur de la mini-courbe
  }
> = {
  good: {
    label: "Bon",
    badge: "success",
    chip: "bg-success/10 text-success",
    stroke: "hsl(var(--success))",
  },
  warning: {
    label: "À surveiller",
    badge: "warning",
    chip: "bg-warning/15 text-warning",
    stroke: "hsl(var(--warning))",
  },
  critical: {
    label: "Critique",
    badge: "danger",
    chip: "bg-danger/10 text-danger",
    stroke: "hsl(var(--danger))",
  },
  neutral: {
    label: "Stable",
    badge: "primary",
    chip: "bg-primary/10 text-primary",
    stroke: "hsl(var(--primary))",
  },
};

export interface KpiCardProps {
  title: string;
  value: string;
  /** Icône d'illustration (lucide-react). */
  icon: LucideIcon;
  /** Statut feux tricolores. */
  status?: KpiStatus;
  /** Variation en pourcentage (signe = sens). Optionnel. */
  trend?: number;
  /** Légende de la tendance (ex. « vs mois dernier »). */
  trendLabel?: string;
  /** Série de valeurs pour la mini-courbe (sparkline). */
  spark?: number[];
  /** Permet d'élargir une carte dans la grille bento. */
  className?: string;
}

/** Mini-courbe SVG sans dépendance externe. */
function Sparkline({ data, stroke }: { data: number[]; stroke: string }) {
  if (data.length < 2) return null;
  const w = 96;
  const h = 32;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((v - min) / span) * h;
    return [x, y] as const;
  });
  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `0,${h} ${line} ${w},${h}`;
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="h-8 w-24 overflow-visible"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <polygon points={area} fill={stroke} opacity={0.12} />
      <polyline
        points={line}
        fill="none"
        stroke={stroke}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Carte KPI réutilisable du tableau de bord (grille bento).
 * Pastille d'icône colorée, valeur, statut (doublé d'un libellé), mini-tendance
 * directionnelle et sparkline.
 */
export function KpiCard({
  title,
  value,
  icon: Icon,
  status = "neutral",
  trend,
  trendLabel,
  spark,
  className,
}: KpiCardProps) {
  const meta = STATUS_META[status];

  const TrendIcon =
    trend === undefined || trend === 0
      ? Minus
      : trend > 0
        ? TrendingUp
        : TrendingDown;
  const trendColor =
    trend === undefined || trend === 0
      ? "text-muted-foreground"
      : trend > 0
        ? "text-success"
        : "text-danger";

  return (
    <Card className={cn("card-hover p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-xl",
              meta.chip,
            )}
            aria-hidden="true"
          >
            <Icon className="size-5" />
          </span>
          <h3 className="truncate text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {title}
          </h3>
        </div>
        <Badge variant={meta.badge} className="shrink-0">
          {meta.label}
        </Badge>
      </div>

      <div className="mt-4 flex items-end justify-between gap-2">
        <p className="text-3xl font-bold tracking-tight tabular-nums text-foreground">
          {value}
        </p>
        {spark && <Sparkline data={spark} stroke={meta.stroke} />}
      </div>

      {trend !== undefined && (
        <p className="mt-2 flex items-center gap-1.5 text-sm">
          <span className={cn("inline-flex items-center gap-0.5", trendColor)}>
            <TrendIcon className="size-4" aria-hidden="true" />
            <span className="font-semibold tabular-nums">
              {trend > 0 ? "+" : ""}
              {trend}%
            </span>
          </span>
          {trendLabel && (
            <span className="text-muted-foreground">{trendLabel}</span>
          )}
        </p>
      )}
    </Card>
  );
}
