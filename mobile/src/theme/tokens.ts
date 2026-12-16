/**
 * "Midnight Glass" tokens for the mobile app. Values are copied from
 * .claude/skills/vorldx-premium-design/tokens.css; keep both in sync.
 */
export interface ChipTone {
  text: string;
  bg: string;
  border: string;
}

export interface AvailabilityTone {
  text: string;
  bg: string;
  border: string;
}

export interface AvatarTone {
  bg: string;
  text: string;
}

export interface ThemeColors {
  scheme: "light" | "dark";
  accent: string;
  onAccent: string;
  accentText: string;
  orb1: string;
  orb2: string;
  bg: string;
  text: string;
  muted: string;
  subtle: string;
  strong: string;
  link: string;
  glass: string;
  glassBorder: string;
  glassHighlight: string;
  glassDense: string;
  glassDenseBorder: string;
  glassShadow: string;
  /** Depth under small round glass controls, in the same shadow colour as `glassShadow`. */
  controlShadow: string;
  dialogShadow: string;
  surface: string;
  surfaceBorder: string;
  line: string;
  chip: string;
  chipBorder: string;
  chipText: string;
  ghost: string;
  ghostBorder: string;
  active: string;
  activeBorder: string;
  track: string;
  off: string;
  ok: string;
  warn: string;
  bad: string;
  unknown: string;
  success: ChipTone;
  attention: ChipTone;
  error: ChipTone;
  neutral: ChipTone;
  available: AvailabilityTone;
  limited: AvailabilityTone;
  unavailable: AvailabilityTone;
  avatars: readonly [AvatarTone, AvatarTone, AvatarTone];
  /** Bottom fade behind the floating tab bar: transparent to page colour. */
  fadeStart: string;
  fadeEnd: string;
  scrim: string;
  dialog: string;
  dialogBorder: string;
  field: string;
  fieldBorder: string;
  focusRing: string;
  errorRing: string;
}

export const darkColors: ThemeColors = {
  scheme: "dark",
  accent: "#FFB547",
  onAccent: "#1A1206",
  accentText: "#FFB547",
  orb1: "#FFB547",
  orb2: "#2BC8B4",
  bg: "#070A0F",
  text: "#F3F5F7",
  muted: "#AEB6C0",
  subtle: "#8A939E",
  strong: "#FFFFFF",
  link: "#FFC56E",
  glass: "rgba(255,255,255,0.055)",
  glassBorder: "rgba(255,255,255,0.11)",
  glassHighlight: "rgba(255,255,255,0.08)",
  glassDense: "rgba(9,12,17,0.6)",
  glassDenseBorder: "rgba(255,255,255,0.14)",
  glassShadow: "0 24px 60px -28px rgba(0,0,0,0.7)",
  controlShadow: "0 8px 18px -8px rgba(0,0,0,0.7)",
  dialogShadow:
    "inset 0 1px 0 rgba(255,255,255,0.06), 0 40px 100px -24px rgba(0,0,0,0.7), 0 14px 36px -16px rgba(0,0,0,0.55)",
  surface: "rgba(255,255,255,0.035)",
  surfaceBorder: "rgba(255,255,255,0.07)",
  line: "rgba(255,255,255,0.1)",
  chip: "rgba(255,255,255,0.05)",
  chipBorder: "rgba(255,255,255,0.1)",
  chipText: "#D5DAE0",
  ghost: "rgba(255,255,255,0.06)",
  ghostBorder: "rgba(255,255,255,0.16)",
  active: "rgba(255,255,255,0.1)",
  activeBorder: "rgba(255,255,255,0.14)",
  track: "rgba(255,255,255,0.08)",
  off: "rgba(255,255,255,0.1)",
  ok: "#3DDBC4",
  warn: "#FBBF24",
  bad: "#F87171",
  unknown: "#94A3B8",
  success: { text: "#9FF0E3", bg: "rgba(61,219,196,0.1)", border: "rgba(61,219,196,0.35)" },
  attention: { text: "#FDE3A7", bg: "rgba(251,191,36,0.1)", border: "rgba(251,191,36,0.35)" },
  error: { text: "#FECACA", bg: "rgba(248,113,113,0.1)", border: "rgba(248,113,113,0.35)" },
  neutral: { text: "#CBD5E1", bg: "rgba(148,163,184,0.1)", border: "rgba(148,163,184,0.3)" },
  available: { text: "#A7F3D0", bg: "rgba(52,211,153,0.16)", border: "rgba(52,211,153,0.6)" },
  limited: { text: "#FDE68A", bg: "rgba(251,191,36,0.16)", border: "rgba(251,191,36,0.6)" },
  unavailable: { text: "#FECACA", bg: "rgba(248,113,113,0.16)", border: "rgba(248,113,113,0.6)" },
  avatars: [
    { bg: "#3B2F18", text: "#FFD58A" },
    { bg: "#123A35", text: "#9FF0E3" },
    { bg: "#1E2633", text: "#CBD5E1" },
  ],
  fadeStart: "rgba(13,17,23,0)",
  fadeEnd: "rgba(13,17,23,0.96)",
  scrim: "rgba(3,5,9,0.62)",
  dialog: "rgba(16,20,27,0.9)",
  dialogBorder: "rgba(255,255,255,0.1)",
  field: "rgba(255,255,255,0.06)",
  fieldBorder: "rgba(255,255,255,0.16)",
  focusRing: "rgba(255,197,110,0.22)",
  errorRing: "rgba(248,113,113,0.2)",
};

