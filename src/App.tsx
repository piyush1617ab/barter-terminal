import { Component, lazy, Suspense, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { ExperienceModeProvider } from "@/contexts/ExperienceModeContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AppShell } from "@/components/AppShell";
import { Loader2 } from "lucide-react";

function lazyWithRetry<T extends { default: React.ComponentType<unknown> }>(
  importer: () => Promise<T>
) {
  return lazy(async () => {
    try {
      const mod = await importer();
      sessionStorage.removeItem("barter_chunk_reloaded");
      return mod;
    } catch (err) {
      if (!sessionStorage.getItem("barter_chunk_reloaded")) {
        sessionStorage.setItem("barter_chunk_reloaded", "1");
        window.location.reload();
      }
      throw err;
    }
  });
}

const Index = lazyWithRetry(() => import("./pages/Index"));
const Login = lazyWithRetry(() => import("./pages/Login"));
const Signup = lazyWithRetry(() => import("./pages/Signup"));
const ForgotPassword = lazyWithRetry(() => import("./pages/ForgotPassword"));
const ResetPassword = lazyWithRetry(() => import("./pages/ResetPassword"));
const StockDetail = lazyWithRetry(() => import("./pages/StockDetail"));
const Health = lazyWithRetry(() => import("./pages/Health"));
const Learn = lazyWithRetry(() => import("./pages/Learn"));
const Sectors = lazyWithRetry(() => import("./pages/Sectors"));
const Compare = lazyWithRetry(() => import("./pages/Compare"));
const Portfolio = lazyWithRetry(() => import("./pages/Portfolio"));
const Watchlist = lazyWithRetry(() => import("./pages/Watchlist"));
const Profile = lazyWithRetry(() => import("./pages/Profile"));
const NewsTerminal = lazyWithRetry(() => import("./pages/NewsTerminal"));
const Technicals = lazyWithRetry(() => import("./pages/Technicals"));
const QuantLab = lazyWithRetry(() => import("./pages/QuantLab"));
const AdvancedPlatform = lazyWithRetry(() => import("./pages/AdvancedPlatform"));
const Simulator = lazyWithRetry(() => import("./pages/Simulator"));
const Landing = lazyWithRetry(() => import("./pages/Landing"));
const InfoPages = lazyWithRetry(() => import("./pages/InfoPages"));
const NotFound = lazyWithRetry(() => import("./pages/NotFound"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 60_000,
    },
  },
});

class AppErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; message: string }> {
  state = { hasError: false, message: "" };
  static getDerivedStateFromError(err: Error) {
    return { hasError: true, message: err?.message || "Unexpected rendering error" };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto max-w-md py-16 px-4 text-center space-y-3">
          <h2 className="text-base font-semibold">Something went wrong</h2>
          <p className="text-xs text-muted-foreground">{this.state.message}</p>
          <button
            onClick={() => window.location.reload()}
            className="rounded bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground"
          >
            Reload Barter
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const Fallback = () => (
  <div className="flex min-h-[60vh] items-center justify-center">
    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
  </div>
);

const AppRoutes = () => {
  const { pathname } = useLocation();
  const isPublicLanding = pathname === "/" || pathname === "/about";

  const routes = (
    <AppErrorBoundary>
      <Suspense fallback={<Fallback />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/about" element={<Landing />} />
          <Route path="/home" element={<Index />} />
          <Route path="/dashboard" element={<Index />} />
          <Route path="/overview" element={<Index />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/stock/:symbol" element={<StockDetail />} />
          <Route path="/health" element={<Health />} />
          <Route path="/portfolio" element={<Portfolio />} />
          <Route path="/plan" element={<Simulator />} />
          <Route path="/simulator" element={<Simulator />} />
          <Route path="/help" element={<InfoPages />} />
          <Route path="/privacy" element={<InfoPages />} />
          <Route path="/terms" element={<InfoPages />} />
          <Route path="/disclosures" element={<InfoPages />} />
          <Route path="/watchlist" element={<ProtectedRoute><Watchlist /></ProtectedRoute>} />
          <Route path="/learn" element={<Learn />} />
          <Route path="/news" element={<NewsTerminal />} />
          <Route path="/technicals" element={<Technicals />} />
          <Route path="/quant" element={<QuantLab />} />
          <Route path="/advanced" element={<AdvancedPlatform />} />
          <Route path="/compare" element={<Compare />} />
          <Route path="/explore" element={<Sectors />} />
          <Route path="/sectors" element={<Sectors />} />
          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </AppErrorBoundary>
  );

  return isPublicLanding ? routes : <AppShell>{routes}</AppShell>;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <AuthProvider>
        <ThemeProvider>
          <ExperienceModeProvider>
            <TooltipProvider>
              <Toaster />
              <Sonner position="bottom-right" />
              <AppRoutes />
            </TooltipProvider>
          </ExperienceModeProvider>
        </ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
  </QueryClientProvider>
);

export default App;
