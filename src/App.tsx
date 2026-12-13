import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { WebContainerProvider } from "@/contexts/WebContainerContext";
import Index from "./pages/Index";

import Auth from "./pages/Auth";
import AuthCallback from "./pages/AuthCallback";
import NotFound from "./pages/NotFound";
import { GitHubDebugPanel } from "./components/debug/GitHubDebugPanel";

import { useEffect, lazy, Suspense } from "react";

import { schedulerService } from "@/services/schedulerService";

const Studio = lazy(() => import("./studio/Studio"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const SimpleGitHubIDE = lazy(() =>
  import("./components/dashboard/SimpleGitHubIDE").then((module) => ({
    default: module.SimpleGitHubIDE,
  })),
);

const queryClient = new QueryClient();

const App = () => {
  // Initialize scheduler on app load  hy bro
  useEffect(() => {
    console.log("🚀 Initializing scheduler service...");
    schedulerService.start();

    return () => {
      // Cleanup on unmount
      schedulerService.stop();
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Suspense fallback={<div className="p-8">Loading workspace…</div>}>
              <Routes>
                <Route path="/" element={<Index />} />
                <Route
                  path="/dashboard"
                  element={
                    <WebContainerProvider>
                      <Dashboard />
                    </WebContainerProvider>
                  }
                />
                <Route path="/auth" element={<Auth />} />
                <Route path="/auth/callback" element={<AuthCallback />} />
                <Route path="/debug/github" element={<GitHubDebugPanel />} />
                <Route path="/editor" element={<Studio />} />
                <Route
                  path="/github-ide"
                  element={
                    <WebContainerProvider>
                      <SimpleGitHubIDE />
                    </WebContainerProvider>
                  }
                />

                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
};

export default App;
