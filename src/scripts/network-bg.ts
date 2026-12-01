/**
 * "Living network" background.
 *
 * A fixed, decorative <canvas> behind the page shows drifting nodes and faint
 * links. A cloud "packet" hops node-to-node toward a point driven by scroll
 * progress, leaving a comet trail and lighting the links it crosses. When it
 * reaches a newly active section, ripples spread through the network.
 *
 * Accessibility: the canvas is aria-hidden with no pointer events. After every
 * frame, a "text-safe mask" caps the canvas opacity inside each text box that
 * isn't on an opaque card, so body text keeps WCAG AA contrast no matter what
 * passes behind it. With prefers-reduced-motion, one static frame is drawn.
 *
 * Every tunable value lives in CONFIG below.
 */

// ---------------------------------------------------------------------------
// Tunable constants
// ---------------------------------------------------------------------------

export const CONFIG = {
  nodes: {
    /** Node count at >= referenceWidth. Scales down linearly with viewport width. */
    desktop: 45,
    /** Node count on phones (< mobileBreakpoint px). Also the minimum anywhere. */
    mobile: 20,
    referenceWidth: 1440,
    mobileBreakpoint: 640,
    /** Multiplier when navigator.hardwareConcurrency <= 4. */
    lowPowerFactor: 0.6,
    /** Drift speed in px/frame. */
    drift: 0.3,
    radius: 2,
    alpha: 0.3,
  },
  links: {
    /** Nodes closer than this (px) are linked. Also the packet's max hop length. */
    distance: 150,
    /** Alpha of the shortest link; fades to 0 at `distance`. */
    maxAlpha: 0.2,
    width: 1,
  },
  packet: {
    radius: 12,
    haloRadius: 18,
    haloAlpha: 0.14,
    /** Base travel speed along a link, px/frame. */
    speed: 3.4,
    /** Speed when far from the target Y, px/frame. */
    maxSpeed: 7,
    /** Extra cost per px of hop length when choosing the next node. */
    hopPenalty: 0.15,
    /** How many recently visited nodes to avoid (prevents loops). */
    avoidRecent: 4,
    /** Nodes within this radius (px) brighten and grow. */
    glowRadius: 70,
    /**
     * "Bridge hop": when no linked neighbour gets closer to the target and the
     * packet is still farther than `bridgeWhenFarther` px away, it may hop up to
     * `bridgeMaxHop` x link distance to a closer node, so sparse networks don't trap it.
     */
    bridgeWhenFarther: 90,
    bridgeMaxHop: 2.2,
  },
  trail: {
    /** Number of head positions kept. */
    length: 70,
    minWidth: 1,
    maxWidth: 6,
    maxAlpha: 0.55,
  },
  litLink: {
    width: 2,
    alpha: 0.85,
    /** Frames for a traversed link to fade out. */
    fadeFrames: 100,
  },
  ripple: {
    rings: 3,
    /** Radius offset between consecutive rings, px. */
    stagger: 14,
    /** Growth, px/frame. */
    speed: 2.6,
    maxRadius: 130,
    startAlpha: 0.7,
    width: 2,
    /** Nodes within this distance (px) of a ring's edge flash. */
    waveBand: 12,
    /** Max extra node radius while a ring passes, px. */
    nodeGrow: 3,
    maxActive: 9,
  },
  /** Gap (px) between the packet's vertical range and the viewport edges (top gap starts below the sticky header). */
  targetMargin: 30,
  /** Packet must be within this many px of a section's target Y to "arrive". */
  arrivalTolerance: 60,
  /** A section becomes active when its top passes this fraction of the viewport height. */
  activationLine: 0.35,
  tag: {
    /** How long the "connected" tag stays visible, ms (plus CSS fade in/out). */
    holdMs: 1500,
  },
  /** Cap on devicePixelRatio for canvas resolution. */
  dprCap: 2,
  /** Padding (px) around text boxes protected by the contrast mask. */
  maskPadding: 4,
  /** Extra mask height below each box: covers the 14px scroll-reveal slide-in (global.css). */
  maskRevealOffset: 16,
  /** WCAG contrast ratios the mask preserves (plus a small safety margin). */
  contrast: { normal: 4.5, large: 3, margin: 0.1 },
} as const;

