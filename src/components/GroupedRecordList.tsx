import { Card } from '@/components/ui/card';
import { useLanguage } from '@/contexts/LanguageContext';
import { formatBaht } from '@/lib/quickDefaults';
import { cn, toLocalISODate } from '@/lib/utils';
import { useMemo, type ReactNode } from 'react';

interface GroupedRecordListProps<T extends { id: string }> {
  records: T[];
  /** YYYY-MM-DD (a time part is ignored) */
  getDate: (record: T) => string;
  getAmount: (record: T) => number;
  /** Sign and colour of the month totals, e.g. income "+" green, expenses "−" red */
  totalPrefix: string;
  totalClassName: string;
  onRecordClick: (record: T) => void;
  renderItem: (record: T) => ReactNode;
  emptyText: string;
}

const parseLocal = (iso: string) => {
  const [y, m, d] = iso.split('T')[0].split('-').map(Number);
  return new Date(y, m - 1, d);
};

/**
 * Records grouped into months (newest first) with a sticky header and month total, each
 * card led by a big day number so people can scan for "around the 10th".
 */
const GroupedRecordList = <T extends { id: string }>({
  records,
  getDate,
  getAmount,
  totalPrefix,
  totalClassName,
  onRecordClick,
  renderItem,
  emptyText,
}: GroupedRecordListProps<T>) => {
  const { t, language } = useLanguage();
  const locale = language === 'th' ? 'th-TH' : 'en-GB';

  const groups = useMemo(() => {
    const sorted = [...records].sort((a, b) => getDate(b).localeCompare(getDate(a)));
    const byMonth = new Map<string, T[]>();
    for (const record of sorted) {
      const key = getDate(record).slice(0, 7);
      byMonth.set(key, [...(byMonth.get(key) ?? []), record]);
    }
    return [...byMonth.entries()].map(([key, items]) => ({
      key,
      items,
      total: items.reduce((sum, r) => sum + (Number(getAmount(r)) || 0), 0),
    }));
  }, [records, getDate, getAmount]);

  if (records.length === 0) {
    return <p className="py-8 text-center text-muted-foreground">{emptyText}</p>;
  }

  const today = toLocalISODate(new Date());
  const yesterday = toLocalISODate(new Date(Date.now() - 86_400_000));

  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <section key={group.key}>
          <header
            className="sticky z-[5] -mx-4 mb-2 flex items-baseline justify-between bg-background/95 px-4 py-1.5 backdrop-blur-sm"
            style={{ top: 'calc(var(--header-h) - 1rem + var(--filter-h, 0px))' }}
          >
            <h2 className="text-sm font-semibold">
              {parseLocal(`${group.key}-01`).toLocaleDateString(locale, { month: 'long', year: 'numeric' })}
              <span className="ml-2 font-normal text-muted-foreground">{group.items.length}</span>
            </h2>
            <span className={cn('text-sm font-semibold tabular-nums', totalClassName)}>
              {totalPrefix}฿{formatBaht(group.total)}
            </span>
          </header>

          <div className="grid gap-2 lg:grid-cols-2 lg:gap-3 2xl:grid-cols-3">
            {group.items.map((record) => {
              const iso = getDate(record).split('T')[0];
              const date = parseLocal(iso);
              const relative = iso === today ? t('quick.today') : iso === yesterday ? t('yesterday') : null;
              return (
                <Card
                  key={record.id}
                  className="cursor-pointer gap-0 overflow-hidden py-0 transition-all duration-200 hover:border-primary/20 hover:shadow-md"
                  onClick={() => onRecordClick(record)}
                >
                  <div className="flex items-stretch">
                    <div
                      className={cn(
                        'flex w-14 shrink-0 flex-col items-center justify-center border-r bg-muted/40 py-2',
                        relative && 'bg-primary/10 text-primary',
                      )}
                    >
                      <span className="text-xl font-semibold leading-none tabular-nums">{date.getDate()}</span>
                      <span className="mt-1 text-[10px] uppercase leading-none text-muted-foreground">
                        {relative ?? date.toLocaleDateString(locale, { weekday: 'short' })}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1 px-3 py-2.5">{renderItem(record)}</div>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
};

export default GroupedRecordList;
