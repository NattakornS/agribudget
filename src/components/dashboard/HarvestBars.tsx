import { cn } from "@/lib/utils";

export interface MonthBar {
  label: string;
  value: number;
}

interface HarvestBarsProps {
  bars: MonthBar[];
  average: number;
  averageLabel: string;
  className?: string;
}

/** Monthly bars on hatched tracks with a dashed average line. */
const HarvestBars = ({ bars, average, averageLabel, className }: HarvestBarsProps) => {
  const max = Math.max(average, ...bars.map((b) => b.value), 1);
  const avgPct = (average / max) * 100;
  return (
    <div className={cn("space-y-2", className)}>
      <div className="relative h-32">
        {average > 0 && (
          <div
            className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-foreground/40"
            style={{ bottom: `${avgPct}%` }}
          >
            <span className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-background/70 px-2 text-[10px] text-muted-foreground backdrop-blur">
              {averageLabel}
            </span>
          </div>
        )}
        <div className="flex h-full items-end gap-1.5">
          {bars.map((b, i) => (
            <div
              key={i}
              className="relative flex h-full flex-1 items-end overflow-hidden rounded-md bg-[repeating-linear-gradient(135deg,var(--border)_0_2px,transparent_2px_7px)]"
              title={`${b.label}: ${b.value.toLocaleString("en-US")}`}
            >
              <div
                className="w-full rounded-t-md border-t-2 border-primary bg-gradient-to-b from-primary/80 to-primary/10"
                style={{ height: `${(b.value / max) * 100}%` }}
              />
            </div>
          ))}
        </div>
      </div>
      <div className="flex gap-1.5">
        {bars.map((b, i) => (
          <span key={i} className="flex-1 text-center text-[11px] text-muted-foreground">
            {b.label}
          </span>
        ))}
      </div>
    </div>
  );
};

export default HarvestBars;
