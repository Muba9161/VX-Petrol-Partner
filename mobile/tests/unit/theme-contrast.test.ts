import { darkColors, lightColors, type ChipTone, type ThemeColors } from "@/theme/tokens";

type Rgba = { r: number; g: number; b: number; a: number };

function parseColor(value: string): Rgba {
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  if (hex) {
    const n = parseInt(hex[1]!, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 };
  }
  const rgba = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/.exec(value);
  if (!rgba) throw new Error(`Unsupported colour: ${value}`);
  return { r: +rgba[1]!, g: +rgba[2]!, b: +rgba[3]!, a: rgba[4] === undefined ? 1 : +rgba[4] };
}

function over(top: Rgba, bottom: Rgba): Rgba {
  const a = top.a + bottom.a * (1 - top.a);
  const mix = (t: number, b: number) => (t * top.a + b * bottom.a * (1 - top.a)) / a;
  return { r: mix(top.r, bottom.r), g: mix(top.g, bottom.g), b: mix(top.b, bottom.b), a };
}

function luminance({ r, g, b }: Rgba): number {
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function ratio(foreground: string, background: Rgba): number {
  const fg = over(parseColor(foreground), background);
  const [hi, lo] = [luminance(fg), luminance(background)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

const themes: [string, ThemeColors][] = [
  ["dark", darkColors],
  ["light", lightColors],
];

describe.each(themes)("%s theme contrast", (_name, c) => {
  const page = parseColor(c.bg);
  const card = over(parseColor(c.glass), page);

  it.each(["strong", "text", "muted", "subtle"] as const)(
    "keeps %s text readable on the page and on glass (4.5:1)",
    (role) => {
      expect(ratio(c[role], page)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(c[role], card)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it("keeps accent text and links readable (4.5:1)", () => {
    expect(ratio(c.accentText, page)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(c.link, page)).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps text on the primary button readable (4.5:1)", () => {
    expect(ratio(c.onAccent, parseColor(c.accent))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(["success", "attention", "error", "neutral"] as const)(
    "keeps %s chip text readable (4.5:1)",
    (tone) => {
      const palette: ChipTone = c[tone];
      const background = over(parseColor(palette.bg), card);
      expect(ratio(palette.text, background)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(["available", "limited", "unavailable"] as const)(
    "keeps the selected %s button text readable (4.5:1)",
    (state) => {
      const background = over(parseColor(c[state].bg), card);
      expect(ratio(c[state].text, background)).toBeGreaterThanOrEqual(4.5);
    },
  );
});
