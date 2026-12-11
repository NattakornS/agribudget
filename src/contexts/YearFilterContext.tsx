import { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef, type ReactNode } from 'react';
import { onCacheUpdate, peek } from '@/lib/queryCache';
import { getIncome } from '@/services/incomeService';
import { getExpenses } from '@/services/expenseService';
import { getFertilizerPlans } from '@/services/fertilizerService';

type YearSource = 'income' | 'expenses' | 'plans';
const DATE_FIELD: Record<YearSource, string> = {
  income: 'income_date',
  expenses: 'expense_date',
  plans: 'plan_date',
};

/**
 * The period every page filters by:
 * - "all": no filter
 * - "2025" (a 4-digit year): that calendar year
 * - "m1" | "m3" | "m6" | "m12" | "m36": this month plus the N-1 months before it (calendar-aligned)
 */
export type Period = string;
export const RECENT_PERIODS = ['m1', 'm3', 'm6', 'm12', 'm36'] as const;

export interface PeriodRange {
  start: string; // YYYY-MM-DD, inclusive
  end: string; // YYYY-MM-DD, inclusive
}

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Date range for a period, or null for all time. */
export const periodRange = (period: Period, now = new Date()): PeriodRange | null => {
  if (/^\d{4}$/.test(period)) return { start: `${period}-01-01`, end: `${period}-12-31` };
  const months = /^m(\d+)$/.exec(period);
  if (months) {
    const n = Number(months[1]);
    const start = new Date(now.getFullYear(), now.getMonth() - (n - 1), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0); // last day of this month
    return { start: iso(start), end: iso(end) };
  }
  return null;
};

/** Human label for a period ("2025", "Last 3 months", ...). */
export const periodLabel = (period: Period, t: (key: string) => string) => {
  if (period === 'all') return t('cropsPage.allYears');
  if (/^\d{4}$/.test(period)) return period;
  return t(`period.${period}`);
};

interface YearFilterContextType {
  period: Period;
  setPeriod: (period: Period) => void;
  /** Inclusive date range of the period; null when showing all time. */
  range: PeriodRange | null;
  /** Whether a YYYY-MM-DD (or ISO timestamp) date falls inside the selected period. */
  inPeriod: (date: string | null | undefined) => boolean;
  isAllTime: boolean;
  /** Calendar years that have data (plus 2020..this year), newest first. */
  availableYears: number[];
  refreshYears: () => Promise<void>;
}

const YearFilterContext = createContext<YearFilterContextType | undefined>(undefined);

interface YearFilterProviderProps {
  children: ReactNode;
}

export function YearFilterProvider({ children }: YearFilterProviderProps) {
  const currentYear = new Date().getFullYear();
  const [period, setPeriod] = useState<Period>(String(currentYear));
  const [availableYears, setAvailableYears] = useState<number[]>([currentYear]);
  const range = useMemo(() => periodRange(period), [period]);
  const inPeriod = useCallback(
    (date: string | null | undefined) => {
      if (!range) return true;
      if (!date) return false;
      const day = date.slice(0, 10); // compare as YYYY-MM-DD strings: no timezone surprises
      return day >= range.start && day <= range.end;
    },
    [range]
  );

  // Years are derived from the same cached lists the pages use, so this costs no extra
  // requests (it used to download every date row of three tables on its own).
  const yearsBySource = useRef(new Map<YearSource, Set<number>>());

  const publish = useCallback(() => {
    const yearSet = new Set<number>();
    for (let year = 2020; year <= currentYear; year++) yearSet.add(year);
    yearsBySource.current.forEach((ys) => ys.forEach((y) => yearSet.add(y)));
    setAvailableYears(Array.from(yearSet).sort((a, b) => b - a));
  }, [currentYear]);

  const absorb = useCallback(async (source: YearSource, rows: Promise<unknown[]>) => {
    try {
      const years = new Set<number>();
      for (const row of (await rows) as Record<string, unknown>[]) {
        const val = row[DATE_FIELD[source]];
        if (typeof val !== 'string' || !val) continue;
        const year = new Date(val).getFullYear();
        if (Number.isFinite(year)) years.add(year);
      }
      yearsBySource.current.set(source, years);
      publish();
    } catch (error) {
      console.error('Error refreshing years:', error);
    }
  }, [publish]);

  const refreshYears = useCallback(async () => {
    await Promise.all([
      absorb('plans', getFertilizerPlans()),
      absorb('income', getIncome()),
      absorb('expenses', getExpenses()),
    ]);
  }, [absorb]);

  useEffect(() => {
    refreshYears();
    // When a page refetches one list, recompute from the fresh data only (never fetch here)
    return onCacheUpdate((key) => {
      if (key in DATE_FIELD) {
        const rows = peek<unknown[]>(key);
        if (rows) absorb(key as YearSource, rows);
      }
    });
  }, [refreshYears, absorb]);

  return (
    <YearFilterContext.Provider
      value={{ period, setPeriod, range, inPeriod, isAllTime: range === null, availableYears, refreshYears }}
    >
      {children}
    </YearFilterContext.Provider>
  );
}

export function useYearFilter() {
  const context = useContext(YearFilterContext);
  if (context === undefined) {
    throw new Error('useYearFilter must be used within a YearFilterProvider');
  }
  return context;
}
