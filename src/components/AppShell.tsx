import { useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  TrendingUp,
  Bookmark,
  Newspaper,
  Scale,
  BarChart2,
  SlidersHorizontal,
  FlaskConical,
  PieChart,
  BookOpen,
  User,
  Bell,
  Sun,
  Moon,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  Briefcase,
  Compass,
  Calculator,
  Info,
} from "lucide-react";
import { BRAND, getIndianMarketSession } from "@/config/brand";
import { SearchBar } from "@/components/SearchBar";
import { CommandPalette } from "@/components/CommandPalette";
import { BarterLogo } from "@/components/BarterLogo";
import { ExperienceModeToggle } from "@/components/ExperienceModeToggle";
import { useAuth } from "@/contexts/AuthContext";
import { useExperienceMode } from "@/contexts/ExperienceModeContext";
import { useTheme } from "@/contexts/ThemeContext";
import { useAlerts } from "@/hooks/useAlerts";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface NavGroup {
  title: string;
  items: { label: string; to: string; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "MENU",
    items: [
      { label: "Home", to: "/home", icon: LayoutDashboard },
      { label: "Discover", to: "/explore", icon: Compass },
      { label: "Portfolio", to: "/portfolio", icon: Briefcase },
      { label: "Plan", to: "/plan", icon: Calculator },
      { label: "Learn", to: "/learn", icon: BookOpen },
    ],
  },
  {
    title: "RESEARCH LAB",
    items: [
      { label: "Watchlist", to: "/watchlist", icon: Bookmark },
      { label: "Comparison", to: "/compare", icon: Scale },
      { label: "Technicals", to: "/technicals", icon: SlidersHorizontal },
      { label: "Backtesting", to: "/quant", icon: FlaskConical },
      { label: "Portfolio Opt", to: "/advanced", icon: PieChart },
      { label: "Market News", to: "/news", icon: Newspaper },
      { label: "Help & FAQ", to: "/help", icon: Info },
    ],
  },
];

