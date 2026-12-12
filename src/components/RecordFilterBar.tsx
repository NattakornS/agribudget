import { Input } from '@/components/ui/input';
import { useLanguage } from '@/contexts/LanguageContext';
import { Search, X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';

interface RecordFilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  children?: ReactNode;
}

/**
 * Sticky search + filter bar. Publishes its height as --filter-h on its parent so
 * sticky month headers below it can sit right underneath.
 */
const RecordFilterBar = ({ search, onSearchChange, children }: RecordFilterBarProps) => {
  const { t } = useLanguage();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    const parent = el?.parentElement;
    if (!el || !parent) return;
    const update = () => parent.style.setProperty('--filter-h', `${el.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className="sticky-under-header sticky z-10 -mx-4 space-y-2 border-b bg-background/95 px-4 py-2 backdrop-blur-sm"
    >
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={t('searchRecords')}
          className="h-9 pl-9 pr-9 [&::-webkit-search-cancel-button]:hidden"
        />
        {search && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-muted"
            aria-label="Clear search"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      {children}
    </div>
  );
};

export default RecordFilterBar;
