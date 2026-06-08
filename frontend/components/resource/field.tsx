import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Champ de formulaire accessible : label lié au contrôle (via `id`), message
 * d'erreur annoncé (role="alert"), indication de champ requis.
 *
 * Le contrôle (Input / Select / Textarea) est passé en enfant ; la page lui
 * fournit `id` (= celui du Field), `aria-invalid` et `aria-describedby`.
 * `fieldAria(id, error, hint)` aide à générer ces attributs de façon homogène.
 */
export function Field({
  id,
  label,
  required,
  error,
  hint,
  children,
  className,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label
        htmlFor={id}
        className="flex items-center gap-1 text-sm font-medium text-foreground"
      >
        {label}
        {required && (
          <span className="text-danger" aria-hidden="true">
            *
          </span>
        )}
        {required && <span className="sr-only">(requis)</span>}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={`${id}-error`}
          className="flex items-start gap-1 text-xs font-medium text-danger"
          role="alert"
        >
          <AlertCircle
            className="mt-px size-3.5 shrink-0"
            aria-hidden="true"
          />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

/** Attributs ARIA homogènes pour le contrôle enrobé par <Field>. */
export function fieldAria(id: string, error?: string, hint?: string) {
  const describedBy =
    [hint ? `${id}-hint` : null, error ? `${id}-error` : null]
      .filter(Boolean)
      .join(" ") || undefined;
  return {
    id,
    "aria-describedby": describedBy,
    "aria-invalid": error ? true : undefined,
  };
}
