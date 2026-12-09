import { Button } from "@/components/ui/button";
import { LayoutList, Kanban, CalendarDays } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

export type PlannerView = "list" | "kanban" | "calendar";

interface ViewToggleProps {
  view: PlannerView;
  onViewChange: (view: PlannerView) => void;
}

const options = [
  { value: "list", icon: LayoutList, labelKey: "views.list" },
  { value: "kanban", icon: Kanban, labelKey: "views.kanban" },
  { value: "calendar", icon: CalendarDays, labelKey: "views.calendar" },
] as const;

export const ViewToggle = ({ view, onViewChange }: ViewToggleProps) => {
  const { t } = useLanguage();
  return (
    <div className="grid items-center bg-secondary rounded-md">
      {options.map(({ value, icon: Icon, labelKey }) => (
        <Button
          key={value}
          variant={view === value ? "default" : "ghost"}
          size="sm"
          onClick={() => onViewChange(value)}
          className="w-full justify-center px-2 sm:justify-start sm:px-3"
          aria-pressed={view === value}
          aria-label={t(labelKey)}
          title={t(labelKey)}
        >
          <Icon className="h-4 w-4 sm:mr-2" />
          <span className="hidden sm:inline">{t(labelKey)}</span>
        </Button>
      ))}
    </div>
  );
};
