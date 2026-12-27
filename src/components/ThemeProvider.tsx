"use client";

import { useEffect } from "react";
import { applyThemePrefs, loadThemePrefs } from "@/lib/theme";

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    applyThemePrefs(loadThemePrefs());
  }, []);
  return <>{children}</>;
}