export const lightColors: ThemeColors = {
  ...darkColors,
  scheme: "light",
  accentText: "#8C6427",
  orb2: "#5EEAD4",
  bg: "#F4F3EF",
  text: "#0E1116",
  muted: "#474F5B",
  subtle: "#5E6672",
  strong: "#05070A",
  link: "#9A5B00",
  glass: "rgba(255,255,255,0.58)",
  glassBorder: "rgba(255,255,255,0.9)",
  glassHighlight: "rgba(255,255,255,0.95)",
  glassDense: "rgba(255,255,255,0.76)",
  glassDenseBorder: "rgba(255,255,255,0.95)",
  glassShadow: "0 24px 60px -30px rgba(15,23,42,0.28)",
  controlShadow: "0 8px 18px -8px rgba(15,23,42,0.28)",
  dialogShadow: "0 40px 100px -28px rgba(15,23,42,0.3), 0 14px 36px -18px rgba(15,23,42,0.2)",
  surface: "rgba(255,255,255,0.6)",
  surfaceBorder: "rgba(15,23,42,0.07)",
  line: "rgba(15,23,42,0.1)",
  chip: "rgba(15,23,42,0.04)",
  chipBorder: "rgba(15,23,42,0.1)",
  chipText: "#2A313B",
  ghost: "rgba(255,255,255,0.65)",
  ghostBorder: "rgba(15,23,42,0.12)",
  active: "#FFFFFF",
  activeBorder: "rgba(15,23,42,0.1)",
  track: "rgba(15,23,42,0.08)",
  off: "rgba(15,23,42,0.14)",
  ok: "#0D9488",
  warn: "#D97706",
  bad: "#DC2626",
  unknown: "#64748B",
  success: { text: "#0F766E", bg: "rgba(13,148,136,0.1)", border: "rgba(13,148,136,0.35)" },
  attention: { text: "#92400E", bg: "rgba(217,119,6,0.1)", border: "rgba(217,119,6,0.35)" },
  error: { text: "#B91C1C", bg: "rgba(220,38,38,0.08)", border: "rgba(220,38,38,0.3)" },
  neutral: { text: "#475569", bg: "rgba(71,85,105,0.08)", border: "rgba(71,85,105,0.25)" },
  available: { text: "#065F46", bg: "rgba(16,185,129,0.12)", border: "rgba(5,150,105,0.55)" },
  limited: { text: "#92400E", bg: "rgba(245,158,11,0.14)", border: "rgba(217,119,6,0.55)" },
  unavailable: { text: "#991B1B", bg: "rgba(239,68,68,0.1)", border: "rgba(220,38,38,0.5)" },
  avatars: [
    { bg: "#FDEFD3", text: "#7C4A03" },
    { bg: "#D5F5EF", text: "#0F5F57" },
    { bg: "#E5E9F0", text: "#334155" },
  ],
  fadeStart: "rgba(250,250,247,0)",
  fadeEnd: "rgba(250,250,247,0.97)",
  scrim: "rgba(236,235,230,0.62)",
  dialog: "rgba(255,255,255,0.95)",
  dialogBorder: "rgba(15,23,42,0.08)",
  field: "#FFFFFF",
  fieldBorder: "rgba(15,23,42,0.16)",
  focusRing: "rgba(154,91,0,0.18)",
  errorRing: "rgba(220,38,38,0.14)",
};

export const fonts = {
  display: "SpaceGrotesk_600SemiBold",
  displayMedium: "SpaceGrotesk_500Medium",
  body: "Inter_400Regular",
  bodyMedium: "Inter_500Medium",
  bodySemiBold: "Inter_600SemiBold",
} as const;

export const radii = {
  pill: 999,
  card: 26,
  sheet: 30,
  toast: 18,
  tile: 28,
  panel: 34,
  inner: 22,
  row: 16,
  field: 12,
  icon: 12,
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

/** Minimum touch target from the design system. */
export const MIN_TOUCH = 44;

/** Durations in milliseconds (design system, section 13). */
export const motion = {
  /** Press and release of buttons, rows and tabs (the web's hover timing). */
  press: 300,
  state: 350,
  glass: 600,
  /** Switching between light and dark. */
  theme: 600,
  enter: 900,
  dialogIn: 550,
  dialogOut: 260,
} as const;
