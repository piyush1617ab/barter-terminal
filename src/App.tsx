import { Component, lazy, Suspense, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AppShell } from "@/components/AppShell";
import { Loader2 } from "lucide-react";

const Index = lazy(() => import("./pages/Index"));
const Login = lazy(() => import("./pages/Login"));
const Signup = lazy(() => import("./pages/Signup"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const StockDetail = lazy(() => import("./pages/StockDetail"));
const Health = lazy(() => import("./pages/Health"));
const Learn = lazy(() => import("./pages/Learn"));
const Sectors = lazy(() => import("./pages/Sectors"));
const Compare = lazy(() => import("./pages/Compare"));
const Portfolio = lazy(() => import("./pages/Portfolio"));
const Watchlist = lazy(() => import("./pages/Watchlist"));
const Profile = lazy(() => import("./pages/Profile"));
const NewsTerminal = lazy(() => import("./pages/NewsTerminal"));
const Technicals = lazy(() => import("./pages/Technicals"));
const QuantLab = lazy(() => import("./pages/QuantLab"));
const AdvancedPlatform = lazy(() => import("./pages/AdvancedPlatform"));
const Simulator = lazy(() => import("./pages/Simulator"));
const Landing = lazy(() => import("./pages/Landing"));
const InfoPages = lazy(() => import("./pages/InfoPages"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1 } },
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

const App = () => (
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <AuthProvider>
        <ThemeProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner position="bottom-right" />
            <AppShell>
              <AppErrorBoundary>
                <Suspense fallback={<Fallback />}>
                <Routes>
                  <Route path="/" element={<Landing />} />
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
                  <Route path="/about" element={<Landing />} />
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
            </AppShell>
          </TooltipProvider>
        </ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
  </QueryClientProvider>
);

export default App;
