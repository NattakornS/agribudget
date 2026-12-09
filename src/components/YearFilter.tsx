import { useYearFilter } from '@/contexts/YearFilterContext';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Calendar } from 'lucide-react';

export function YearFilter() {
  const { t } = useLanguage();
  const { selectedYear, setSelectedYear, availableYears } = useYearFilter();

  return (
    <Select
      value={selectedYear.toString()}
      onValueChange={(value) => setSelectedYear(parseInt(value))}
    >
      <SelectTrigger
        aria-label={t('year')}
        className="glass h-9 shrink-0 gap-1.5 rounded-full border !px-3 text-sm shadow-none"
      >
        <Calendar className="h-4 w-4 shrink-0 text-primary" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end">
        {availableYears.map((year) => (
          <SelectItem key={year} value={year.toString()}>
            {year === 0 ? t('cropsPage.allYears') : year}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
