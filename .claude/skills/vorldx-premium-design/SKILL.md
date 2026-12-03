---
name: vorldx-premium-design
description: Mandatory design system for VorldX Petrol Partner — the approved "Midnight Glass" visual language (Concept 1). Use for ANY UI work: new screens, components, pages, emails, mockups, design artboards, styling, theming (light/dark), animations, copy on screens, responsive layout or accessibility fixes in the website, owner portal, admin panel or attendant app. Defines tokens, typography, glass recipes, components, motion, India-specific content rules and the UI definition of done.
---

# VORLDX PREMIUM DESIGN — "MIDNIGHT GLASS"

## 1. PURPOSE

This skill is the single visual and interaction standard for **Petrol Partner**. Sir approved **Concept 1 · Midnight Glass** on 3 Dec 2026. Every UI change, new screen or component must follow it, so the product keeps one consistent look across:

* the public website
* the owner portal
* the VorldX admin panel
* the attendant mobile experience

When a request conflicts with this skill, follow the request only if Sir explicitly asks for the deviation, and note it.

---

# 2. SOURCE OF TRUTH

In order of authority:

1. `tokens.css` (this folder): every colour, radius, easing and core component recipe, ready to import.
2. The approved screens in `reference/`:
   * `reference/website.dc.html`: marketing site, splash and the sign-in / sign-up dialog.
   * `reference/owner-portal.dc.html`: owner dashboard with sidebar and bento.
   * `reference/attendant-app.dc.html`: mobile availability app (390 × 844).
3. This document: rules, component specs, content rules, checklists.
4. The live design canvas (Concept 1 in the top-left column): https://claude.ai/artifact/8BgdcQmeqL9uhuj8AydQax

The reference files are prototypes in the canvas "dc.html" format (holes like `{{ x }}`, `sc-for`, `sc-if`). Use them for **look, values and behaviour**. Do **not** copy their template syntax into the Next.js app.

**Viewing the references locally:**
* Open any `reference/*.dc.html` directly in a modern browser (double-click, or drag into Chrome or Edge). They are fully interactive.
* `reference/support.js` is a small local preview runtime that renders the canvas format offline, and `reference/assets/` holds the photos.
* The three screens link to each other.
* Keep `support.js` and `assets/` next to the `.dc.html` files.
* `support.js` is a **viewer only**: never import it into the product.
* Light or dark follows the OS setting until the in-page toggle is used.

If a value is missing from `tokens.css`, look it up in the reference files before choosing a new value. Never invent a new colour, radius or easing when an existing token fits.

---

# 3. DESIGN PRINCIPLES

1. **Calm, premium, trustworthy.** It is a compliance and operations tool for business owners. Never loud or gimmicky.
2. **Glass over light.** Translucent panels sit over soft, slowly drifting colour glows. The glass must always have something behind it to blur.
3. **Bento, not clutter.** Few, purposeful tiles (3–5 per section). Every tile has one job.
4. **One accent.** Amber (`--accent`) drives primary actions and highlights. Teal (`--orb2`, `--ok`) is the supporting colour for success and ambience. No third brand hue.
5. **Truth over decoration.** Status, freshness and verification states must be honest and labelled in text. Colour is never the only signal.
6. **Motion with meaning.** Entrances guide the eye, live data feels alive, ambient loops stay slow. Everything respects reduced motion.
7. **Made for India.** Content, formats and imagery are Indian (see section 15).

---

# 4. THEME SYSTEM (DARK + LIGHT)

* **Dark is the base theme.** `:root` holds the dark tokens. Light overrides live in `:root[data-theme="light"]`.
* **Default is "auto".** On first visit, follow the OS (`prefers-color-scheme`). Once the user toggles, store the choice in `localStorage` key **`pp-theme`** (`light` | `dark`). The choice is shared by website, portal and attendant app.
* **No flash.** Set `<html data-theme>` with a tiny inline script in `<head>` before first paint:

  ```html
  <script>try{var t=localStorage.getItem('pp-theme');if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='dark'}</script>
  ```

