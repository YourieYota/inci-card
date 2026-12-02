'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { safeGetItem, safeSetItem } from '@/lib/storage';
import { useToast } from '@/components/ui/Toast';

type SortDirection = 'asc' | 'desc';
type Prefs = { hidden: string[]; order: string[]; sortField: string; sortDirection: SortDirection; pageSize: number };

// Excel headers can change case/accents/spacing between imports: match saved columns whatever the spelling.
const norm = (key: string) => key.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

const readJson = (key: string) => {
  try {
    const raw = safeGetItem(key);
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
};

/**
 * Per-company table preferences (column order, hidden columns, sort, page size) kept in the browser.
 * `prefix` names the page ("printQueue", "qrCodes"); old per-setting keys are still read.
 */
export function useColumnPreferences(
  prefix: string,
  companyId: string,
  dynamicKeys: string[],
  defaults: { sortField: string; sortDirection?: SortDirection; pageSize?: number }
) {
  const { toast } = useToast();
  const initial: Prefs = {
    hidden: [],
    order: [],
    sortField: defaults.sortField,
    sortDirection: defaults.sortDirection ?? 'asc',
    pageSize: defaults.pageSize ?? 25,
  };
  const [prefs, setPrefs] = useState<Prefs>(initial);
  const warned = useRef(false);
  const storageKey = `${prefix}_prefs_${companyId}`;

  useEffect(() => {
    if (!companyId) {
      setPrefs(initial);
      return;
    }
    const saved = readJson(storageKey) ?? {};
    setPrefs({
      ...initial,
      ...saved,
      hidden: saved.hidden ?? readJson(`${prefix}_hiddenFields_${companyId}`) ?? [],
      order: saved.order ?? readJson(`${prefix}_fieldOrder_${companyId}`) ?? [],
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefix, companyId]);

  const update = (patch: Partial<Prefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      if (companyId && !safeSetItem(storageKey, JSON.stringify(next)) && !warned.current) {
        warned.current = true;
        toast({
          title: 'Préférences non enregistrées',
          message: "Le stockage du navigateur est plein : l'ordre et l'affichage des colonnes seront perdus au rechargement. Videz la corbeille pour libérer de la place.",
          variant: 'warning',
        });
      }
      return next;
    });
  };

  const orderedAllKeys = useMemo(() => {
    const byNorm = new Map(dynamicKeys.map((k) => [norm(k), k]));
    const out: string[] = [];
    for (const saved of prefs.order) {
      const real = byNorm.get(norm(saved));
      if (real && !out.includes(real)) out.push(real);
    }
    for (const k of dynamicKeys) if (!out.includes(k)) out.push(k);
    return out;
  }, [dynamicKeys, prefs.order]);

  const hiddenNorm = useMemo(() => new Set(prefs.hidden.map(norm)), [prefs.hidden]);
  const isHidden = (key: string) => hiddenNorm.has(norm(key));
  const displayedDynamicKeys = useMemo(
    () => orderedAllKeys.filter((k) => !hiddenNorm.has(norm(k))),
    [orderedAllKeys, hiddenNorm]
  );

  const toggleFieldVisibility = (key: string) =>
    update({
      hidden: isHidden(key) ? prefs.hidden.filter((k) => norm(k) !== norm(key)) : [...prefs.hidden, key],
    });

  const moveField = (key: string, direction: 'up' | 'down') => {
    const list = [...orderedAllKeys];
    const index = list.indexOf(key);
    const target = direction === 'up' ? index - 1 : index + 1;
    if (index === -1 || target < 0 || target >= list.length) return;
    [list[index], list[target]] = [list[target], list[index]];
    // Keep saved positions of columns absent from the current list (e.g. not imported yet).
    const absent = prefs.order.filter((k) => !list.some((l) => norm(l) === norm(k)));
    update({ order: [...list, ...absent] });
  };

  const resetColumnPreferences = () => update({ hidden: [], order: [] });

  const setSort = (sortField: string, sortDirection: SortDirection) => update({ sortField, sortDirection });

  return {
    orderedAllKeys,
    displayedDynamicKeys,
    isHidden,
    toggleFieldVisibility,
    moveField,
    resetColumnPreferences,
    sortField: prefs.sortField,
    sortDirection: prefs.sortDirection,
    setSort,
    pageSize: prefs.pageSize,
    setPageSize: (pageSize: number) => update({ pageSize }),
  };
}
