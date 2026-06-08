/**
 * Formatage localisé (français) des montants, dates et heures.
 *
 * Les montants de l'API DRF arrivent en chaîne (DecimalField) ; ces helpers
 * acceptent indifféremment `string | number` et tolèrent les valeurs vides.
 */

/** Convertit une valeur API (string | number | null) en nombre sûr. */
function toNumber(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0;
  const n = typeof value === "number" ? value : parseFloat(value);
  return Number.isFinite(n) ? n : 0;
}

/** Montant formaté en devise (par défaut EUR), locale fr-FR. */
export function formatMoney(
  value: string | number | null | undefined,
  currency = "EUR",
): string {
  try {
    return new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency: currency || "EUR",
      maximumFractionDigits: 2,
    }).format(toNumber(value));
  } catch {
    // Devise inconnue d'Intl : repli sur un suffixe lisible.
    return `${toNumber(value).toLocaleString("fr-FR")} ${currency}`;
  }
}

/** Nombre formaté (heures, quantités), locale fr-FR. */
export function formatNumber(
  value: string | number | null | undefined,
  maximumFractionDigits = 2,
): string {
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits }).format(
    toNumber(value),
  );
}

/** Date ISO (YYYY-MM-DD ou datetime) → « 03/06/2026 ». */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("fr-FR");
}

/** Datetime ISO → « 03/06/2026 14:00 ». */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Datetime ISO → « 14:00 ». */
export function formatTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

/** Pourcentage formaté (« 87 % »). */
export function formatPercent(
  value: number | null | undefined,
  fractionDigits = 0,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  return `${value.toLocaleString("fr-FR", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  })} %`;
}

/**
 * Construit une valeur compatible `<input type="datetime-local">` à partir
 * d'une date locale, et inversement l'ISO complet attendu par l'API.
 */
export function toDatetimeLocal(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

/** Valeur `datetime-local` → ISO 8601 (avec fuseau local). */
export function datetimeLocalToISO(value: string): string {
  if (!value) return "";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
}