* **Toggle.** A 44 px round `iconbtn` in the header (website and portal) or top card (attendant). It shows a **sun** in dark mode and a **moon** in light mode. The icon swaps with the `swap` animation: rotate −90° and scale 0.6 → 1, 0.5 s. Its `aria-label` is "Switch to light mode" or "Switch to dark mode".
* **Transition.** `body` animates `background-color` and `color` over 0.6 s. Glass animates background and border over 0.5–0.6 s.
* **Everything themed.** Use tokens only. No raw hex in components except `--on-accent` text on amber and the Google button spec.
* **Accent as text.** In light mode, use `--accent-text` (amber darkened to 55%, `#8C6427`) whenever amber is used for text. Plain `--accent` on a light background fails contrast.
* **Splash and dialogs follow the theme** because they only use tokens.

---

# 5. COLOUR ROLES

The full values for both themes are in `tokens.css`.

| Role | Token(s) | Use |
|---|---|---|
| Page background | `--bg` | Page canvas (dark `#070A0F`, light `#F4F3EF`) |
| Text | `--strong` / `--text` / `--muted` / `--subtle` | Headings and key numbers / body / leads and secondary / meta, kickers, captions |
| Brand accent | `--accent`, `--on-accent`, `--accent-text` | Primary buttons, active pills, highlights, brand mark; `#1A1206` text on amber |
| Links / focus | `--link`, `--link-h` | Text links, focus outline, input focus border |
| Glass | `--glass`, `--glass-b`, `--glass-hi`, `--shadow` | Tiles, header, panels |
| Dense glass | `--glass2`, `--glass2-b` | Chips floating over photos, inner panels, calculator |
| Inner surfaces | `--surface`, `--surface-b` | Rows inside tiles, cells, segmented buttons |
| Lines and controls | `--line`, `--chip*`, `--ghost*`, `--track`, `--off`, `--active*` | Dividers, tags, ghost buttons, progress tracks, switch off, active nav |
| Ambient glows | `--orb1` (= accent), `--orb2` (teal) | Background orbs only |
| Status dots | `--ok`, `--warn`, `--bad`, `--unk` | Freshness and status dots, ring and progress fills |
| Status chips | `--t-*`, `--a-*`, `--r-*`, `--s-*` | Teal success, amber attention, red error, slate neutral |
| Availability | `--av-*`, `--li-*`, `--un-*` | Selected Available, Limited and Unavailable buttons |
| Avatars | `--p1-*`, `--p2-*`, `--p3-*` | Initials avatars, cycled in order |
| Dialog / form | `--dlg*`, `--scrim`, `--field*`, `--focus-ring`, `--err-ring`, `--ind*` | Modal, inputs, sliding tab indicator |

**Contrast:**
* Body text must reach at least 4.5:1 and large text at least 3:1, in **both** themes.
* Grey labels at 11–13 px must still pass.
* Status colours also differ in lightness, and each status always carries a text label.

---

# 6. TYPOGRAPHY

* **Display:** Space Grotesk 500/600, for headings, prices and big numbers.
* **Body/UI:** Inter 400/500/600.
* Load both with `next/font` in the app; the prototypes use Google Fonts.
* Use sentence case everywhere. UPPERCASE is only for kickers.

| Style | Font | Size / line-height / tracking / weight |
|---|---|---|
| Hero H1 | Display | `clamp(42px, 6vw, 78px)` / 1.02 / −0.035em / 600 |
| Section H2 | Display | `clamp(32px, 4vw, 52px)` / 1.05 / −0.03em / 600 |
| Tile title (large) | Display | `clamp(24px, 2.4vw, 32px)` / 1.12 / −0.02em / 600 |
| Tile title | Display | 22px / 1.2 / −0.015em / 600 |
| Portal H1 | Display | `clamp(28px, 3vw, 40px)` / 1.1 / −0.03em / 600 |
| Price / big number | Display | 52–76px (prices), 40–44px (counts) / 1 / −0.03 to −0.04em / 600 |
| Lead | Body | 17–18px / 1.6 / `--muted` |
| Body | Body | 15–16px / 1.6 |
| Small / meta | Body | 12.5–13.5px / 1.5 / `--subtle` or `--muted` |
| Kicker | Body | 12px / 600 / UPPERCASE / letter-spacing .14em / `--subtle` |
| Button | Body | 15px / 600 (13–14px in compact controls) |

---

# 7. LAYOUT, SPACING AND GRID

