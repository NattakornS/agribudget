import { RECENT_PERIODS, periodLabel, useYearFilter } from '@/contexts/YearFilterContext';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Calendar } from 'lucide-react';

export function YearFilter() {
  const { t } = useLanguage();
  const { period, setPeriod, availableYears } = useYearFilter();

  return (
    <Select value={period} onValueChange={setPeriod}>
      <SelectTrigger
        aria-label={t('period.label')}
        className="glass h-9 min-w-0 max-w-[11rem] shrink gap-1.5 rounded-full border !px-3 text-sm shadow-none [&>span]:truncate"
      >
        <Calendar className="h-4 w-4 shrink-0 text-primary" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end">
        <SelectGroup>
          <SelectLabel>{t('period.recent')}</SelectLabel>
          {RECENT_PERIODS.map((p) => (
            <SelectItem key={p} value={p}>
              {periodLabel(p, t)}
            </SelectItem>
          ))}
        </SelectGroup>
        <SelectSeparator />
        <SelectGroup>
          <SelectLabel>{t('period.years')}</SelectLabel>
          {availableYears.map((year) => (
            <SelectItem key={year} value={String(year)}>
              {year}
            </SelectItem>
          ))}
        </SelectGroup>
        <SelectSeparator />
        <SelectItem value="all">{periodLabel('all', t)}</SelectItem>
      </SelectContent>
    </Select>
  );
}
