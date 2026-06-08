import { AlertTriangle, Inbox, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * États transverses des pages métier (chargement / vide / erreur).
 * Réutilisés par les listes et les fiches détail.
 */

/** Squelette de lignes de tableau pendant le chargement. */
export function TableSkeleton({
  rows = 6,
  cols = 4,
}: {
  rows?: number;
  cols?: number;
}) {
  return (
    <div
      className="animate-pulse"
      role="status"
      aria-label="Chargement en cours"
    >
      {/* En-tête simulé */}
      <div className="flex gap-4 border-b border-border bg-muted/40 px-4 py-3">
        {Array.from({ length: cols }).map((_, c) => (
          <div
            key={c}
            className={cn("h-3 rounded bg-muted", c === 0 ? "w-1/4" : "flex-1")}
          />
        ))}
      </div>
      {/* Lignes simulées */}
      <div className="divide-y divide-border">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="flex items-center gap-4 px-4 py-3.5">
            {Array.from({ length: cols }).map((_, c) => (
              <div
                key={c}
                className={cn(
                  "h-4 rounded bg-muted",
                  c === 0 ? "w-1/4" : "flex-1",
                )}
              />
            ))}
          </div>
        ))}
      </div>
      <span className="sr-only">Chargement…</span>
    </div>
  );
}

/** Squelette générique (bloc rectangulaire) pour les fiches détail. */
export function CardSkeleton() {
  return (
    <div
      className="animate-pulse space-y-4"
      role="status"
      aria-label="Chargement en cours"
    >
      <div className="h-7 w-1/3 rounded bg-muted" />
      <div className="h-4 w-1/2 rounded bg-muted" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-5 w-full rounded bg-muted" />
        ))}
      </div>
      <span className="sr-only">Chargement…</span>
    </div>
  );
}

/** État vide soigné (aucun résultat). */
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <span
        className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-inset ring-border"
        aria-hidden="true"
      >
        <Inbox className="size-7" />
      </span>
      <div className="max-w-sm">
        <p className="text-base font-semibold text-foreground">{title}</p>
        {description && (
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

/** État d'erreur réseau, avec possibilité de réessayer. */
export function ErrorState({
  message,
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-4 px-6 py-16 text-center"
    >
      <span
        className="flex size-14 items-center justify-center rounded-2xl bg-danger/10 text-danger ring-1 ring-inset ring-danger/20"
        aria-hidden="true"
      >
        <AlertTriangle className="size-7" />
      </span>
      <div className="max-w-sm">
        <p className="text-base font-semibold text-foreground">
          Une erreur est survenue
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {message ??
            "Impossible de charger les données. Vérifiez votre connexion."}
        </p>
      </div>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="mt-1">
          <RefreshCw aria-hidden="true" />
          Réessayer
        </Button>
      )}
    </div>
  );
}
