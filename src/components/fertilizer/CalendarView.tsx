import { useMemo, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import type { FertilizerPlan, PlanStatus } from "@/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";

interface CalendarViewProps {
  plans: FertilizerPlan[];
  initialMonth?: Date;
  onPlanClick: (plan: FertilizerPlan) => void;
  onAddPlan: (date: string) => void;
  renderPlanItem: (plan: FertilizerPlan) => ReactNode;
}

const statusDot: Record<PlanStatus, string> = {
  plan: "bg-gray-500",
  doing: "bg-blue-500",
  complete: "bg-green-500",
};

const statusChip: Record<PlanStatus, string> = {
  plan: "bg-gray-500/15 text-gray-700 dark:text-gray-300",
  doing: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  complete: "bg-green-500/15 text-green-700 dark:text-green-300",
};

const pad = (n: number) => String(n).padStart(2, "0");
const toKey = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const MAX_CHIPS = 2;

export const CalendarView = ({
  plans,
  initialMonth,
  onPlanClick,
  onAddPlan,
  renderPlanItem,
}: CalendarViewProps) => {
  const { t, language } = useLanguage();
  const locale = language === "th" ? "th-TH" : "en-US";
  const todayKey = toKey(new Date());

  const [month, setMonth] = useState(() => {
    const base = initialMonth ?? new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const plansByDay = useMemo(() => {
    const map = new Map<string, FertilizerPlan[]>();
    for (const plan of plans) {
      const key = plan.plan_date.slice(0, 10);
      const list = map.get(key);
      if (list) list.push(plan);
      else map.set(key, [plan]);
    }
    return map;
  }, [plans]);

  // 6 weeks starting on Sunday, so the grid height never jumps
  const days = useMemo(() => {
    const start = new Date(month);
    start.setDate(1 - start.getDay());
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [month]);

  const weekdays = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(locale, { weekday: "short" });
    // 2023-01-01 was a Sunday
    return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2023, 0, 1 + i)));
  }, [locale]);

  const monthLabel = month.toLocaleDateString(locale, {
    month: "long",
    year: "numeric",
  });

  const shiftMonth = (delta: number) => {
    setMonth((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1));
    setSelectedKey(null);
  };

  const goToday = () => {
    const now = new Date();
    setMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedKey(todayKey);
  };

  const selectedPlans = selectedKey ? plansByDay.get(selectedKey) ?? [] : [];
  const selectedLabel = selectedKey
    ? new Date(`${selectedKey}T00:00:00`).toLocaleDateString(locale, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";

  return (
    <div className="space-y-4">
      <Card className="p-2 sm:p-4 gap-2">
        {/* Month navigation */}
        <div className="flex items-center justify-between gap-2 pb-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => shiftMonth(-1)}
            aria-label={t("calendar.previousMonth")}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-semibold">{monthLabel}</h2>
            <Button variant="outline" size="sm" onClick={goToday}>
              {t("calendar.today")}
            </Button>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => shiftMonth(1)}
            aria-label={t("calendar.nextMonth")}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {/* Weekday header */}
        <div className="grid grid-cols-7 text-center text-xs font-medium text-muted-foreground">
          {weekdays.map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>

        {/* Day grid */}
        <div className="grid grid-cols-7 gap-px rounded-md overflow-hidden bg-border border">
          {days.map((day) => {
            const key = toKey(day);
            const dayPlans = plansByDay.get(key) ?? [];
            const inMonth = day.getMonth() === month.getMonth();
            const isToday = key === todayKey;
            const isSelected = key === selectedKey;

            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedKey(isSelected ? null : key)}
                aria-pressed={isSelected}
                aria-label={`${day.toLocaleDateString(locale)}${
                  dayPlans.length ? `, ${dayPlans.length} ${t("plans")}` : ""
                }`}
                className={cn(
                  "min-h-14 sm:min-h-24 p-1 text-left align-top flex flex-col gap-1 transition-colors",
                  inMonth ? "bg-card" : "bg-muted/50 text-muted-foreground",
                  "hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                  isSelected && "bg-accent"
                )}
              >
                <span
                  className={cn(
                    "text-xs sm:text-sm w-6 h-6 flex items-center justify-center rounded-full",
                    isToday && "bg-primary text-primary-foreground font-semibold"
                  )}
                >
                  {day.getDate()}
                </span>

                {/* Mobile: status dots */}
                {dayPlans.length > 0 && (
                  <div className="flex flex-wrap gap-0.5 sm:hidden">
                    {dayPlans.slice(0, 4).map((p) => (
                      <span
                        key={p.id}
                        className={cn("h-1.5 w-1.5 rounded-full", statusDot[p.status])}
                      />
                    ))}
                  </div>
                )}

                {/* Desktop: plan chips */}
                <div className="hidden sm:flex flex-col gap-0.5 w-full">
                  {dayPlans.slice(0, MAX_CHIPS).map((p) => (
                    <span
                      key={p.id}
                      role="link"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.stopPropagation();
                        onPlanClick(p);
                      }}
                      className={cn(
                        "truncate rounded px-1 py-0.5 text-[11px] leading-tight cursor-pointer hover:opacity-80",
                        statusChip[p.status]
                      )}
                      title={p.fertilizer_type || t("fertilizerPlanner.defaultTitle")}
                    >
                      {p.fertilizer_type || t("fertilizerPlanner.defaultTitle")}
                    </span>
                  ))}
                  {dayPlans.length > MAX_CHIPS && (
                    <span className="text-[11px] text-muted-foreground px-1">
                      +{dayPlans.length - MAX_CHIPS} {t("calendar.more")}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Selected day details */}
      {selectedKey && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold">{selectedLabel}</h3>
            <Button size="sm" variant="outline" onClick={() => onAddPlan(selectedKey)}>
              <Plus className="h-4 w-4 mr-1" />
              {t("calendar.addOnDay")}
            </Button>
          </div>
          {selectedPlans.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("calendar.noPlansOnDay")}</p>
          ) : (
            selectedPlans.map((plan) => (
              <Card
                key={plan.id}
                className="p-4 cursor-pointer hover:bg-accent/50 transition-colors"
                onClick={() => onPlanClick(plan)}
              >
                {renderPlanItem(plan)}
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
};
