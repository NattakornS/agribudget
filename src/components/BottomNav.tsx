import { useEffect, useState } from "react";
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

// Smooth deceleration for widths/opacity, slight overshoot for the pill "pop".
const EASE_OUT = "ease-[cubic-bezier(0.22,1,0.36,1)]";
const EASE_POP = "ease-[cubic-bezier(0.34,1.56,0.64,1)]";

const BottomNav = () => {
  const { t } = useLanguage();
  const { pendingInvitationCount } = useCropFilter();
  // Only play the ripple on taps, not on the first page load.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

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
                "relative flex h-11 min-w-11 basis-auto items-center justify-center rounded-full px-3 text-sm font-medium",
                "transition-[flex-grow,color] duration-500 motion-reduce:transition-none",
                EASE_OUT,
                isActive
                  ? "grow text-primary-foreground"
                  : "grow-0 text-muted-foreground hover:text-foreground"
              )
            }
          >
            {({ isActive }) => (
              <>
                {/* Pill: shrinks + fades out on the old tab, pops in on the new one */}
                <span
                  aria-hidden
                  className={cn(
                    "absolute inset-0 rounded-full bg-primary shadow-[0_6px_20px_-6px_var(--glow)]",
                    // Tailwind v4 scale-* sets the `scale` property, not `transform`.
                    "transition-[scale,opacity] duration-500 motion-reduce:transition-none",
                    isActive
                      ? cn("scale-100 opacity-100", EASE_POP)
                      : cn("scale-50 opacity-0 duration-300", EASE_OUT)
                  )}
                />
                {/* Ripple ring, mounted (and so played once) when the tab becomes active */}
                {isActive && ready && (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute left-1/2 top-1/2 -ml-6 -mt-6 h-12 w-12 rounded-full border-2 border-primary opacity-0 animate-[nav-ripple_650ms_cubic-bezier(0.22,1,0.36,1)] motion-reduce:hidden"
                  />
                )}

                <span className="relative">
                  <item.icon className="h-5 w-5" />
                  {item.badge > 0 && (
                    <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground ring-2 ring-background">
                      {item.badge}
                    </span>
                  )}
                </span>

                {/* Label: width animates 0 → auto via grid columns, text fades in after */}
                <span
                  className={cn(
                    "relative grid transition-[grid-template-columns] duration-500 motion-reduce:transition-none",
                    EASE_OUT,
                    isActive ? "grid-cols-[1fr]" : "grid-cols-[0fr]"
                  )}
                >
                  <span
                    className={cn(
                      "min-w-0 overflow-hidden whitespace-nowrap transition-opacity motion-reduce:transition-none",
                      isActive ? "opacity-100 delay-150 duration-300" : "opacity-0 duration-150"
                    )}
                  >
                    <span className="block truncate pl-1.5">{item.name}</span>
                  </span>
                </span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
};

export default BottomNav;