/**
 * Sections in page order. `num` matches the "01 / about" labels in the page
 * headings. `ms` is a purely decorative latency shown in the "connected" tag.
 */
export const SECTIONS = [
  { id: 'about', num: '01', ms: 8 },
  { id: 'skills', num: '02', ms: 14 },
  { id: 'experience', num: '03', ms: 21 },
  { id: 'projects', num: '04', ms: 27 },
  { id: 'education', num: '05', ms: 30 },
  { id: 'contact', num: '06', ms: 33 },
] as const;

// ---------------------------------------------------------------------------
// Types and small helpers
// ---------------------------------------------------------------------------

type RGB = [number, number, number];

interface NetNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface Ripple {
  x: number;
  y: number;
  /** Current radius; negative values are "not started yet" (stagger). */
  r: number;
}

interface SectionInfo {
  id: string;
  ms: number | null; // null = no arrival event (the hero)
  top: number; // document Y
  targetY: number; // packet target Y (viewport px) when this section activates
}

interface MaskRect {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Max canvas alpha allowed inside this rect. */
  cap: number;
  /** Precomputed destination-out fill (alpha = 1 - cap). */
  style: string;
  /** true = viewport coordinates (fixed UI); false = document coordinates. */
  fixed: boolean;
}

const clamp = (v: number, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);
const rgba = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;

/** Normalises any CSS colour string to RGB using the canvas colour parser. */
function parseColor(ctx: CanvasRenderingContext2D, value: string, fallback: RGB): RGB {
  ctx.fillStyle = '#000';
  ctx.fillStyle = value.trim() || '#000';
  const s = String(ctx.fillStyle);
  if (s.startsWith('#') && s.length === 7) {
    return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
  }
  const m = s.match(/[\d.]+/g);
  return m && m.length >= 3 ? [+m[0], +m[1], +m[2]] : fallback;
}

/** WCAG relative luminance. */
function luminance([r, g, b]: RGB): number {
  const f = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function contrast(a: RGB, b: RGB): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/**
 * Highest canvas alpha at which `text` keeps `ratio` contrast against the page
 * background tinted by any of the colours the effect draws with.
 */
function safeAlpha(text: RGB, bg: RGB, inks: RGB[], ratio: number): number {
  const ok = (a: number) => inks.every((ink) => contrast(text, mix(bg, ink, a)) >= ratio);
  if (!ok(0)) return 0;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    if (ok(mid)) lo = mid;
    else hi = mid;
  }
  return Math.max(0, lo - 0.01);
}

