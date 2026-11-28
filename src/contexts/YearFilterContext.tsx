import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { supabase } from '@/lib/supabaseClient';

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

  const refreshYears = useCallback(async () => {
    try {
      const yearSet = new Set<number>();
      for (let year = 2020; year <= currentYear; year++) {
        yearSet.add(year);
      }

      const [plannerRes, incomeRes, expenseRes] = await Promise.all([
        supabase.from('fertilize_planner').select('plan_date'),
        supabase.from('income').select('income_date'),
        supabase.from('expenses').select('expense_date'),
      ]);

      const addDates = (rows: Record<string, string | null>[] | null, key: string) => {
        if (!rows) return;
        for (const row of rows) {
          const val = row[key];
          if (!val) continue;
          const year = new Date(val).getFullYear();
          if (Number.isFinite(year)) {
            yearSet.add(year);
          }
        }
      };

      if (!plannerRes.error) addDates(plannerRes.data, 'plan_date');
      if (!incomeRes.error) addDates(incomeRes.data, 'income_date');
      if (!expenseRes.error) addDates(expenseRes.data, 'expense_date');

      const sortedYears = Array.from(yearSet).sort((a, b) => a - b);
      setAvailableYears([0, ...sortedYears]);
    } catch (error) {
      console.error('Error refreshing years:', error);
    }
  }, [currentYear]);

  useEffect(() => {
    refreshYears();
  }, [refreshYears]);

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