* **Container:** `max-width: 1240px`, centred, `padding-inline: clamp(16px, 4vw, 40px)`. The phone gutter is 16px.
* **Section rhythm (website):**
  * Hero: `88px 0 80px`.
  * Sections: `80px 0 40px`.
  * Use `scroll-margin-top: 110px` on anchored sections, so the sticky header doesn't cover them.
* **Bento grid:** `grid-template-columns: repeat(6, minmax(0,1fr)); gap: 20px;` with spans `span-2`, `span-3`, `span-4`, `span-6` and `row-2`. It collapses to one column below **980px** (website) or **1100px** (portal).
* **Tile padding:** `clamp(22px, 3vw, 34px)` for large tiles and 24–26px for standard tiles.
* **Spacing between items:** use 6 / 8 / 10 / 12 / 14 / 16 / 18 / 20 / 28px gaps with flex or grid `gap`. Never add stray margins.
* **Split hero:** two flex children `flex: 1 1 460px` and `flex: 1 1 480px`, wrapping, `gap: 56px`.
* **Portal shell:** a flex-wrap row of the sidebar (`flex: 1 1 240px; max-width: 268px`) and main (`flex: 999 1 560px; min-width: 0`). The sidebar stacks on phones and is never sticky or `100vh`.

---

# 8. SHAPE, ELEVATION AND GLASS

| Element | Radius | Recipe |
|---|---|---|
| Buttons, pills, chips, segmented buttons, nav links, switch | 999px | — |
| Header bar | 24px | `.glass`, sticky `top: 16px` |
| Bento tiles | 26–28px | `.glass` + `.lift` |
| Large panels (pricing, CTA band) | 34px | `.glass` |
| Inner panels (calculator, flow card) | 20–26px | `.glass2` or `--surface` + `--surface-b` |
| Rows / list items | 16–18px | `--surface` background, 1px `--surface-b` border |
| Photo frame | outer 34px with 10px padding, image 26px | `.glass` wrapper |
| Icon boxes, logo mark | 12px (logo 38px square) | accent or `--chip` background |
| Dialog | 28px | `.dialog` |
| Inputs | 12px, 46px tall | `.input` |

**Glass:**
* `.glass`: `blur(22px) saturate(150%)`, 1px `--glass-b` border, `inset 0 1px 0 var(--glass-hi)` plus `--shadow`.
* `.glass2`: `blur(18px) saturate(160%)`.
* Dialog: `blur(28px) saturate(160%)`.
* Scrim: `blur(12px) saturate(120%)`.

**Hover lift:** `translateY(-4px)` plus a stronger border, over 0.6s with the standard easing.

**Background atmosphere:**
* Two or three `.orb` glows per view, using only the accent and `--orb2` colours.
* Each is 520–640px, `filter: blur(100px)`, opacity 0.12–0.28, drifting over 24s with alternating delays.
* Place them behind glass areas such as the hero, the bento and the pricing section.

---

# 9. ICONOGRAPHY AND BRAND MARK

* **Icons:** inline SVG, 24×24 `viewBox`, stroke-based, using the `.ic` class (stroke `currentColor`, width 1.8, round caps and joins).
  * Sizes: 14–16px in chips, 18px in buttons, 19–22px in navigation and boxes.
  * Decorative icons get `aria-hidden="true"`; icon-only buttons get an `aria-label`.
  * Never use emoji or dingbats.
* **Brand mark:** a 38px rounded-12 amber square containing the fuel-pump glyph in `--on-accent`. The wordmark is "Petrol Partner" (Space Grotesk 600, 16–17px), with "by VorldX" (website) or "Owner portal" (portal) underneath at 11px uppercase, tracking .12em, in `--subtle`.

  Fuel-pump glyph paths:
  `M4 20V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v15` · `M3 20h12` · `M14 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-3-3` · `M7 7h4`
* Common glyphs used in the reference: check `M5 12.5l4.5 4.5L19 7.5`, arrow, lock, shield-check, users, clock, wrench, bell, search, plus, minus, sun, moon, eye, eye-off, close. Copy them from the reference files so strokes stay consistent.

---

# 10. IMAGERY

* Use real photography, brand-free and India-appropriate. **No OMC logos or other company branding** in any photo (IndianOil, HP, BP, Shell and so on). Prefer Indian roads, forecourts and nozzles. Every image needs meaningful `alt` text.
* Show photos inside a glass frame, or under a scrim so text on them stays readable. Scrim patterns:
  * bottom fade `linear-gradient(180deg, var(--scrim0) 20%, var(--scrim1))`
  * side fade (Saarthi tile) `linear-gradient(90deg, …)` using the theme-specific `--sa1/2/3` values in the reference