/** Element box in document coordinates, ignoring CSS transforms (e.g. scroll-reveal offsets). */
function docBox(el: HTMLElement) {
  let x = 0;
  let y = 0;
  let n: HTMLElement | null = el;
  while (n) {
    x += n.offsetLeft;
    y += n.offsetTop;
    n = n.offsetParent as HTMLElement | null;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

/** Cloud glyph centred on (0,0), ~13 x 9 px: union of three bumps and a flat base. */
function cloudPath(): Path2D {
  const p = new Path2D();
  const bump = (cx: number, cy: number, r: number) => {
    p.moveTo(cx + r, cy);
    p.arc(cx, cy, r, 0, Math.PI * 2);
  };
  bump(-3.4, 1, 2.6);
  bump(0, -1.2, 3.5);
  bump(3.5, 1.1, 2.4);
  p.rect(-3.4, 0.6, 6.9, 3);
  return p;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

export function initNetworkBackground(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-net-canvas]');
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) return;

  const root = document.documentElement;
  const tagEl = document.querySelector<HTMLElement>('[data-net-tag]');
  const tagSection = tagEl?.querySelector<HTMLElement>('[data-net-tag-section]');
  const indexNav = document.querySelector<HTMLElement>('[data-net-index]');
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const cloud = cloudPath();

  // --- state ---------------------------------------------------------------
  let reduced = motionQuery.matches;
  let vw = 0;
  let vh = 0;
  let frame = 0;
  let rafId = 0;
  let running = false;
  let staticQueued = false;

  let nodes: NetNode[] = [];
  let sections: SectionInfo[] = [];
  let masks: MaskRect[] = [];
  let maxScroll = 1;
  // Vertical range the scroll target maps onto: [yTop, yTop + ySpan].
  let yTop = CONFIG.targetMargin;
  let ySpan = 0;

  // Packet: sits on node `from`; while moving, travels to `to` (fraction `f`).
  let from = 0;
  let to = -1;
  let f = 0;
  let recent: number[] = [];
  const head = { x: 0, y: 0 };
  const target = { x: 0, y: 0 };
  // Trail as a ring buffer of x,y pairs (no per-frame allocation).
  const trailBuf = new Float32Array(CONFIG.trail.length * 2);
  let trailStart = 0;
  let trailCount = 0;
  const litLinks = new Map<number, number>(); // linkKey(a,b) -> frames left

  // Reusable buffers for the link pass (sized when nodes are built).
  let linkBuf = new Float32Array(0);
  let linkBucket = new Uint8Array(0);
  const LINK_BUCKETS = 5;

  // Reusable buffers for highlighted nodes.
  const hiIdx = new Uint16Array(256);
  const hiGlow = new Float32Array(256);
  const hiWave = new Float32Array(256);

  // Styles precomputed per theme so the frame loop doesn't build strings.
  let linkStyles: string[] = [];
  let trailStyles: string[] = [];
  let nodeStyle = '';
  let netSolid = '';
  let haloStyle = '';
  const capCache = new Map<string, number>();
  let ripples: Ripple[] = [];
  let lastFired = -1;
  let tagTimer = 0;

  // Colours (read from CSS variables; refreshed on theme change).
  let cNet: RGB = [59, 130, 246];
  let cTrail: RGB = [45, 212, 191];
  let cBg: RGB = [11, 15, 20];
  const cWhite: RGB = [255, 255, 255];

  // --- setup ---------------------------------------------------------------

  function readColors() {
    const cs = getComputedStyle(root);
    cNet = parseColor(ctx!, cs.getPropertyValue('--net-accent'), cNet);
    cTrail = parseColor(ctx!, cs.getPropertyValue('--net-trail'), cTrail);
    cBg = parseColor(ctx!, cs.getPropertyValue('--bg'), cBg);
    capCache.clear();
    linkStyles = Array.from({ length: LINK_BUCKETS }, (_, k) =>
      rgba(cNet, (CONFIG.links.maxAlpha * (k + 1)) / LINK_BUCKETS),
    );
    const L = CONFIG.trail.length;
    trailStyles = Array.from({ length: L }, (_, i) => {
      const t = i / (L - 1);
      return rgba(cTrail, CONFIG.trail.maxAlpha * t * t);
    });
    nodeStyle = rgba(cNet, CONFIG.nodes.alpha);
    netSolid = rgba(cNet, 1);
    haloStyle = rgba(cNet, CONFIG.packet.haloAlpha);
  }

  function nodeCount(): number {
    const n = CONFIG.nodes;
    let count =
      vw < n.mobileBreakpoint ? n.mobile : Math.round(n.desktop * Math.min(1, vw / n.referenceWidth));
    count = Math.max(n.mobile, count);
    if ((navigator.hardwareConcurrency || 8) <= 4) count = Math.round(count * n.lowPowerFactor);
    return Math.max(10, count);
  }

  function buildNodes() {
    const count = nodeCount();
    nodes = Array.from({ length: count }, () => {
      const a = Math.random() * Math.PI * 2;
      const s = CONFIG.nodes.drift * (0.5 + Math.random() * 0.5);
      return { x: Math.random() * vw, y: Math.random() * vh, vx: Math.cos(a) * s, vy: Math.sin(a) * s };
    });
    const pairs = (count * (count - 1)) / 2;
    linkBuf = new Float32Array(pairs * 4);
    linkBucket = new Uint8Array(pairs);
  }

  function sizeCanvas() {
    vw = root.clientWidth;
    vh = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, CONFIG.dprCap);
    canvas!.width = Math.round(vw * dpr);
    canvas!.height = Math.round(vh * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /** Cache everything that needs layout reads: section offsets, scroll range, contrast masks. */
  function cacheLayout() {
    maxScroll = Math.max(1, root.scrollHeight - vh);
    const header = document.querySelector<HTMLElement>('body > header');
    yTop = (header?.offsetHeight ?? 0) + CONFIG.targetMargin;
    ySpan = Math.max(0, vh - yTop - CONFIG.targetMargin);
    const line = vh * CONFIG.activationLine;

    const list: SectionInfo[] = [];
    const hero = document.getElementById('top');
    if (hero) list.push({ id: 'top', ms: null, top: 0, targetY: yTop });
    for (const s of SECTIONS) {
      const el = document.getElementById(s.id);
      if (!el) continue;
      const top = docBox(el).y;
      const p = clamp((top - line) / maxScroll);
      list.push({ id: s.id, ms: s.ms, top, targetY: yTop + p * ySpan });
    }
    sections = list;
    buildMasks();
  }

  /** Builds the text-safe mask: every text box not on an opaque card, plus fixed UI. */
  function buildMasks() {
    const inks = [cNet, cTrail, cWhite];
    const { normal, large, margin } = CONFIG.contrast;
    const pad = CONFIG.maskPadding;
    const capFor = (color: string, isLarge: boolean) => {
      const key = color + '|' + isLarge;
      let cap = capCache.get(key);
      if (cap === undefined) {
        cap = safeAlpha(parseColor(ctx!, color, [128, 128, 128]), cBg, inks, (isLarge ? large : normal) + margin);
        capCache.set(key, cap);
      }
      return cap;
    };
    const styleFor = (cap: number) => 'rgba(0,0,0,' + (1 - cap).toFixed(3) + ')';

    const out: MaskRect[] = [];
    const candidates = document.querySelectorAll<HTMLElement>(
      'main h1, main h2, main h3, main p, main li, main dt, main dd, main label, footer p',
    );
    for (const el of candidates) {
      if (el.closest('.card') || el.offsetWidth === 0) continue;
      // Only elements that directly hold visible text (avoids masking wrappers).
      const hasText = Array.from(el.childNodes).some(
        (n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim() !== '',
      );
      if (!hasText) continue;
      const cs = getComputedStyle(el);
      const size = parseFloat(cs.fontSize);
      const isLarge = size >= 24 || (size >= 18.66 && parseInt(cs.fontWeight, 10) >= 700);
      const b = docBox(el);
      const h = b.h + pad * 2 + CONFIG.maskRevealOffset;
      const cap = capFor(cs.color, isLarge);
      out.push({ x: b.x - pad, y: b.y - pad, w: b.w + pad * 2, h, cap, style: styleFor(cap), fixed: false });
    }

    // Fixed UI that floats over the canvas: the sticky header and the section index.
    const rs = getComputedStyle(root);
    const uiCap = Math.min(
      capFor(rs.getPropertyValue('--fg'), false),
      capFor(rs.getPropertyValue('--muted'), false),
      capFor(rs.getPropertyValue('--accent'), false),
    );
    const header = document.querySelector<HTMLElement>('body > header');
    if (header) {
      out.push({ x: 0, y: 0, w: vw, h: header.offsetHeight, cap: uiCap, style: styleFor(uiCap), fixed: true });
    }
    if (indexNav && indexNav.offsetWidth > 0) {
      const r = indexNav.getBoundingClientRect();
      out.push({
        x: r.left - pad,
        y: r.top - pad,
        w: r.width + pad * 2,
        h: r.height + pad * 2,
        cap: uiCap,
        style: styleFor(uiCap),
        fixed: true,
      });
    }
    masks = out;
  }

  // --- scroll-derived values ---------------------------------------------

  function progress(scrollY: number) {
    return clamp(scrollY / maxScroll);
  }

  function activeIndex(scrollY: number): number {
    if (scrollY >= maxScroll - 2) return sections.length - 1;
    const line = scrollY + vh * CONFIG.activationLine;
    let idx = 0;
    for (let i = 0; i < sections.length; i++) if (sections[i].top <= line) idx = i;
    return idx;
  }

  function updateTarget(scrollY: number) {
    const p = progress(scrollY);
    target.y = yTop + p * ySpan;
    target.x = vw * 0.5 + Math.sin(p * 9 + frame * 0.012) * vw * 0.3;
  }

  // --- packet routing -----------------------------------------------------

  const linkKey = (a: number, b: number) => (a < b ? a * 4096 + b : b * 4096 + a);

  function nearestNode(x: number, y: number, exclude = -1): number {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      if (i === exclude) continue;
      const d = dist(nodes[i].x, nodes[i].y, x, y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  /** Picks the neighbour that best approaches the target; avoids recently visited nodes when possible. */
  function chooseNext() {
    const a = nodes[from];
    const L = CONFIG.links.distance;
    if (tryBridge()) return;
    for (const avoid of [true, false]) {
      let best = -1;
      let bestScore = Infinity;
      for (let j = 0; j < nodes.length; j++) {
        if (j === from || (avoid && recent.includes(j))) continue;
        const b = nodes[j];
        const hop = dist(a.x, a.y, b.x, b.y);
        if (hop > L) continue;
        const score = dist(b.x, b.y, target.x, target.y) + CONFIG.packet.hopPenalty * hop;
        if (score < bestScore) {
          bestScore = score;
          best = j;
        }
      }
      if (best !== -1) {
        to = best;
        f = 0;
        litLinks.set(linkKey(from, to), CONFIG.litLink.fadeFrames);
        return;
      }
    }
    // Isolated node: head for the nearest node instead.
    to = nearestNode(a.x, a.y, from);
    f = 0;
  }

  /**
   * If the packet is far from the target and no linked neighbour is closer to it,
   * take one longer hop to the best closer node. Returns true if a hop was chosen.
   */
  function tryBridge(): boolean {
    const a = nodes[from];
    const L = CONFIG.links.distance;
    const { hopPenalty, bridgeWhenFarther, bridgeMaxHop } = CONFIG.packet;
    const here = dist(a.x, a.y, target.x, target.y);
    if (here <= bridgeWhenFarther) return false;

    let best = -1;
    let bestScore = Infinity;
    for (let j = 0; j < nodes.length; j++) {
      if (j === from) continue;
      const b = nodes[j];
      const hop = dist(a.x, a.y, b.x, b.y);
      const there = dist(b.x, b.y, target.x, target.y);
      if (hop <= L && there < here) return false; // a normal hop makes progress
      if (hop > L * bridgeMaxHop || there >= here - 20) continue;
      const score = there + hopPenalty * hop;
      if (score < bestScore) {
        bestScore = score;
        best = j;
      }
    }
    if (best === -1) return false;
    to = best;
    f = 0;
    litLinks.set(linkKey(from, to), CONFIG.litLink.fadeFrames);
    return true;
  }

  function placePacketAtTarget() {
    from = Math.max(0, nearestNode(target.x, target.y));
    to = -1;
    f = 0;
    recent = [];
    trailCount = 0;
    trailStart = 0;
    head.x = nodes[from]?.x ?? 0;
    head.y = nodes[from]?.y ?? 0;
  }

  function stepPacket() {
    if (!nodes.length) return;
    if (to === -1) chooseNext();
    if (to !== -1) {
      const a = nodes[from];
      const b = nodes[to];
      const len = Math.max(1, dist(a.x, a.y, b.x, b.y));
      const { speed, maxSpeed } = CONFIG.packet;
      const far = clamp(Math.abs(head.y - target.y) / (vh * 0.35));
      f += (speed + (maxSpeed - speed) * far) / len;
      litLinks.set(linkKey(from, to), CONFIG.litLink.fadeFrames);
      if (f >= 1) {
        recent.push(from);
        if (recent.length > CONFIG.packet.avoidRecent) recent.shift();
        from = to;
        to = -1;
        f = 0;
      }
    }
    const a = nodes[from];
    const b = to === -1 ? a : nodes[to];
    head.x = a.x + (b.x - a.x) * f;
    head.y = a.y + (b.y - a.y) * f;

    const L = CONFIG.trail.length;
    const slot = (trailStart + trailCount) % L;
    trailBuf[slot * 2] = head.x;
    trailBuf[slot * 2 + 1] = head.y;
    if (trailCount < L) trailCount++;
    else trailStart = (trailStart + 1) % L;
  }

  // --- arrival events -----------------------------------------------------

  function checkArrival(scrollY: number) {
    const idx = activeIndex(scrollY);
    if (idx === lastFired) return;
    const sec = sections[idx];
    if (!sec || sec.ms === null) return;
    if (Math.abs(head.y - sec.targetY) > CONFIG.arrivalTolerance) return;
    lastFired = idx;

    const { rings, stagger, maxActive } = CONFIG.ripple;
    for (let i = 0; i < rings; i++) ripples.push({ x: head.x, y: head.y, r: -i * stagger });
    if (ripples.length > maxActive) ripples = ripples.slice(-maxActive);
    showTag(sec);
    window.dispatchEvent(new CustomEvent('net:arrival', { detail: { section: sec.id } }));
  }

  function showTag(sec: SectionInfo) {
    if (!tagEl || !tagSection) return;
    tagSection.textContent = `${sec.id} · ${sec.ms} ms`;
    tagEl.classList.add('is-on');
    window.clearTimeout(tagTimer);
    tagTimer = window.setTimeout(() => tagEl.classList.remove('is-on'), CONFIG.tag.holdMs);
  }

  // --- simulation step ----------------------------------------------------

  function update() {
    frame++;
    const scrollY = window.scrollY;
    updateTarget(scrollY);

    for (const n of nodes) {
      n.x += n.vx;
      n.y += n.vy;
      if (n.x < 0 || n.x > vw) {
        n.vx *= -1;
        n.x = clamp(n.x, 0, vw);
      }
      if (n.y < 0 || n.y > vh) {
        n.vy *= -1;
        n.y = clamp(n.y, 0, vh);
      }
    }

    stepPacket();

    for (const [k, life] of litLinks) {
      if (life <= 1) litLinks.delete(k);
      else litLinks.set(k, life - 1);
    }

    if (ripples.length) {
      for (const r of ripples) r.r += CONFIG.ripple.speed;
      ripples = ripples.filter((r) => r.r < CONFIG.ripple.maxRadius);
    }

    checkArrival(scrollY);
  }

  // --- drawing ------------------------------------------------------------

  function drawLinks() {
    const L = CONFIG.links.distance;
    const L2 = L * L;
    // Bucket links by alpha so the whole network is a handful of strokes.
    const buckets = LINK_BUCKETS;
    let count = 0;
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        const dx = a.x - b.x;
        if (dx > L || dx < -L) continue; // cheap early outs
        const dy = a.y - b.y;
        if (dy > L || dy < -L) continue;
        const d2 = dx * dx + dy * dy;
        if (d2 > L2) continue;
        const o = count * 4;
        linkBuf[o] = a.x;
        linkBuf[o + 1] = a.y;
        linkBuf[o + 2] = b.x;
        linkBuf[o + 3] = b.y;
        linkBucket[count++] = Math.min(buckets - 1, Math.floor((1 - Math.sqrt(d2) / L) * buckets));
      }
    }
    ctx!.lineWidth = CONFIG.links.width;
    for (let k = 0; k < buckets; k++) {
      ctx!.beginPath();
      let any = false;
      for (let i = 0; i < count; i++) {
        if (linkBucket[i] !== k) continue;
        const o = i * 4;
        ctx!.moveTo(linkBuf[o], linkBuf[o + 1]);
        ctx!.lineTo(linkBuf[o + 2], linkBuf[o + 3]);
        any = true;
      }
      if (!any) continue;
      ctx!.strokeStyle = linkStyles[k];
      ctx!.stroke();
    }
  }

  function drawLitLinks() {
    const { width, alpha, fadeFrames } = CONFIG.litLink;
    ctx!.lineWidth = width;
    ctx!.lineCap = 'round';
    for (const [k, life] of litLinks) {
      const a = nodes[Math.floor(k / 4096)];
      const b = nodes[k % 4096];
      if (!a || !b) continue;
      ctx!.strokeStyle = rgba(cTrail, alpha * (life / fadeFrames));
      ctx!.beginPath();
      ctx!.moveTo(a.x, a.y);
      ctx!.lineTo(b.x, b.y);
      ctx!.stroke();
    }
  }

  function drawTrail() {
    const n = trailCount;
    if (n < 2) return;
    const L = CONFIG.trail.length;
    const { minWidth, maxWidth } = CONFIG.trail;
    ctx!.lineCap = 'round';
    let px = trailBuf[trailStart * 2];
    let py = trailBuf[trailStart * 2 + 1];
    for (let i = 1; i < n; i++) {
      const slot = (trailStart + i) % L;
      const x = trailBuf[slot * 2];
      const y = trailBuf[slot * 2 + 1];
      const t = i / (n - 1); // 0 = tail, 1 = head
      ctx!.strokeStyle = trailStyles[Math.round(t * (L - 1))];
      ctx!.lineWidth = minWidth + (maxWidth - minWidth) * t;
      ctx!.beginPath();
      ctx!.moveTo(px, py);
      ctx!.lineTo(x, y);
      ctx!.stroke();
      px = x;
      py = y;
    }
  }

  function drawNodes(animated: boolean) {
    const { radius, alpha } = CONFIG.nodes;
    const glowR = CONFIG.packet.glowRadius;
    const { waveBand, nodeGrow, maxRadius } = CONFIG.ripple;
    // Pass 1: plain dots in a single path; highlighted nodes are queued for pass 2.
    ctx!.beginPath();
    let special = 0;
    for (let idx = 0; idx < nodes.length; idx++) {
      const n = nodes[idx];
      // Proximity glow around the packet.
      const dp = dist(n.x, n.y, head.x, head.y);
      const glow = animated && dp < glowR ? 1 - dp / glowR : 0;

      // Ripple wave: flash when a ring's edge passes over the node.
      let wave = 0;
      if (animated && ripples.length) {
        for (const r of ripples) {
          if (r.r <= 0) continue;
          const edge = Math.abs(dist(n.x, n.y, r.x, r.y) - r.r);
          if (edge < waveBand) wave = Math.max(wave, (1 - edge / waveBand) * (1 - r.r / maxRadius));
        }
      }

      if ((glow === 0 && wave === 0) || special >= hiIdx.length) {
        ctx!.moveTo(n.x + radius, n.y);
        ctx!.arc(n.x, n.y, radius, 0, Math.PI * 2);
      } else {
        hiIdx[special] = idx;
        hiGlow[special] = glow;
        hiWave[special] = wave;
        special++;
      }
    }
    ctx!.fillStyle = nodeStyle;
    ctx!.fill();

    // Pass 2: nodes near the packet or under a ripple ring.
    for (let s = 0; s < special; s++) {
      const n = nodes[hiIdx[s]];
      const glow = hiGlow[s];
      const wave = hiWave[s];
      ctx!.beginPath();
      ctx!.arc(n.x, n.y, radius + glow * 1.5 + wave * nodeGrow, 0, Math.PI * 2);
      ctx!.fillStyle = wave > glow ? rgba(cTrail, alpha + wave * 0.6) : rgba(cNet, alpha + glow * 0.6);
      ctx!.fill();
    }
  }

  function drawRipples() {
    const { maxRadius, startAlpha, width } = CONFIG.ripple;
    ctx!.lineWidth = width;
    for (const r of ripples) {
      if (r.r <= 0) continue;
      ctx!.strokeStyle = rgba(cTrail, startAlpha * (1 - r.r / maxRadius));
      ctx!.beginPath();
      ctx!.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx!.stroke();
    }
  }

  function drawPacket(animated: boolean) {
    const { radius, haloRadius, haloAlpha } = CONFIG.packet;
    const pulse = animated ? Math.sin(frame * 0.06) : 0;
    ctx!.beginPath();
    ctx!.arc(head.x, head.y, haloRadius + pulse * 2, 0, Math.PI * 2);
    ctx!.fillStyle = animated ? rgba(cNet, haloAlpha + pulse * 0.04) : haloStyle;
    ctx!.fill();

    ctx!.beginPath();
    ctx!.arc(head.x, head.y, radius, 0, Math.PI * 2);
    ctx!.fillStyle = netSolid;
    ctx!.fill();

    ctx!.save();
    ctx!.translate(head.x, head.y + 0.5);
    ctx!.fillStyle = '#ffffff';
    ctx!.fill(cloud);
    ctx!.restore();
  }

  /** Caps canvas alpha inside protected text boxes (destination-out multiplies alpha by `cap`). */
  function applyMask() {
    const scrollY = window.scrollY;
    ctx!.globalCompositeOperation = 'destination-out';
    for (const m of masks) {
      const y = m.fixed ? m.y : m.y - scrollY;
      if (y > vh || y + m.h < 0) continue;
      ctx!.fillStyle = m.style;
      ctx!.fillRect(m.x, y, m.w, m.h);
    }
    ctx!.globalCompositeOperation = 'source-over';
  }

  function draw(animated: boolean) {
    ctx!.clearRect(0, 0, vw, vh);
    drawLinks();
    if (animated) {
      drawLitLinks();
      drawTrail();
      drawRipples();
    }
    drawNodes(animated);
    drawPacket(animated);
    applyMask();
  }

  // --- loop control ---------------------------------------------------------

  function tick() {
    if (!running) return;
    update();
    draw(true);
    rafId = requestAnimationFrame(tick);
  }

  function start() {
    if (running || reduced || document.hidden) return;
    running = true;
    rafId = requestAnimationFrame(tick);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(rafId);
  }

  /** Reduced motion: one still frame, packet resting on the node nearest the scroll target. */
  function renderStatic() {
    staticQueued = false;
    updateTarget(window.scrollY);
    placePacketAtTarget();
    draw(false);
  }

  function queueStatic() {
    if (staticQueued) return;
    staticQueued = true;
    requestAnimationFrame(renderStatic);
  }

  // --- lifecycle --------------------------------------------------------------

  function rebuild() {
    sizeCanvas();
    buildNodes();
    cacheLayout();
    updateTarget(window.scrollY);
    placePacketAtTarget();
    ripples = [];
    litLinks.clear();
    lastFired = activeIndex(window.scrollY); // no arrival event for where we already are
    if (reduced) queueStatic();
  }

  let resizeTimer = 0;
  window.addEventListener(
    'resize',
    () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        const widthChanged = root.clientWidth !== vw;
        const bigHeightChange = Math.abs(window.innerHeight - vh) > 120;
        if (widthChanged || bigHeightChange) {
          rebuild();
        } else {
          // Small height change (mobile URL bar): resize only, keep the network.
          sizeCanvas();
          cacheLayout();
          if (reduced) queueStatic();
        }
      }, 150);
    },
    { passive: true },
  );

  // Page height can change after fonts load or content reflows.
  let layoutTimer = 0;
  const relayout = () => {
    window.clearTimeout(layoutTimer);
    layoutTimer = window.setTimeout(() => {
      cacheLayout();
      if (reduced) queueStatic();
    }, 200);
  };
  new ResizeObserver(relayout).observe(document.body);
  document.fonts?.ready.then(relayout);

  // Theme toggle: re-read colours and recompute contrast caps.
  new MutationObserver(() => {
    readColors();
    buildMasks();
    if (reduced) queueStatic();
  }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));

  // Reduced motion: redraw the still frame on scroll (no animation).
  window.addEventListener('scroll', () => reduced && queueStatic(), { passive: true });

  motionQuery.addEventListener('change', (e) => {
    reduced = e.matches;
    if (reduced) {
      stop();
      ripples = [];
      tagEl?.classList.remove('is-on');
      queueStatic();
    } else {
      lastFired = activeIndex(window.scrollY);
      start();
    }
  });

  // --- go -----------------------------------------------------------------------
  // Startup is split across idle callbacks so no single task is long.
  const idle = (cb: () => void) => {
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    if (ric) ric(cb);
    else window.setTimeout(cb, 50);
  };
  readColors();
  sizeCanvas();
  buildNodes();
  idle(() => {
    cacheLayout(); // section offsets + contrast masks; must exist before the first frame
    updateTarget(window.scrollY);
    placePacketAtTarget();
    lastFired = activeIndex(window.scrollY);
    canvas.classList.add('is-ready');
    if (reduced) queueStatic();
    else start();
  });
}

/** Highlights the current section in the right-edge index (works with or without motion). */
export function initSectionIndex(): void {
  const links = new Map<string, HTMLAnchorElement>();
  document.querySelectorAll<HTMLAnchorElement>('[data-net-index] a[data-section]').forEach((a) => {
    links.set(a.dataset.section!, a);
  });
  if (!links.size || !('IntersectionObserver' in window)) return;

  const setActive = (id: string | null) => {
    for (const [key, a] of links) {
      if (key === id) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    }
  };

  const visible = new Set<string>();
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) visible.add(e.target.id);
        else visible.delete(e.target.id);
      }
      // Topmost visible section in page order wins.
      const current = SECTIONS.find((s) => visible.has(s.id));
      setActive(current ? current.id : null);
    },
    { rootMargin: '-35% 0px -60% 0px' },
  );
  for (const s of SECTIONS) {
    const el = document.getElementById(s.id);
    if (el) io.observe(el);
  }
}
