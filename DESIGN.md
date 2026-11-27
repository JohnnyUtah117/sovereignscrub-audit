# Design Brief

## Direction

Forensic Instrument — a dark, dense, evidence-locker security console where every finding is graded and every hash is legible.

## Tone

Serious industrial/utilitarian; trust through restraint, precision and clear severity coding, not decoration.

## Differentiation

Redaction-bar motif: sensitive values render as black blocks that sweep away on scrub, with mono cyan hashes as proof.

## Color Palette

| Token       | OKLCH          | Role                                         |
| ----------- | -------------- | -------------------------------------------- |
| background  | 0.16 0.012 255 | Graphite page, faint grid (`bg-grid`)        |
| foreground  | 0.94 0.008 95  | Bone-white text                              |
| card        | 0.205 0.014 255| Panels, tables, header                       |
| primary     | 0.90 0.025 95  | Bone buttons (dark text) — main CTA          |
| accent      | 0.78 0.11 215  | Verification cyan: hashes, CIDs, focus, active tab |
| muted       | 0.235 0.015 255| Subtle fills; muted-foreground 0.72 for secondary text |
| success     | 0.76 0.14 160  | Severity LOW, PDP verified                   |
| warning     | 0.80 0.15 75   | Severity HIGH, pending, expiry banner        |
| destructive | 0.66 0.21 25   | Severity CRITICAL, errors, failed PDP        |

## Typography

- Display: Space Grotesk — headings, brand, numerals (credit balance)
- Body: DM Sans — UI labels, paragraphs; Mono: JetBrains Mono — hashes, CIDs, principals, badges
- Scale: hero `text-3xl md:text-4xl font-semibold tracking-tight`, h2 `text-xl font-semibold`, label `.label-caps`, body `text-sm md:text-base`

## Elevation & Depth

Layered graphite surfaces (background < card < popover) separated by 1px borders; shadows `shadow-subtle`/`shadow-elevated` are dark and tight, never glowing.

## Structural Zones

| Zone    | Background                 | Border      | Notes                                                  |
| ------- | -------------------------- | ----------- | ------------------------------------------------------ |
| Header  | `bg-card` + `shadow-subtle`| `border-b`  | Brand left, credits + tier badge + II sign-in right    |
| Banners | tinted warning/destructive 12% | `border-b` | Session-expiry/error strips under header, icon + action |
| Tabs    | `bg-background`            | `border-b`, cyan 2px active underline | Inspector, OSDP, Ledger, Admin (admin only)   |
| Content | `bg-background bg-grid`; panels `bg-card` | `border` | Two-column on lg (dropzone / findings), stacked on mobile |
| Footer  | `bg-muted/40`              | `border-t`  | "Zero-upload · client-side only" mono note             |

## Spacing & Rhythm

Dense 12–16px inside panels, 24px between panels, 32px page padding on desktop and 16px on mobile; tables use compact 40px rows.

## Component Patterns

- Buttons: 6px radius; primary bone fill, secondary graphite with border, destructive red; hover lifts lightness slightly
- Cards: `rounded-lg bg-card border shadow-subtle`; findings rows carry 3px left severity rule (`rule-low|high|critical`)
- Badges: `.severity-low|high|critical` mono uppercase tinted pills; PDP status reuses success/warning/destructive/muted
- Hash/CID: `.hash-text` with copy button; dropzone uses `.dropzone` + `data-active`
- Empty/loading/error: dashed muted panel with icon + one-line guidance; skeleton rows use `bg-muted`; errors use destructive banner with retry

## Motion

- Entrance: `animate-fade-up` 0.35s on panels, staggered 50ms
- Hover: `transition-smooth` 0.3s color/border changes only
- Decorative: `animate-redact-sweep` on scrub completion, `animate-scan-line` over dropzone while hashing

## Constraints

- Dark theme only (`:root` and `.dark` identical); severity always paired with text label, never color alone
- Token-only colors; no raw hex, no glow shadows, no purple/blue gradients
- No upload imagery implying server transfer; copy always stresses local processing

## Signature Detail

Black redaction bars (`.redaction-bar`) over sensitive metadata values, wiped by the scrub action — a document-forensics motif.
