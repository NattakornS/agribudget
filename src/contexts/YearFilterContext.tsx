import { createContext, useContext, useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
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

interface YearFilterContextType {
  selectedYear: number;
  setSelectedYear: (year: number) => void;
  availableYears: number[];
  refreshYears: () => Promise<void>;
  isAllYears: boolean;
}

const YearFilterContext = createContext<YearFilterContextType | undefined>(undefined);

interface YearFilterProviderProps {
  children: ReactNode;
}

export function YearFilterProvider({ children }: YearFilterProviderProps) {
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [availableYears, setAvailableYears] = useState<number[]>([currentYear]);
  const isAllYears = selectedYear === 0;

  // Years are derived from the same cached lists the pages use, so this costs no extra
  // requests (it used to download every date row of three tables on its own).
  const yearsBySource = useRef(new Map<YearSource, Set<number>>());

  const publish = useCallback(() => {
    const yearSet = new Set<number>();
    for (let year = 2020; year <= currentYear; year++) yearSet.add(year);
    yearsBySource.current.forEach((ys) => ys.forEach((y) => yearSet.add(y)));
    setAvailableYears([0, ...Array.from(yearSet).sort((a, b) => a - b)]);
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
    <YearFilterContext.Provider value={{ selectedYear, setSelectedYear, availableYears, refreshYears, isAllYears }}>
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