* Lower the opacity of dark photos with `--img-o` (0.75 dark, 0.9 light).
* Current approved photos (Unsplash licence) are in the reference files as `/_blob/…` uploads: colourful nozzles (hero), nozzle in car (availability tile) and Gurugram highway at night (Saarthi tile). In the app, store images in the project's approved asset pipeline. Don't hot-link them.

---

# 11. COMPONENT CATALOGUE

Build each of these once in the shared UI module (see the modular-architecture skill) and reuse it.

**Header (website):**
* Sticky `.glass` bar, radius 24, `top: 16px`, `z-index: 20`.
* Order: brand → nav links (13px vertical padding, pill hover with `--chip`) → theme toggle → "Sign in" (ghost) → primary CTA.
* Wraps on small screens.

**Buttons:**
* `.btn-primary`: amber, `--on-accent` text, 48px min height (44 in compact headers), hover lift −2px, glow `0 14px 40px -14px var(--accent)`.
* `.btn-ghost`: translucent, with a border.
* `.iconbtn`: 44px circle.
* Disabled state: opacity 0.72 and `cursor: progress`.

**Kicker → title → lead.** Every section and tile starts with this block, with an 8–14px gap.

**Chips and tags:**
* Status chips are pills with tone classes `chip-t`, `chip-a`, `chip-r` and `chip-s`.
* Tags (roles, document types) use `--chip` / `--chip-b` / `--chip-t` at 12.5px.
* Processing chips include a 11px spinner.

**Segmented availability control:**
* Three 44px pill buttons (Available / Limited / Unavailable) with `aria-pressed`.
* The selected button takes the `--av` / `--li` / `--un` colours.
* Below it: an 8px status dot plus the freshness text.
* On mobile, use a 3-column grid of 52px buttons.

**Switch:**
* 52×30 with a 22px white knob that slides 22px.
* When on, it fills amber.
* It is a real `<button>` with `aria-pressed` and an `aria-label`.

**Stepper:** a 44px "−" icon button, an `<output aria-live>` value (Display 22px) and a 44px "+" icon button.

**Tiles:**
* `.glass .lift`, radius 26–28.
* An image header tile uses a 120px photo plus a bottom scrim, then the content.
* A full-width image tile (Saarthi) uses the photo as background, the side scrim, text on the left and a `.glass2` card on the right.

**Rows:** `--surface` background, 16px radius and a 40px icon box. Layout: title and meta on the left, chip on the right; wraps on narrow screens.

**Progress and stages:**
* 6px track with `--track` and a fill from `--ok` to the accent, width transition 1.2s.
* Stage pills: done uses the teal chip, current uses amber with glow, upcoming is neutral.

**Verification ring:**
* 120px SVG, r = 48, stroke 10, track `--track`.
* The fill is teal when complete and amber otherwise. It animates `stroke-dashoffset` over 1.4s on mount and when the outlet changes.
* The centre reads "7/9" in Display 28px with "verified" underneath.

**Avatars:** 40–42px initials, cycling through the `p1` / `p2` / `p3` colours. When stacked, overlap them by −10px with a 2px `--ring` border.

**Floating glass chips** (over the hero photo): `.glass2`, radius 18, a 40px tinted icon box, a 15px title and a 12.5px meta line. Each bobs on a 7s loop with staggered delays.

**Saarthi flow:**
* Two node cards, "Petrol Partner" and "Saarthi" (teal-tinted), joined by a dashed line with a travelling teal dot (2.6s loop).
* Then the eligibility checklist, then a status line with a pulsing dot.

**Sliding tabs / outlet switcher:**
* Pill group on `--chip`, or on glass.
* Active state: `--active` background, `--strong` text and `inset 0 0 0 1px var(--active-b)`.
* A sliding `--ind` indicator for two-option groups such as the dialog tabs.

**Toast (mobile):** `.glass2`, radius 18, at the top. It shows a teal check, a title and "Saved just now · visible to your manager", auto-hides after 2.4s, and uses `role="status"`.

