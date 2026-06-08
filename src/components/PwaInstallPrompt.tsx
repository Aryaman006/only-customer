"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { Download, X, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";

// --- Interfaces & Types ---
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface DismissalState {
  count: number;
  lastDismissedAt: number;
  permanent: boolean;
}

// --- Constants ---
const DISMISSAL_STORAGE_KEY = "only.pwa.dismissal";
const INSTALL_SESSION_KEY = "only.pwa.sessionShown";
const ENGAGEMENT_TIME_MS = 45000; // 45 seconds

// --- Helper Functions ---

export function getDismissalState(): DismissalState {
  if (typeof window === "undefined")
    return { count: 0, lastDismissedAt: 0, permanent: false };
  try {
    const stored = localStorage.getItem(DISMISSAL_STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored) as DismissalState;
    }
  } catch (e) {
    console.warn("Failed to parse PWA dismissal state", e);
  }
  return { count: 0, lastDismissedAt: 0, permanent: false };
}

export function setDismissalState(state: DismissalState) {
  if (typeof window !== "undefined") {
    localStorage.setItem(DISMISSAL_STORAGE_KEY, JSON.stringify(state));
  }
}

export function isAppInstalled(): boolean {
  if (typeof window === "undefined") return false;
  // Check for standalone mode (iOS Safari, Chrome Android)
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches;
  // Check for navigator.standalone (iOS Safari specific)
  const isNavStandalone = "standalone" in navigator && (navigator as any).standalone;
  return isStandalone || isNavStandalone;
}

export function isEligibleForInstallBanner(): boolean {
  if (typeof window === "undefined") return false;

  // 1. Check if app is installed
  if (isAppInstalled()) return false;

  // 2. Check screen size
  if (window.innerWidth >= 768) return false;

  // 3. Check touch support
  if (!("ontouchstart" in window || navigator.maxTouchPoints > 0)) return false;

  // 4. Check dismissal rules
  const dismissal = getDismissalState();
  if (dismissal.permanent) return false;

  const now = Date.now();
  const daysSinceLastDismiss = (now - dismissal.lastDismissedAt) / (1000 * 60 * 60 * 24);

  if (dismissal.count === 1 && daysSinceLastDismiss < 7) return false;
  if (dismissal.count >= 2 && daysSinceLastDismiss < 30) return false;

  // 5. Check if already shown this session
  if (sessionStorage.getItem(INSTALL_SESSION_KEY)) return false;

  return true;
}

// --- Hooks & Components ---

// Global state to share deferred prompt
let globalDeferredPrompt: BeforeInstallPromptEvent | null = null;

export function usePwaInstall() {
  const [canInstall, setCanInstall] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);
  const deferredRef = useRef<BeforeInstallPromptEvent | null>(globalDeferredPrompt);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      const event = e as BeforeInstallPromptEvent;
      globalDeferredPrompt = event;
      deferredRef.current = event;
      setCanInstall(true);
    };

    const handleAppInstalled = () => {
      globalDeferredPrompt = null;
      deferredRef.current = null;
      setCanInstall(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    // Check if we already have a deferred prompt
    if (globalDeferredPrompt) {
      setCanInstall(true);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const install = useCallback(async () => {
    if (!deferredRef.current) return;
    setIsInstalling(true);
    try {
      await deferredRef.current.prompt();
      const result = await deferredRef.current.userChoice;
      console.log("Install result:", result);
    } catch (e) {
      console.warn("Install failed or cancelled", e);
    } finally {
      setIsInstalling(false);
    }
  }, []);

  return { canInstall, isInstalling, install };
}

export function PwaInstallPrompt() {
  const [show, setShow] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const { canInstall, isInstalling, install } = usePwaInstall();

  // Handle engagement timer
  useEffect(() => {
    if (typeof window === "undefined") return;

    if (!canInstall || !isEligibleForInstallBanner()) {
      return;
    }

    let timer: NodeJS.Timeout;
    const startTimer = () => {
      timer = setTimeout(() => {
        setIsAnimating(true);
        setShow(true);
        sessionStorage.setItem(INSTALL_SESSION_KEY, "1");
      }, ENGAGEMENT_TIME_MS);
    };

    startTimer();

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [canInstall]);

  const handleDismiss = () => {
    setIsAnimating(false);
    setTimeout(() => setShow(false), 300);

    const dismissal = getDismissalState();
    const newCount = dismissal.count + 1;
    const isPermanent = newCount >= 3;

    setDismissalState({
      count: newCount,
      lastDismissedAt: Date.now(),
      permanent: isPermanent,
    });
  };

  const handleInstall = async () => {
    await install();
    setIsAnimating(false);
    setTimeout(() => setShow(false), 300);
  };

  if (!show || !canInstall) return null;

  return (
    <div
      className={`fixed left-1/2 z-40 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 transition-all duration-300 ease-out ${
        isAnimating
          ? "bottom-[calc(env(safe-area-inset-bottom)+80px)] opacity-100"
          : "bottom-[calc(env(safe-area-inset-bottom)+40px)] opacity-0 pointer-events-none"
      }`}
    >
      <div className="rounded-2xl border border-border bg-card p-4 shadow-lg">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-cta text-white">
            <Smartphone className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-semibold text-foreground">
              Install App
            </div>
            <p className="text-xs text-muted-foreground">
              Faster access, full-screen experience, and offline support.
            </p>
          </div>
          <button
            onClick={handleDismiss}
            aria-label="Dismiss"
            className="flex-shrink-0 rounded-md p-1 text-muted-foreground hover:bg-muted transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 flex gap-2">
          <Button
            onClick={handleInstall}
            disabled={isInstalling}
            className="flex-1 h-10 rounded-lg bg-gradient-cta text-sm font-semibold text-white hover:opacity-95"
          >
            {isInstalling ? (
              <>
                <span className="animate-spin mr-2">⏳</span>
                Installing...
              </>
            ) : (
              <>
                <Download className="mr-2 h-4 w-4" />
                Install
              </>
            )}
          </Button>
          <Button
            variant="outline"
            onClick={handleDismiss}
            className="h-10 rounded-lg text-sm font-medium"
          >
            Dismiss
          </Button>
        </div>
      </div>
    </div>
  );
}
