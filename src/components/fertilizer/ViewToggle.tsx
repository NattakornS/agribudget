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
          className="w-full justify-start"
          aria-pressed={view === value}
        >
          <Icon className="h-4 w-4 mr-2" />
          {t(labelKey)}
        </Button>
      ))}
    </div>
  );
};
