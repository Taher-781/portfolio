// Generates favicon.svg, favicon-32.png, apple-touch-icon.png and og.png into /public.
// Run with: npm run images  (re-run after changing name/title)
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const out = (f) => fileURLToPath(new URL(`../public/${f}`, import.meta.url));

const BG = '#0b0f14';
const SURFACE = '#11171e';
const BORDER = '#243040';
const FG = '#e6edf3';
const MUTED = '#9aa8b7';
const ACCENT = '#2dd4bf';
const SANS = "Inter, 'Segoe UI', Arial, sans-serif";
const MONO = "'JetBrains Mono', Consolas, 'Courier New', monospace";

const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="${BG}"/>
  <rect x="2" y="2" width="60" height="60" rx="12" fill="none" stroke="${BORDER}" stroke-width="2"/>
  <text x="32" y="42" text-anchor="middle" font-family="${MONO}" font-size="28" font-weight="700" fill="${ACCENT}">TJ</text>
</svg>`;

const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
      <path d="M48 0H0V48" fill="none" stroke="${BORDER}" stroke-width="1"/>
    </pattern>
    <radialGradient id="fade" cx="0.25" cy="0.2" r="0.9">
      <stop offset="0" stop-color="#fff" stop-opacity="0.5"/>
      <stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </radialGradient>
    <mask id="m"><rect width="1200" height="630" fill="url(#fade)"/></mask>
  </defs>
  <rect width="1200" height="630" fill="${BG}"/>
  <rect width="1200" height="630" fill="url(#grid)" mask="url(#m)"/>
  <circle cx="92" cy="120" r="7" fill="${ACCENT}"/>
  <text x="112" y="128" font-family="${MONO}" font-size="24" fill="${ACCENT}">Cloud Engineer · OneUp Networks</text>
  <text x="80" y="250" font-family="${SANS}" font-size="84" font-weight="700" fill="${FG}">Taher Jhabuawala</text>
  <text x="80" y="320" font-family="${SANS}" font-size="34" fill="${MUTED}">AWS · Azure · Windows Server · PowerShell &amp; Python · Networking</text>
  <rect x="80" y="400" width="1040" height="130" rx="16" fill="${SURFACE}" stroke="${BORDER}" stroke-width="2"/>
  <text x="112" y="452" font-family="${MONO}" font-size="26" fill="${ACCENT}">PS&gt; <tspan fill="${FG}">Get-Scope</tspan></text>
  <text x="112" y="496" font-family="${MONO}" font-size="26" fill="${MUTED}">100+ servers · multiple US-based clients · Vadodara, IN (remote)</text>
</svg>`;

await writeFile(out('favicon.svg'), favicon);
await sharp(Buffer.from(favicon)).resize(32, 32).png().toFile(out('favicon-32.png'));
await sharp(Buffer.from(favicon)).resize(180, 180).png().toFile(out('apple-touch-icon.png'));
await sharp(Buffer.from(og)).png({ compressionLevel: 9 }).toFile(out('og.png'));
console.log('Generated favicon.svg, favicon-32.png, apple-touch-icon.png, og.png');
