import { cn } from "@/lib/utils";

interface DotNumberProps {
  value: string;
  unit?: string;
  className?: string;
  unitClassName?: string;
}

/** Large dot-matrix numeral with an optional small unit, as in the reference design. */
const DotNumber = ({ value, unit, className, unitClassName }: DotNumberProps) => (
  <span className="inline-flex items-baseline gap-2">
    <span className={cn("font-dot leading-none", className)}>{value}</span>
    {unit && (
      <span className={cn("text-sm font-normal text-muted-foreground", unitClassName)}>{unit}</span>
    )}
  </span>
);

export default DotNumber;
