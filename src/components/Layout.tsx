import { useEffect, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { AppSidebar } from "./AppSidebar";
import BottomNav from "./BottomNav";
import CropFilter from "./CropFilter";
import { YearFilter } from "./YearFilter";
import { Sprout } from "lucide-react";

/**
 * Flags the scroll direction on `host` as data-header="shown" | "hidden" (mobile only).
 * It only flips after 24px of travel in one direction; all motion lives in CSS (.app-header in index.css).
 */
const useHeaderDirection = (
  host: React.RefObject<HTMLElement | null>,
  scroller: React.RefObject<HTMLElement | null>,
  enabled: boolean,
  resetKey: string
) => {
  useEffect(() => {
    const hostEl = host.current;
    const el = scroller.current;
    if (!hostEl || !el) return;
    hostEl.dataset.header = "shown";
    if (!enabled) return;

    let last = el.scrollTop;
    let travel = 0;
    const onScroll = () => {
      const y = Math.max(0, el.scrollTop);
      const dy = y - last;
      last = y;
      travel = Math.sign(dy) === Math.sign(travel) ? travel + dy : dy;
      if (y < 60 || travel < -24) hostEl.dataset.header = "shown";
      else if (travel > 24) hostEl.dataset.header = "hidden";
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [host, scroller, enabled, resetKey]);
};

// Tab order of the bottom nav: pages enter from the side of the tab you tapped.
const ROUTE_ORDER = ["/", "/income", "/expenses", "/planner", "/profile"];

const PAGE_ENTER = {
  forward: "slide-in-from-right-8",
  back: "slide-in-from-left-8",
  none: "slide-in-from-bottom-4",
} as const;

const Layout = () => {
  const location = useLocation();
  const isMobile = useIsMobile();
  const mainRef = useRef<HTMLElement>(null);
  const columnRef = useRef<HTMLDivElement>(null);
  useHeaderDirection(columnRef, mainRef, isMobile, location.pathname);
  const showFilters = !["/settings", "/profile", "/crops"].includes(location.pathname);

  // Work out the slide direction when the path changes (React's "adjust state on prop change" pattern).
  const [prevPath, setPrevPath] = useState(location.pathname);
  const [direction, setDirection] = useState<keyof typeof PAGE_ENTER>("none");
  if (location.pathname !== prevPath) {
    const from = ROUTE_ORDER.indexOf(prevPath);
    const to = ROUTE_ORDER.indexOf(location.pathname);
    setPrevPath(location.pathname);
    setDirection(from < 0 || to < 0 ? "none" : to > from ? "forward" : "back");
  }

  // Each page starts at the top instead of inheriting the previous page's scroll.
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [location.pathname]);


  return (
    <SidebarProvider>
      <div className="app-backdrop flex h-screen w-screen">
        {/* Desktop Sidebar */}
        <div className="hidden md:flex">
          <AppSidebar />
        </div>

        {/* Main Content */}
        <div ref={columnRef} className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
          {/* Header: overlays the content on mobile so it can slide away */}
          <header
            className={cn(
              "app-header glass z-30 flex h-[60px] items-center justify-between gap-3 rounded-none border-b px-4",
              "absolute inset-x-0 top-0 md:static"
            )}
          >
            <div className="flex shrink-0 items-center">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 ring-1 ring-primary/30 md:hidden">
                <Sprout className="h-4 w-4 text-primary" />
              </span>
              <div className="hidden md:block">
                <SidebarTrigger />
              </div>
            </div>
            {showFilters && (
              <div className="flex min-w-0 items-center justify-end gap-2">
                <YearFilter />
                <CropFilter />
              </div>
            )}
          </header>

          <main
            ref={mainRef}
            className="flex-1 overflow-x-hidden overflow-y-auto p-4 pb-28 md:pb-6"
          >
            {/* Room for the overlaid mobile header */}
            <div aria-hidden className="h-[60px] md:hidden" />
            {/* Keyed by path so the enter animation replays on every navigation */}
            <div
              key={location.pathname}
              className={cn(
                "animate-in fade-in duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none",
                PAGE_ENTER[direction]
              )}
            >
              <Outlet />
            </div>
          </main>
        </div>

        {/* Mobile Bottom Nav */}
        <div className="md:hidden">
          <BottomNav />
        </div>
      </div>
    </SidebarProvider>
  );
};

export default Layout;