**Bottom tab bar (mobile):** a `.glass` bar 16px from the bottom edge, radius 24, with three 56px tabs (icon and label). The active tab uses `--active`.

**Portal sidebar:**
* `.glass` panel with radius 26.
* Contents: brand; 8 nav buttons (Overview, Outlets, Documents, Team, Operations, Availability, Saarthi listing, Billing), each 44px with `aria-current`, and the active icon in the accent colour; bottom links (Attendant app, Back to website); a user card with avatar, name and "Owner · N outlets".

**States** (derived — not yet in the reference; keep them consistent):
* **Loading:** skeleton bars in `--surface` with a slow opacity pulse (0.6 → 1, 1.2s); spinners only inside buttons and chips.
* **Empty:** kicker, one-line explanation and one primary action.
* **Error:** `chip-r`, a plain explanation and a ghost "Try again" button.
* **Permission denied:** `chip-s` with a lock icon, plus who to ask.

---

# 12. SIGNATURE FLOWS

## 12.1 Sign in / Create account dialog

**Opening:**
* "Sign in" opens the sign-in mode. "Join the founding 100" or any primary sign-up CTA opens the create-account mode.

**Structure, top to bottom:**
1. **Header row:**
   * A tab group with a sliding indicator: "Sign in" | "Create account".
   * A close button.
2. **Brand row:**
   * A 46px amber mark.
   * The title: "Welcome back" for sign-in, or "Create your owner account" for create-account.
   * One line of subtext. For create-account, use the founding offer line.
3. **Google button:**
   * Uses the official multicolour G.
   * Labelled "Sign in with Google" or "Sign up with Google".
   * Follows Google's colour spec: dark `#131314` / `#8E918F` / `#E3E3E3`; light `#FFFFFF` / `#747775` / `#1F1F1F`.
4. **Divider:** "or use your email".
5. **Form fields** (labels above, 46px inputs):
   * Sign-in:
     * Email or mobile number.
     * Password, with "Forgot password?" on the label row.
   * Create account:
     * Full name (placeholder "As on your PAN card").
     * Email.
     * Mobile number with a fixed **+91** prefix box: 10 digits starting with 6–9.
     * Password: at least 8 characters, with a show/hide eye button.
     * Terms checkbox.
6. **Submit button:** full-width primary.
7. **Switch line:** "New to Petrol Partner? Create an account" or "Already have an account? Sign in".

**Validation:**
* Errors appear inline under each field, using `aria-invalid` and `role="alert"`.
* The form shakes (0.42s) when submitted with errors.

**Busy state:**
* A spinner appears with "Signing in…", "Creating account…" or "Connecting to Google…".
* Both buttons are disabled.

**Success state:**
* An animated drawn check: a stroke-dash path over 0.6s.
* Title: "You are signed in", "Account created" or "Signed in with Google".
* One line of next steps.
* A primary "Continue to owner portal" button.

**Motion:**
* Scrim fades in over 0.35s. The dialog pops in over 0.55s using `--ease-out`.
* On close, both animate out over 0.26–0.28s before unmounting.
* **Never animate opacity on the overlay container.** It disables the children's `backdrop-filter` mid-animation, which looks broken. Animate the scrim and the dialog separately.

**Accessibility:**
* `role="dialog"`, `aria-modal`, `aria-labelledby`.
* Focus moves to the first field on open.
* Escape closes; so do a click on the scrim and the X button.
* Trap focus in the production build.

**Layout:**
* Max width 460px, centred.
* Scrolls inside the overlay on short screens.

## 12.2 Splash screen (website and attendant app)

**Structure:**
* Fixed full screen in `--bg`, with two orbs (accent and `--orb2`).
* Centred brand mark: a 96px glass rounded square, 84px on mobile.

**Sequence:**
1. The mark scales in from 0.6 with a −8° rotation over 0.8s.
2. Amber **liquid fills** the mark from the bottom (1.5s from 0.3s, with a sloshing surface). The icon turns `--on-accent` as it fills.
3. The "Petrol" and "Partner" words slide up from a mask, at 0.35s and 0.48s.
4. The tagline fades up at 0.8s: "Onboarding and outlet management for India's fuel stations". Mobile: "For fuel station teams across India".
5. A 180×3px loading bar fills over 2s.

**Exit:** at about 2.5s it fades out, scaling to 1.04 with an 8px blur over 0.6s, then unmounts.

