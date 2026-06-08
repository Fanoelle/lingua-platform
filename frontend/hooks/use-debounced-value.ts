"use client";

import { useEffect, useState } from "react";

/**
 * Renvoie une valeur « débouncée » : utile pour ne déclencher une requête de
 * recherche qu'après une courte pause de frappe.
 */
export function useDebouncedValue<T>(value: T, delay = 350): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);

  return debounced;
}
