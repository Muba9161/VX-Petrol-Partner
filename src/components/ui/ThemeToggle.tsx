"use client";

import { useTheme } from "@/hooks/useTheme";
import { Icon } from "./Icon";

/** 44px round toggle. Sun in dark mode, moon in light mode. */
export function ThemeToggle({ variant = "iconbtn" }: { variant?: "iconbtn" | "mini" }) {
  const { theme, toggle } = useTheme();
  const dark = theme === "dark";
  return (
    <button
      type="button"
      className={variant}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={toggle}
    >
      <Icon key={theme} name={dark ? "sun" : "moon"} size={18} className="swap" />
    </button>
  );
}