**Controls:**
* A "Skip intro" ghost pill in the bottom-right (website only).
* A "Replay intro" link in the footer.
* The page's entrance animations pause while the splash shows (the `booting` class) and play once it leaves.
* Skipped entirely when motion is off or reduced motion is set.
* It follows the theme.

## 12.3 Live data patterns

* **Availability update:** setting a state resets its freshness to "Updated just now · fresh". "Confirm all unchanged" refreshes every known fuel without changing its state. Unknown stays unknown.
* **Self-running demos** (stage pills, how-it-works steps): advance about every 1.4s while motion is on. They stop once the user picks a step ("pinned").
* **Hero tilt:** up to ±6° on X and ±8° on Y, from the cursor position, throttled with `requestAnimationFrame`. Resets on mouse leave. Off when motion is reduced.
* Clear every timer, interval and animation frame on unmount.

---

# 13. MOTION SYSTEM

| Use | Duration | Easing |
|---|---|---|
| Hover (buttons, links) | 0.3s | `--ease` |
| State change (segmented buttons, switches, tabs) | 0.35–0.5s | `--ease` |
| Lift / glass transitions | 0.6s | `--ease` |
| Entrance `rise` (20px up, fade in) | 0.9s, stagger 0.08s | `--ease-out` |
| Dialog in / out | 0.55s / 0.26s | `--ease-out` / ease |
| Theme change | 0.6s | ease |
| Progress / ring fills | 1.2–1.4s | `--ease` |
| Ambient: orbs / bob / pulse / travel | 24s / 7s / 2s / 2.6s | ease-in-out / ease-out |

* Animate only `transform`, `opacity` and filter or colour where needed. Never animate layout properties.
* **Reduced motion:** under `prefers-reduced-motion: reduce`, disable all animations and transitions. Final states must still be correct: drawn checks shown, fills complete.
* Provide a "motion off" path in prototypes (the `still` class) and honour the OS setting in the app.
* Ambient loops must never distract from reading. Keep orb opacity at or below 0.28.

---

# 14. STATUS SEMANTICS (exact labels)

| Domain | State | Visual | Label text |
|---|---|---|---|
| Fuel | Available | `--av-*` button, `--ok` dot | "Available" |
| Fuel | Limited | `--li-*`, `--warn` | "Limited" |
| Fuel | Unavailable | `--un-*`, `--bad` | "Unavailable" |
| Fuel | Unknown | no selection, `--unk` dot | "Unknown · no recent update" |
| Freshness | 0–15 min | `--ok` | "Updated just now · fresh" / "Updated N min ago · fresh" |
| Freshness | 15–60 min | `--warn` | "Reported N min ago · may have changed" |
| Freshness | > 60 min | `--bad` | "Unconfirmed · last report N min ago" |
| Freshness (mobile, short) | — | same | "Just now", "N min ago", "N min · may have changed", "N min · unconfirmed", "No update yet" |
| Documents | Verified / Registry matched | `chip-t` | "Verified" |
| Documents | Manual review | `chip-a` | "Manual review" |
| Documents | Processing | `chip-s` + spinner | "Processing" |
| Documents | Rejected / Resubmit / Expired | `chip-r` | "Resubmit", "Rejected", "Expired" |
| Verification stages | — | stage pills | Uploaded → OCR read → Registry match → Reviewer → Verified |
| Saarthi | Eligible / live | `chip-t` + pulsing dot | "Eligible", "Live on Saarthi", "Synced N min ago" |
| Saarthi | Not eligible | `chip-s` | "Not eligible yet", "N conditions left…" |
| Maintenance | In progress / Open, Scheduled, Closed | `chip-a`, `chip-s`, `chip-t` | as written |

* Unknown is **never** shown as available.
* Discovery metrics from Saarthi are never labelled as sales.

---

# 15. CONTENT AND VOICE (INDIA ONLY)

* **Voice:** plain, calm and confident. Use short sentences and sentence case. Address the owner as "you". No hype, no exclamation marks.
* **Market:** India only. Nothing from outside India in copy, formats, imagery or examples.
* **Money:**
  * Rupees with `en-IN` grouping (₹1,499 · ₹3,747.50). Show paise only when non-zero.
  * Store and calculate in paise integers (149900 / 74950).
  * Show prices as "+ GST", with tax shown before payment.
