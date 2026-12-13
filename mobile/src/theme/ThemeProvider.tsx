import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import { loadThemeChoice, saveThemeChoice } from "./theme-preference";
import { darkColors, lightColors, type ThemeColors } from "./tokens";

export type ThemePreference = "system" | "light" | "dark";

interface ThemeContextValue {
  colors: ThemeColors;
  preference: ThemePreference;
  /** Switches between light and dark and remembers the choice on this phone. */
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

/** Follows the phone's theme until the person picks one with the toggle, like the web app. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreference] = useState<ThemePreference>("system");

  useEffect(() => {
    let active = true;
    loadThemeChoice()
      .then((saved) => {
        if (active && saved) setPreference(saved);
      })
      .catch(() => {
        // No saved choice can be read, so the app keeps following the phone.
      });
    return () => {
      active = false;
    };
  }, []);

  const scheme = preference === "system" ? (systemScheme ?? "dark") : preference;

  const toggleTheme = useCallback(() => {
    const next = scheme === "dark" ? "light" : "dark";
    setPreference(next);
    saveThemeChoice(next).catch(() => {
      // The switch still applies now; it just won't be remembered after a restart.
    });
  }, [scheme]);

  const value = useMemo<ThemeContextValue>(
    () => ({ colors: scheme === "light" ? lightColors : darkColors, preference, toggleTheme }),
    [scheme, preference, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme must be used inside ThemeProvider.");
  return value;
}
