import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { CopilotProvider } from "@/contexts/CopilotContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AppShell } from "@/components/AppShell";
import { Loader2 } from "lucide-react";

const Index = lazy(() => import("./pages/Index"));
const Login = lazy(() => import("./pages/Login"));
const Signup = lazy(() => import("./pages/Signup"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const StockDetail = lazy(() => import("./pages/StockDetail"));
const Chatbot = lazy(() => import("./pages/Chatbot"));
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
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1 } },
});

const Fallback = () => (
  <div className="flex min-h-screen items-center justify-center">
    <Loader2 className="h-6 w-6 animate-spin text-primary" />
  </div>
);

const HomeRoute = () => {
  const { user, loading } = useAuth();
  if (loading) return <Fallback />;
  return user ? <Index /> : <Login />;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <AuthProvider>
        <ThemeProvider>
          <CopilotProvider>
            <TooltipProvider>
              <Toaster />
              <Sonner position="bottom-right" />
              <AppShell>
                <Suspense fallback={<Fallback />}>
                  <Routes>
                    <Route path="/" element={<HomeRoute />} />
                    <Route path="/overview" element={<Index />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/signup" element={<Signup />} />
                    <Route path="/forgot-password" element={<ForgotPassword />} />
                    <Route path="/reset-password" element={<ResetPassword />} />
                    <Route path="/stock/:symbol" element={<StockDetail />} />
                    <Route path="/chatbot" element={<Chatbot />} />
                    <Route path="/health" element={<Health />} />
                    <Route path="/portfolio" element={<ProtectedRoute><Portfolio /></ProtectedRoute>} />
                    <Route path="/watchlist" element={<ProtectedRoute><Watchlist /></ProtectedRoute>} />
                    <Route path="/learn" element={<Learn />} />
                    <Route path="/news" element={<NewsTerminal />} />
                    <Route path="/technicals" element={<Technicals />} />
                    <Route path="/quant" element={<QuantLab />} />
                    <Route path="/advanced" element={<AdvancedPlatform />} />
                    <Route path="/compare" element={<Compare />} />
                    <Route path="/sectors" element={<Sectors />} />
                    <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Suspense>
              </AppShell>
            </TooltipProvider>
          </CopilotProvider>
        </ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
  </QueryClientProvider>
);

export default App;
