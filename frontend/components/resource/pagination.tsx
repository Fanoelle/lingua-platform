import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PAGE_SIZE } from "@/lib/resources";

/**
 * Pagination branchée sur DRF (`count` + `page`).
 * Le backend pagine par PAGE_SIZE ; on calcule le nombre total de pages.
 */
export function Pagination({
  page,
  count,
  onPageChange,
  pageSize = PAGE_SIZE,
}: {
  page: number;
  count: number;
  onPageChange: (page: number) => void;
  pageSize?: number;
}) {
  const totalPages = Math.max(1, Math.ceil(count / pageSize));
  const from = count === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, count);

  return (
    <nav
      className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/20 px-4 py-3 text-sm"
      aria-label="Pagination"
    >
      <p className="text-muted-foreground">
        {count === 0 ? (
          "Aucun résultat"
        ) : (
          <>
            <span className="font-medium text-foreground tabular-nums">
              {from}–{to}
            </span>{" "}
            sur <span className="tabular-nums">{count}</span>
          </>
        )}
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Page précédente"
        >
          <ChevronLeft aria-hidden="true" />
          <span className="hidden sm:inline">Précédent</span>
        </Button>
        <span
          className="px-1 text-muted-foreground tabular-nums"
          aria-current="page"
        >
          Page {page} / {totalPages}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Page suivante"
        >
          <span className="hidden sm:inline">Suivant</span>
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
