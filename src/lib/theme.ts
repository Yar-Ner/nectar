export type ThemeId = "blue" | "violet" | "emerald" | "rose" | "amber" | "slate";

export type ThemePrefs = {
  themeId: ThemeId;
  density: "comfortable" | "compact";
  reducedMotion: boolean;
};

export const THEMES: Record<
  ThemeId,
  { label: string; primary: string; primaryHover: string; soft: string; ring: string }
> = {
  blue: {
    label: "Синяя",
    primary: "#2563eb",
    primaryHover: "#1d4ed8",
    soft: "#dbeafe",
    ring: "#93c5fd",
  },
  violet: {
    label: "Фиолетовая",
    primary: "#7c3aed",
    primaryHover: "#6d28d9",
    soft: "#ede9fe",
    ring: "#c4b5fd",
  },
  emerald: {
    label: "Зелёная",
    primary: "#059669",
    primaryHover: "#047857",
    soft: "#d1fae5",
    ring: "#6ee7b7",
  },
  rose: {
    label: "Розовая",
    primary: "#e11d48",
    primaryHover: "#be123c",
    soft: "#ffe4e6",
    ring: "#fda4af",
  },
  amber: {
    label: "Янтарная",
    primary: "#d97706",
    primaryHover: "#b45309",
    soft: "#fef3c7",
    ring: "#fcd34d",
  },
  slate: {
    label: "Графит",
    primary: "#475569",
    primaryHover: "#334155",
    soft: "#e2e8f0",
    ring: "#94a3b8",
  },
};

const KEY = "ush_theme_prefs_v1";

export const DEFAULT_PREFS: ThemePrefs = {
  themeId: "blue",
  density: "comfortable",
  reducedMotion: false,
};

export function loadThemePrefs(): ThemePrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_PREFS;
    const p = JSON.parse(raw) as ThemePrefs;
    if (!THEMES[p.themeId]) p.themeId = "blue";
    if (p.density !== "compact") p.density = "comfortable";
    return { ...DEFAULT_PREFS, ...p };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveThemePrefs(prefs: ThemePrefs) {
  localStorage.setItem(KEY, JSON.stringify(prefs));
  applyThemePrefs(prefs);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("ush-theme-changed"));
  }
}

export function applyThemePrefs(prefs: ThemePrefs) {
  if (typeof document === "undefined") return;
  const t = THEMES[prefs.themeId] || THEMES.blue;
  const root = document.documentElement;
  root.style.setProperty("--color-primary", t.primary);
  root.style.setProperty("--color-primary-hover", t.primaryHover);
  root.style.setProperty("--color-primary-soft", t.soft);
  root.style.setProperty("--color-primary-ring", t.ring);
  root.dataset.theme = prefs.themeId;
  root.dataset.density = prefs.density;
  root.dataset.reducedMotion = prefs.reducedMotion ? "1" : "0";
}
