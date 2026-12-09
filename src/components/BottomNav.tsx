import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Tractor,
  DollarSign,
  Sprout,
  UserRound,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";
import { useCropFilter } from "@/contexts/CropFilterContext";

const BottomNav = () => {
  const { t } = useLanguage();
  const { pendingInvitationCount } = useCropFilter();

  const navItems = [
    { to: "/", name: t("dashboardNav"), icon: LayoutDashboard, badge: 0 },
    { to: "/income", name: t("income"), icon: DollarSign, badge: 0 },
    { to: "/expenses", name: t("expenses"), icon: Tractor, badge: 0 },
    { to: "/planner", name: t("planner"), icon: Sprout, badge: 0 },
    { to: "/profile", name: t("profile"), icon: UserRound, badge: pendingInvitationCount },
  ];

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden"
      aria-label="Main"
    >
      <div className="glass flex w-full max-w-md items-center justify-between gap-1 rounded-full border p-1.5">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            aria-label={item.name}
            className={({ isActive }) =>
              cn(
                "relative flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-medium transition-all",
                isActive
                  ? "flex-1 bg-primary text-primary-foreground shadow-[0_6px_20px_-6px_var(--glow)]"
                  : "text-muted-foreground hover:text-foreground"
              )
            }
          >
            {({ isActive }) => (
              <>
                <span className="relative">
                  <item.icon className="h-5 w-5" />
                  {item.badge > 0 && (
                    <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground ring-2 ring-background">
                      {item.badge}
                    </span>
                  )}
                </span>
                {isActive && <span className="truncate">{item.name}</span>}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
};

export default BottomNav;
