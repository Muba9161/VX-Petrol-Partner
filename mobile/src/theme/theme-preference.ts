import * as SecureStore from "expo-secure-store";

/** Same key as the web app's `localStorage` theme choice. */
const THEME_KEY = "pp-theme";

export type ThemeChoice = "light" | "dark";

/** The person's saved choice, or null to keep following the phone. */
export async function loadThemeChoice(): Promise<ThemeChoice | null> {
  const value = await SecureStore.getItemAsync(THEME_KEY);
  return value === "light" || value === "dark" ? value : null;
}

export function saveThemeChoice(choice: ThemeChoice): Promise<void> {
  return SecureStore.setItemAsync(THEME_KEY, choice);
}