const MOBILE_NAV = [
  { label: "Home", to: "/home", icon: LayoutDashboard },
  { label: "Discover", to: "/explore", icon: Compass },
  { label: "Portfolio", to: "/portfolio", icon: Briefcase },
  { label: "Plan", to: "/plan", icon: Calculator },
  { label: "Learn", to: "/learn", icon: BookOpen },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { isGuided } = useExperienceMode();
  const { theme, toggle: toggleTheme } = useTheme();
  const { alerts } = useAlerts();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);

  const session = getIndianMarketSession();
  const triggeredCount = alerts.filter((a) => a.triggered).length;
  const userInitial = (user?.user_metadata?.name?.[0] || user?.email?.[0] || "U").toUpperCase();

  const isActive = (to: string) => {
    const base = to.split("?")[0];
    if (base === "/home") return pathname === "/home" || pathname === "/overview" || pathname === "/dashboard";
    if (base === "/explore") return pathname === "/explore" || pathname === "/sectors";
    if (base === "/plan") return pathname === "/plan" || pathname === "/simulator";
    return pathname === base || (base.startsWith("/stock") && pathname.startsWith("/stock"));
  };

  const SidebarContent = ({ isMobile = false }: { isMobile?: boolean }) => (
    <div className="flex h-full flex-col justify-between py-3">
      <div className="space-y-5 px-2.5">
        {/* Brand row */}
        <div className="flex items-center justify-between px-2">
          <BarterLogo to="/" compact={collapsed && !isMobile} />
          {!isMobile && (
            <button
              onClick={() => setCollapsed((v) => !v)}
              className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label="Toggle sidebar"
            >
              {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
          )}
          {isMobile && (
            <button
              onClick={() => setMobileOpen(false)}
              className="rounded p-1 text-muted-foreground hover:bg-accent"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Navigation Groups */}
        <nav className="space-y-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              {(!collapsed || isMobile) && (
                <div className="mb-1.5 px-2 text-[10px] font-semibold tracking-wider text-muted-foreground">
                  {group.title === "RESEARCH LAB" && isGuided ? "ADVANCED TOOLS" : group.title}
                </div>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isActive(item.to);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => isMobile && setMobileOpen(false)}
                      title={collapsed && !isMobile ? item.label : undefined}
                      className={`flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] transition ${
                        active
                          ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                          : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                      }`}
                    >
                      <item.icon className="h-4 w-4 shrink-0" />
                      {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom account link */}
      <div className="border-t border-sidebar-border px-2.5 pt-3 space-y-2">
        {(!collapsed || isMobile) && (
          <div className="px-1 sm:hidden">
            <ExperienceModeToggle compact />
          </div>
        )}
        <Link
          to={user ? "/profile" : "/login"}
          onClick={() => isMobile && setMobileOpen(false)}
          className="flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
        >
          <User className="h-4 w-4 shrink-0" />
          {(!collapsed || isMobile) && (
            <span className="truncate">{user ? user.email : "Sign in"}</span>
          )}
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Persistent Sidebar */}
      <aside
        className={`hidden md:flex shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-all duration-150 ${
          collapsed ? "w-14" : "w-56"
        }`}
      >
        <div className="sticky top-0 h-screen overflow-y-auto">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="w-64 border-r border-sidebar-border bg-sidebar">
            <SidebarContent isMobile />
          </div>
          <div className="flex-1 bg-black/50" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Slim Top Header */}
        <header className="sticky top-0 z-30 flex h-12 items-center justify-between gap-3 border-b border-border bg-background/95 px-3 lg:px-5 backdrop-blur">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded p-1.5 text-muted-foreground hover:bg-accent md:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="w-full max-w-md">
              <SearchBar size="compact" placeholder="Search NSE, BSE or US tickers..." />
            </div>

            <button
              onClick={() => setCmdOpen(true)}
              className="hidden lg:inline-flex items-center gap-1.5 rounded border border-border bg-card px-2 py-1 text-[11px] font-mono text-muted-foreground hover:text-foreground"
              title="Open Command Palette"
            >
              <span>Ctrl K</span>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <ExperienceModeToggle compact />
            </div>
            {/* Market Session Status */}
            <div
              className="hidden sm:flex items-center gap-1.5 rounded border border-border bg-card px-2.5 py-1 text-[11px] font-mono"
              title={session.detail}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  session.isOpen ? "bg-emerald-500" : "bg-muted-foreground"
                }`}
              />
              <span className="text-muted-foreground">{session.label}</span>
            </div>

            {/* Notifications / Alerts */}
            <Link
              to="/watchlist"
              className="relative rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label="Price alerts"
              title="Watchlist & Alerts"
            >
              <Bell className="h-4 w-4" />
              {triggeredCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
                  {triggeredCount}
                </span>
              )}
            </Link>

            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Account */}
            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex h-7 w-7 items-center justify-center rounded border border-border bg-card text-xs font-semibold hover:bg-accent">
                    {userInitial}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <div className="px-2 py-1.5 text-xs text-muted-foreground truncate">{user.email}</div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => navigate("/portfolio")}>Portfolio</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate("/watchlist")}>Watchlist</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate("/profile")}>Profile</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => signOut().then(() => navigate("/"))}
                    className="text-destructive"
                  >
                    <LogOut className="mr-2 h-3.5 w-3.5" /> Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Link
                to="/login"
                className="rounded border border-border bg-card px-2.5 py-1 text-xs font-medium hover:bg-accent"
              >
                Sign in
              </Link>
            )}
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 px-4 py-5 pb-20 md:pb-6 lg:px-6">{children}</main>

        {/* Restrained Footer */}
        <footer className="border-t border-border px-4 py-3 pb-20 md:pb-3 text-[11px] text-muted-foreground lg:px-6 flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong className="text-foreground">{BRAND.wordmark}</strong>: {BRAND.tagline}
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <Link to="/help" className="hover:text-foreground">Help &amp; FAQ</Link>
            <Link to="/disclosures" className="hover:text-foreground">Disclosures</Link>
            <Link to="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link to="/terms" className="hover:text-foreground">Terms</Link>
          </div>
        </footer>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 grid grid-cols-5 border-t border-border bg-background/95 backdrop-blur-sm"
      >
        {MOBILE_NAV.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-medium transition ${
                active ? "text-primary" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <CommandPalette open={cmdOpen} onOpenChange={setCmdOpen} />
    </div>
  );
}
