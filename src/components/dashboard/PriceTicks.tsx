import { cn } from "@/lib/utils";

interface PriceTicksProps {
  values: number[];
  className?: string;
}

/** Vertical tick bars: each sale's price as a thin bar with an amber cap. */
const PriceTicks = ({ values, className }: PriceTicksProps) => {
  if (values.length === 0) {
    return <div className={cn("h-24", className)} />;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  return (
    <div className={cn("flex h-24 items-end justify-between gap-1", className)} aria-hidden>
      {values.map((v, i) => {
        const h = 30 + ((v - min) / span) * 70; // keep a visible floor
        const isLast = i === values.length - 1;
        return (
          <div key={i} className="relative flex h-full w-1.5 items-end justify-center">
            <div className="absolute inset-x-0 bottom-0 top-0 rounded-full bg-foreground/[0.06]" />
            <div
              className={cn(
                "relative w-[3px] rounded-full",
                isLast ? "bg-primary" : "bg-foreground/80"
              )}
              style={{ height: `${h}%` }}
            >
              <span
                className={cn(
                  "absolute -top-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-primary",
                  isLast && "shadow-[0_0_10px_2px_var(--glow)]"
                )}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default PriceTicks;
