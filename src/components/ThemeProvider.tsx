"use client";

import { useEffect } from "react";
import { applyThemePrefs, loadThemePrefs } from "@/lib/theme";

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    applyThemePrefs(loadThemePrefs());

    function onStorage(e: StorageEvent) {
      if (e.key === "ush_theme_prefs_v1") {
        applyThemePrefs(loadThemePrefs());
      }
    }
    // Re-apply when settings page saves in same tab via custom event
    function onTheme() {
      applyThemePrefs(loadThemePrefs());
    }
    window.addEventListener("storage", onStorage);
    window.addEventListener("ush-theme-changed", onTheme);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("ush-theme-changed", onTheme);
    };
  }, []);
  return <>{children}</>;
}
