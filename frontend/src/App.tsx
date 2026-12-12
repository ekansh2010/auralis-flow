import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { PlayerProvider } from "@/contexts/PlayerContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { PanelProvider } from "@/contexts/PanelContext";
import { createQueryClient } from "@/lib/queryClient";
import Layout from "@/components/Layout";
import Landing from "./pages/Landing";
import Home from "./pages/Home";
import Library from "./pages/Library";
import MoodSelector from "./pages/MoodSelector";
import MoodMap from "./pages/MoodMap";
import VibeMatch from "./pages/VibeMatch";
import ThemeStudio from "./pages/ThemeStudio";
import Profile from "./pages/Profile";
import Auth from "./pages/Auth";
import NotFound from "./pages/NotFound";

const queryClient = createQueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <ThemeProvider>
        <PlayerProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter>
              <Routes>
                <Route path="/" element={<Landing />} />
                <Route path="/login" element={<Auth />} />
                <Route element={<PanelProvider><Layout /></PanelProvider>}>
                  <Route path="/home" element={<Home />} />
                  <Route path="/library" element={<Library />} />
                  <Route path="/mood" element={<MoodSelector />} />
                  <Route path="/map" element={<MoodMap />} />
                  <Route path="/vibe" element={<VibeMatch />} />
                  <Route path="/themes" element={<ThemeStudio />} />
                  <Route path="/profile" element={<Profile />} />
                </Route>
                <Route path="*" element={<NotFound />} />
              </Routes>
            </BrowserRouter>
          </TooltipProvider>
        </PlayerProvider>
      </ThemeProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
