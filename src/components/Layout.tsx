import { Outlet, useLocation } from "react-router-dom";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import BottomNav from "./BottomNav";
import CropFilter from "./CropFilter";
import { YearFilter } from "./YearFilter";
import { Sprout } from "lucide-react";

const Layout = () => {
  const location = useLocation();
  return (
    <SidebarProvider>
      <div className="app-backdrop flex h-screen w-screen">
        {/* Desktop Sidebar */}
        <div className="hidden md:flex">
          <AppSidebar />
        </div>

        {/* Main Content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Header with crop filter */}
          <div className="glass sticky top-0 z-20 px-4 py-3 h-[60px] border-b rounded-none">
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                {/* Mobile sidebar trigger */}
                <div className="visible md:hidden flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 ring-1 ring-primary/30">
                    <Sprout className="h-4 w-4 text-primary" />
                  </span>
                  {/* <h2 className="text-xl font-bold text-foreground">
                    AgriBudget
                  </h2> */}
                </div>
                <div className="invisible md:visible">
                  <SidebarTrigger />
                </div>
                
                {/* <div className="text-md font-semibold md:hidden">AgriBudget</div> */}
                {/* Desktop title */}
                <div className="hidden md:block">
                  {/* <h1 className="text-lg font-semibold text-foreground">Farm Management</h1> */}
                </div>
              </div>
              {!["/settings", "/profile"].includes(location.pathname) && (
                <div className="flex items-center gap-4">
                  <YearFilter />
                  <CropFilter />
                </div>
              )}
            </div>
          </div>

          <main className="flex-1 overflow-x-hidden overflow-y-auto p-4 pb-28 md:pb-6">
            <Outlet />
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
