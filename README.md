# AURA — Scroll-Driven Product Landing Page

A cinematic, scroll-scrubbed product page for a fictional water bottle brand
("AURA"). Scrolling the hero section drives a 150-frame image sequence like a
scrubbable video (Apple-style), synced with 3D typography, a sequential
product-info panel, and particle "blast" effects — no video decoding, no
scroll jank.

## File structure

```
aura-landing/
├── index.html     Markup only
├── style.css       All styles (design tokens, layout, animations)
├── script.js       All behavior (frame scrubber, scroll sync, particles)
└── frames/         150 JPEGs (frame_0001.jpg … frame_0150.jpg)
```

Keep all four items in the same folder — `index.html` loads `style.css`,
`script.js`, and `frames/*.jpg` via relative paths.

## Running it locally

Opening `index.html` directly via `file://` will work in most browsers, but
some (Chrome in particular) block `fetch`/image preloading from `file://` in
certain configurations. The safest way to preview is a local static server:

**In VS Code:**
1. Install the **Live Server** extension (by Ritwick Dey).
2. Right-click `index.html` → **Open with Live Server**.

**Or from a terminal, in this folder:**
```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## How the scroll-scrub works

- `#hero-pin-wrap` is a tall (`420vh`) container; `#hero-stage` inside it is
  `position: sticky`, so it stays pinned in the viewport while you scroll
  through the wrapper's height.
- `script.js` preloads all 150 JPEGs in `frames/`, then on every scroll tick
  computes `frame = scrollProgress * 149` and draws that frame to a
  `<canvas>` with `drawImage` — a plain raster blit, not a video seek, so it
  stays smooth.
- All hero UI (the assembling wordmark, the info panel, the final logo, the
  particle bursts) is driven off that **same frame number** in
  `updateHero(frame)`, so nothing can drift out of sync with what's on
  screen. The exact frame ranges for each moment are documented at the top of
  that function in `script.js`.

## Customizing

| What | Where |
|---|---|
| Colors, fonts, spacing | CSS custom properties at the top of `style.css` (`:root { --signal, --paper, ... }`) |
| Copy (headlines, spec sheet, callout text) | `index.html` — plain text/HTML, no build step |
| Info panel content & timing | `CHAPTERS` array in `script.js` (`range: [inStart, inEnd, outStart, outEnd]` in frame numbers) |
| Number of frames / frame path | `FRAME_COUNT` and `FRAME_PATH` constants at the top of `script.js` |
| Re-extracting frames from a new source video | `ffmpeg -i source.mp4 -vf "fps=15,scale=1600:900" frames/frame_%04d.jpg` |

## Dependencies

- [GSAP](https://gsap.com/) + ScrollTrigger, loaded from cdnjs in `index.html`
  (requires an internet connection — no local copy is bundled)
- Google Fonts: Unbounded, Space Grotesk, Inter, IBM Plex Mono

## Browser support

Modern evergreen browsers (Chrome, Edge, Safari, Firefox). Respects
`prefers-reduced-motion` — animations and particle effects are disabled for
users who have that OS setting on.