* **Pricing facts:** ₹1,499 per outlet per month. Founding 100: 50% off the first outlet for 12 consecutive months, for the first 100 eligible owner accounts. Additional outlets are charged at the standard rate.
* **Phone and identity:**
  * Phone numbers use a fixed +91 prefix and a 10-digit mobile number.
  * Documents are named PAN, GSTIN, CIN, dealership agreement, PESO licence, Legal Metrology verification and trade licence.
  * Employee Aadhaar and PAN are never mandatory.
* **Time:** 12-hour times in lower case ("6:02 am"); dates as "3 December 2026".
* **Sample data:**
  * Indian names, for example Arjun R. (owner), Ravi K., Suresh P., Anita M., Neha S., Vikram J., Farhan A.
  * Indian places, for example Highway Outlet · NH-48, Gurugram and City Outlet · Pune.
* **Saarthi boundary:**
  * Petrol Partner never shows a map, nearby search, routing or navigation.
  * It shares only public outlet data (location, fuel types, hours, time-stamped availability).
  * It never shares documents, staff records, PAN or KYC.
  * The website footer says: "Map, discovery and navigation are provided by Saarthi."
* **Never invent** statistics, testimonials, customer or partner logos, ratings, "trusted by" claims, legal guarantees or OMC partnerships. Missing facts become `[PLACEHOLDER]` and are raised with Sir.
* **Footer:** "© 2026 VorldX · Made for India's fuel stations".

---

# 16. ACCESSIBILITY CHECKLIST

* Use real `<button>`, `<a href>`, `<input>` and `<label for>` elements. Never put `onClick` on a `div` or `span`.
* Touch targets are at least 44×44px. Focus is visible (`:focus-visible` with a 2px `--link` outline, offset 3px).
* Icon-only buttons have an `aria-label`. Toggles use `aria-pressed`; disclosure controls use `aria-expanded`. The current nav item uses `aria-current`.
* Live values (totals, toasts) use `aria-live="polite"` or `role="status"`. Errors use `role="alert"`.
* Never rely on colour alone: always pair it with a text label and, where useful, a shape or icon.
* Contrast passes in **both** themes, including text over photos (use scrims or glass).
* Respect reduced motion. No content may depend on hover alone; every hover reveal also needs focus or a tap path.

---

# 17. RESPONSIVE RULES

* Use fluid widths, `clamp()` type and flex-wrap or grid with `minmax(0, 1fr)`.
* Breakpoints: collapse to one column at 980px for the website bento and steps, and at 1100px for the portal bento and three-column lists. At 860px the portal sidebar spans the full width.
* There is no horizontal page scroll at 360px width. Wide tables scroll inside their own box.
* Headers and toolbars wrap; they never overflow.
* Check desktop (1440), laptop (1280), tablet (768) and phone (390 and 360) before calling UI work done.

---

# 18. IMPLEMENTING IN THE APP (Next.js + React + Tailwind)

* **Tokens:** import `tokens.css` (or its contents) once in the global stylesheet. Map the tokens into Tailwind so classes stay semantic. Adapt this to the installed Tailwind version (`theme.extend` in v3, `@theme` in v4):

  ```js
  colors: {
    bg: 'var(--bg)', text: 'var(--text)', muted: 'var(--muted)', subtle: 'var(--subtle)', strong: 'var(--strong)',
    accent: 'var(--accent)', 'on-accent': 'var(--on-accent)', link: 'var(--link)', line: 'var(--line)',
    ok: 'var(--ok)', warn: 'var(--warn)', bad: 'var(--bad)', unk: 'var(--unk)',
  },
  fontFamily: { display: ['var(--font-display)'], body: ['var(--font-body)'] },
  borderRadius: { tile: '28px', panel: '34px', inner: '22px', row: '16px', field: '12px' },
  transitionTimingFunction: { std: 'cubic-bezier(.2,.8,.2,1)', out: 'cubic-bezier(.16,1,.3,1)' },
  ```

