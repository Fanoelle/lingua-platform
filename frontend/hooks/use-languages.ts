"use client";

import { useCallback, useEffect, useState } from "react";
import { languagesApi, type Language } from "@/lib/resources";

/**
 * Charge la liste des langues (référentiel court) et fournit un index
 * id -> langue, pratique pour résoudre les FK/M2M des cours et enseignants.
 * Récupère toutes les pages disponibles (le référentiel reste petit).
 */
export function useLanguages() {
  const [languages, setLanguages] = useState<Language[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const all: Language[] = [];
      let page = 1;
      // Référentiel borné : on suit la pagination DRF jusqu'au bout.
      for (;;) {
        const res = await languagesApi.list({ page });
        all.push(...res.results);
        if (!res.next) break;
        page += 1;
        if (page > 50) break; // garde-fou
      }
      setLanguages(all);
    } catch {
      setError("Impossible de charger les langues.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const byId = (id: number): Language | undefined =>
    languages.find((l) => l.id === id);

  const nameOf = (id: number): string => byId(id)?.name ?? `#${id}`;

  return { languages, byId, nameOf, loading, error, reload: load };
}
