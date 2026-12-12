import { cn } from "@/lib/utils";

interface WaveformProps {
  values: number[];
  className?: string;
}

/** Audio-style waveform of recent values; the most recent half is bright. */
const Waveform = ({ values, className }: WaveformProps) => {
  const max = Math.max(...values, 1);
  return (
    <div className={cn("flex h-14 items-center gap-[3px]", className)} aria-hidden>
      {values.map((v, i) => (
        <span
          key={i}
          className={cn(
            "w-[3px] rounded-full",
            i >= values.length / 2 ? "bg-foreground" : "bg-foreground/35"
          )}
          style={{ height: `${Math.max(12, (v / max) * 100)}%` }}
        />
      ))}
    </div>
  );
};

export default Waveform;