* **Glass and complex recipes:** keep `.glass`, `.glass2`, `.dialog`, `.orb`, the keyframes and the like as named component classes (from `tokens.css`) rather than long utility strings.
* **Fonts:** load Inter and Space Grotesk via `next/font`, and expose them as `--font-body` and `--font-display`.
* **Theme:** the inline pre-paint script (section 4) plus a small `useTheme` hook that toggles `data-theme` and writes `pp-theme`.
* **Components:** build them once in the shared UI module: Button, IconButton, ThemeToggle, GlassCard/Tile, Kicker/SectionHeading, Chip, Tag, SegmentedAvailability, Switch, Stepper, ProgressBar, VerificationRing, Avatar(Stack), Tabs/OutletSwitcher, AuthDialog, Splash, Toast and BottomTabBar. Domain modules compose them and never restyle them locally.
* **Client vs server:** avoid `"use client"` unless the component is interactive. Animations should be CSS-first. Add an animation library only with Sir's approval.
* Where Saarthi already has shared UI or design tokens, align with them (roadmap rule). If they conflict with this skill, ask Sir which one wins.

---

# 19. PAGE TEMPLATES

**Website:**
1. Splash.
2. Sticky glass header.
3. Split hero:
   * Left: an eyebrow chip with the founding offer, an H1 with an accent span, the lead, two CTAs, and a 3-item trust list with icons.
   * Right: a tilting glass-framed photo with three bobbing chips.
4. Product bento:
   * Verification tile: `span-4 row-2`.
   * Availability tile: `span-2`, with an image header.
   * Team tile: `span-2`.
   * Saarthi tile: `span-6`, full image.
5. How it works: three steps on a track, auto-advancing.
6. Pricing: a glass panel with the price, a founding box and the calculator.
7. CTA band: glass with an orb.
8. Footer.
9. Auth dialog, opened from the header and CTAs.

**Owner portal:**
1. Sidebar.
2. Header:
   * Kicker "Overview".
   * H1 greeting "Good evening, Arjun".
   * A one-line summary.
   * Outlet switcher pills.
   * Theme toggle, notifications (with an accent dot) and the primary "Add outlet".
3. Bento:
   * Verification (3 columns) and Saarthi listing with visibility switch (3).
   * Fuel availability (4) and On shift (2).
   * Coming up tabs, Renewals / Maintenance (6).

**Attendant app (mobile, 390 wide):**
1. Splash.
2. A glass identity card: avatar, name, on-shift dot with outlet, and the theme toggle.
3. H1 "Fuel availability" plus one helper line.
4. One glass card per fuel, with 3-column 52px state buttons and short freshness text.
5. A full-width primary "Nothing changed — confirm all".
6. The toast.
7. A bottom tab bar: Availability, Checklist, Attendance.

---

# 20. DO / DON'T

**Do:**
* Reuse tokens and components.
* Keep 3–5 tiles per bento.
* Put glass over orbs or photos.
* Use one amber CTA per view region.
* Label every status in words.
* Test both themes and reduced motion.

**Don't:**
* Add new hues, gradient washes, neon glows or a third accent.
* Use left-border "accent" cards, emoji or stock icon fonts.
* Use pure-black or pure-white panels without glass.
* Put text on a photo without a scrim.
* Animate the overlay's opacity.
* Use `vh`-locked sidebars or hover-only interactions.
* Use fake numbers or OMC branding.

---

# 21. UI DEFINITION OF DONE

Before finishing any UI task, confirm:

1. **Tokens:** only tokens are used, with no stray hex values or new values without a reason.
2. **Themes:** both themes work and both pass contrast checks, including text over images.
3. **States:** loading, empty, error and permission-denied states exist and match section 11.
4. **Motion:** it follows section 13, honours reduced motion, and every timer is cleaned up.
5. **Accessibility:** section 16 passes; the keyboard path works end to end.
6. **Responsiveness:** layout checked at 1440, 1280, 768, 390 and 360 with no horizontal scroll.
7. **Copy:** it follows section 15. India-only formats, no invented claims, the Saarthi boundary is respected and status labels match section 14 exactly.
8. **Reuse:** components come from the shared UI module, with no duplicate one-off styles.
9. **Verification:** you actually ran or rendered the change where possible. Say plainly what was not visually verified.

---

# 22. CHANGING THIS SYSTEM

* Change the design system only when Sir approves.
* Update `tokens.css`, the matching `reference/` file and this document **together**, and note the change and date at the top of this section.
* Do not fork per-page variants. If a screen needs something new, add it here as a reusable pattern first.

Always address the user as **Sir**.
