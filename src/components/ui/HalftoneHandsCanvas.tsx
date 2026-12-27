import React, { useEffect, useRef } from 'react';
import { useTheme } from '@/context/ThemeContext';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

const HANDS_SRC = '/assets/human-robot-hands.jpg';

// Crop regions on the 16:9 studio human (left) + robot (right) sheet: [x, y, w, h]
const HAND_CROPS = {
  human: [0, 0.24, 0.48, 0.52] as const,
  robot: [0.53, 0.24, 0.47, 0.52] as const,
};

const LOOP_SECONDS = 18;

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

/** Fast separable box blur on a Float32Array alpha matte (3 passes approximates true Gaussian). */
const boxBlurFloat = (src: Float32Array, w: number, h: number, radius: number) => {
  const tmp = new Float32Array(w * h);
  const dst = new Float32Array(w * h);
  const diam = radius * 2 + 1;

  // Horizontal pass
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      sum += src[row + Math.min(w - 1, Math.max(0, k))];
    }
    for (let x = 0; x < w; x++) {
      tmp[row + x] = sum / diam;
      const addX = Math.min(w - 1, x + radius + 1);
      const subX = Math.max(0, x - radius);
      sum += src[row + addX] - src[row + subX];
    }
  }

  // Vertical pass
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      sum += tmp[Math.min(h - 1, Math.max(0, k)) * w + x];
    }
    for (let y = 0; y < h; y++) {
      dst[y * w + x] = sum / diam;
      const addY = Math.min(h - 1, y + radius + 1);
      const subY = Math.max(0, y - radius);
      sum += tmp[addY * w + x] - tmp[subY * w + x];
    }
  }

  return dst;
};

/** Erode binary foreground mask by `radius` px (removes fuzzy dark fringe hairs & JPEG ringing). */
const erodeBinary = (fg: Uint8Array, w: number, h: number, radius: number) => {
  const horiz = new Uint8Array(w * h);
  const out = new Uint8Array(w * h);
  const diam = radius * 2 + 1;

  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      sum += fg[row + Math.min(w - 1, Math.max(0, k))];
    }
    for (let x = 0; x < w; x++) {
      if (sum === diam) horiz[row + x] = 1;
      const addX = Math.min(w - 1, x + radius + 1);
      const subX = Math.max(0, x - radius);
      sum += fg[row + addX] - fg[row + subX];
    }
  }

  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      sum += horiz[Math.min(h - 1, Math.max(0, k)) * w + x];
    }
    for (let y = 0; y < h; y++) {
      if (sum === diam) out[y * w + x] = 1;
      const addY = Math.min(h - 1, y + radius + 1);
      const subY = Math.max(0, y - radius);
      sum += horiz[addY * w + x] - horiz[subY * w + x];
    }
  }

  return out;
};

/** Dilate binary mask by `radius` px. */
const dilateBinary = (fg: Uint8Array, w: number, h: number, radius: number) => {
  const horiz = new Uint8Array(w * h);
  const out = new Uint8Array(w * h);

  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      sum += fg[row + Math.min(w - 1, Math.max(0, k))];
    }
    for (let x = 0; x < w; x++) {
      if (sum > 0) horiz[row + x] = 1;
      const addX = Math.min(w - 1, x + radius + 1);
      const subX = Math.max(0, x - radius);
      sum += fg[row + addX] - fg[row + subX];
    }
  }

  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      sum += horiz[Math.min(h - 1, Math.max(0, k)) * w + x];
    }
    for (let y = 0; y < h; y++) {
      if (sum > 0) out[y * w + x] = 1;
      const addY = Math.min(h - 1, y + radius + 1);
      const subY = Math.max(0, y - radius);
      sum += horiz[addY * w + x] - horiz[subY * w + x];
    }
  }

  return out;
};

/**
 * Photoshop-style Refine Edge alpha matting for light mode:
 * 1. Flood-fills pure-black exterior backdrop (with watertight morphological armor seal for robot)
 * 2. Smooths binary silhouette via morphological opening + slight inward shave (eliminates jagged fuzz)
 * 3. Runs multi-pass Gaussian feather + smoothstep curve for vector-smooth anti-aliased contours
 * 4. Decontaminates dark studio backdrop spill along semi-transparent edge pixels (zero black halo!)
 */
const buildSmoothLightTile = (
  img: HTMLImageElement,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  isHuman: boolean
): HTMLCanvasElement => {
  const sw = Math.round(img.width * rw);
  const sh = Math.round(img.height * rh);
  const tile = document.createElement('canvas');
  tile.width = sw;
  tile.height = sh;
  const g = tile.getContext('2d', { willReadFrequently: true });
  if (!g) return tile;

  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, img.width * rx, img.height * ry, sw, sh, 0, 0, sw, sh);

  const imgData = g.getImageData(0, 0, sw, sh);
  const d = imgData.data;
  const total = sw * sh;
  const lum = new Uint8Array(total);

  for (let idx = 0; idx < total; idx++) {
    const p = idx * 4;
    lum[idx] = Math.round(d[p] * 0.299 + d[p + 1] * 0.587 + d[p + 2] * 0.114);
  }

  const bg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  if (isHuman) {
    // Flood-fill exterior studio dark backdrop (threshold 22 clears fine stray fuzz around arm)
    const BG_THRESHOLD = 22;
    const trySeed = (x: number, y: number) => {
      const idx = y * sw + x;
      if (!bg[idx] && lum[idx] <= BG_THRESHOLD) {
        bg[idx] = 1;
        queue[tail++] = idx;
      }
    };
    for (let x = 0; x < sw; x++) {
      trySeed(x, 0);
      trySeed(x, sh - 1);
    }
    for (let y = 0; y < sh; y++) {
      trySeed(0, y);
      trySeed(sw - 1, y);
    }
    while (head < tail) {
      const idx = queue[head++];
      const x = idx % sw;
      const y = (idx - x) / sw;
      if (x > 0 && !bg[idx - 1] && lum[idx - 1] <= BG_THRESHOLD) {
        bg[idx - 1] = 1;
        queue[tail++] = idx - 1;
      }
      if (x + 1 < sw && !bg[idx + 1] && lum[idx + 1] <= BG_THRESHOLD) {
        bg[idx + 1] = 1;
        queue[tail++] = idx + 1;
      }
      if (y > 0 && !bg[idx - sw] && lum[idx - sw] <= BG_THRESHOLD) {
        bg[idx - sw] = 1;
        queue[tail++] = idx - sw;
      }
      if (y + 1 < sh && !bg[idx + sw] && lum[idx + sw] <= BG_THRESHOLD) {
        bg[idx + sw] = 1;
        queue[tail++] = idx + sw;
      }
    }
  } else {
    // Robot hand: seal matte-black carbon plates with morphological dilation before BFS
    const SEAL_R = 11;
    const core = new Uint8Array(total);
    for (let i = 0; i < total; i++) {
      if (lum[i] >= 12) core[i] = 1;
    }
    const sealed = dilateBinary(core, sw, sh, SEAL_R);

    const trySeed = (x: number, y: number) => {
      const idx = y * sw + x;
      if (!bg[idx] && !sealed[idx]) {
        bg[idx] = 1;
        queue[tail++] = idx;
      }
    };
    for (let x = 0; x < sw; x++) {
      trySeed(x, 0);
      trySeed(x, sh - 1);
    }
    for (let y = 0; y < sh; y++) {
      trySeed(0, y);
      trySeed(sw - 1, y);
    }
    while (head < tail) {
      const idx = queue[head++];
      const x = idx % sw;
      const y = (idx - x) / sw;
      if (x > 0 && !bg[idx - 1] && !sealed[idx - 1]) {
        bg[idx - 1] = 1;
        queue[tail++] = idx - 1;
      }
      if (x + 1 < sw && !bg[idx + 1] && !sealed[idx + 1]) {
        bg[idx + 1] = 1;
        queue[tail++] = idx + 1;
      }
      if (y > 0 && !bg[idx - sw] && !sealed[idx - sw]) {
        bg[idx - sw] = 1;
        queue[tail++] = idx - sw;
      }
      if (y + 1 < sh && !bg[idx + sw] && !sealed[idx + sw]) {
        bg[idx + sw] = 1;
        queue[tail++] = idx + sw;
      }
    }

    // Snap exterior cleanly inward onto dark exterior pixels only
    const snapSteps = SEAL_R + 2;
    let frontier: number[] = [];
    for (let y = 1; y < sh - 1; y++) {
      const row = y * sw;
      for (let x = 1; x < sw - 1; x++) {
        const idx = row + x;
        if (bg[idx]) continue;
        if (lum[idx] <= 10 && (bg[idx - 1] || bg[idx + 1] || bg[idx - sw] || bg[idx + sw])) {
          frontier.push(idx);
        }
      }
    }
    for (let step = 0; step < snapSteps && frontier.length > 0; step++) {
      const next: number[] = [];
      for (let f = 0; f < frontier.length; f++) {
        const idx = frontier[f];
        if (bg[idx]) continue;
        bg[idx] = 1;
        const x = idx % sw;
        const y = (idx - x) / sw;
        if (x > 0 && !bg[idx - 1] && lum[idx - 1] <= 10) next.push(idx - 1);
        if (x + 1 < sw && !bg[idx + 1] && lum[idx + 1] <= 10) next.push(idx + 1);
        if (y > 0 && !bg[idx - sw] && lum[idx - sw] <= 10) next.push(idx - sw);
        if (y + 1 < sh && !bg[idx + sw] && lum[idx + sw] <= 10) next.push(idx + sw);
      }
      frontier = next;
    }
  }

  // Convert bg -> fg binary mask, then apply morphological opening + slight inward shave
  // to eliminate jagged forearm fuzz, stray spikes, and dark JPEG edge fringe
  let fg = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    fg[i] = bg[i] ? 0 : 1;
  }

  if (isHuman) {
    // Open (erode 2 -> dilate 1): shaves 1px inward + removes every hair/fuzz spike cleanly
    fg = dilateBinary(erodeBinary(fg, sw, sh, 2), sw, sh, 1);
  } else {
    // Open (erode 2 -> dilate 1): smooths mechanical edges while preserving crisp fingers & rivets
    fg = dilateBinary(erodeBinary(fg, sw, sh, 2), sw, sh, 1);
  }

  // Keep the wrist anchored cleanly flush to the outer viewport edge (no accidental edge notch)
  const wristEdgeX = isHuman ? 0 : sw - 1;
  const wristRefX = isHuman ? 4 : sw - 5;
  for (let y = 0; y < sh; y++) {
    if (fg[y * sw + wristRefX]) {
      for (let k = 0; k <= 4; k++) {
        const x = isHuman ? k : sw - 1 - k;
        fg[y * sw + x] = 1;
      }
    }
  }

  // Build smooth Gaussian-feathered alpha matte (3-pass box blur)
  let alpha = new Float32Array(total);
  for (let i = 0; i < total; i++) alpha[i] = fg[i];

  const blurRadius = isHuman ? 2 : 2;
  alpha = boxBlurFloat(alpha, sw, sh, blurRadius);
  alpha = boxBlurFloat(alpha, sw, sh, blurRadius);
  alpha = boxBlurFloat(alpha, sw, sh, 1);

  // Preserve solid opacity flush against the wrist outer edge
  for (let y = 0; y < sh; y++) {
    if (fg[y * sw + wristEdgeX]) {
      for (let k = 0; k <= 3; k++) {
        const x = isHuman ? k : sw - 1 - k;
        alpha[y * sw + x] = Math.max(alpha[y * sw + x], 1);
      }
    }
  }

  // Apply refined smoothstep anti-aliasing + optical edge decontamination (eliminates black halo)
  for (let idx = 0; idx < total; idx++) {
    const p = idx * 4;
    // Tight smoothstep shifts silhouette cleanly inward past any remaining dark halo pixels
    const a = smoothstep(0.32, 0.82, alpha[idx]);
    if (a <= 0.004) {
      d[p + 3] = 0;
      continue;
    }

    let L = lum[idx];

    if (isHuman) {
      // Softly lift studio shadows & decontaminate any dark backdrop bleed on semi-transparent edges
      L = Math.min(255, L * 1.04 + 12);
      if (a < 0.98) {
        // Recover true silver-skin edge luminance instead of darkened black-mixed edge pixel
        const decontam = Math.min(238, L / Math.max(0.55, a));
        L = L * a + decontam * (1 - a);
      }
    } else {
      // Crisp gunmetal & brushed-silver polish with clean edge decontamination
      L = Math.min(255, L * 1.08 + 10);
      if (a < 0.98 && L < 90) {
        // Prevent a muddy black ring along curved metallic edges
        L = Math.min(135, L + (1 - a) * 32);
      }
    }

    const v = Math.round(L);
    d[p] = v;
    d[p + 1] = v;
    d[p + 2] = v;
    d[p + 3] = Math.round(a * 255);
  }

  g.putImageData(imgData, 0, 0);
  return tile;
};

interface HalftoneHandsCanvasProps {
  ctaHovered?: boolean;
}

export const HalftoneHandsCanvas: React.FC<HalftoneHandsCanvasProps> = ({ ctaHovered = false }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { theme } = useTheme();
  const reducedMotion = useReducedMotionPreference();
  const hoverRef = useRef(ctaHovered);
  hoverRef.current = ctaHovered;

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const tiles: Partial<Record<'human' | 'robot', HTMLCanvasElement>> = {};
    let W = 0;
    let H = 0;
    let DPR = 1;
    let pointerX = 0;
    let pointerY = 0;
    let smoothPtrX = 0;
    let smoothPtrY = 0;
    let hoverBoost = 0;
    let rafId = 0;
    let disposed = false;

    const isDark = theme === 'dark';

    const resize = () => {
      DPR = Math.min(2, window.devicePixelRatio || 1);
      W = cv.clientWidth || window.innerWidth;
      H = cv.clientHeight || window.innerHeight;
      cv.width = Math.round(W * DPR);
      cv.height = Math.round(H * DPR);
    };

    const computeLayout = () => {
      const portrait = H > W;
      const hw = portrait ? W * 0.62 : W * 0.47;
      const refTile = tiles.human ?? tiles.robot;
      const tileAspect = refTile ? refTile.height / refTile.width : (0.52 * 9) / (0.48 * 16);
      const hh = hw * tileAspect;
      // Vertically centered in the middle of the hero viewport
      const cy = portrait ? H * 0.58 : H * 0.55;
      return { hw, hh, cy, portrait };
    };

    const getHandTransform = (side: 0 | 1, t: number, L: ReturnType<typeof computeLayout>) => {
      const ph = side ? Math.PI : 0;
      const a = (2 * Math.PI * t) / LOOP_SECONDS;
      const reachWave = reducedMotion
        ? 0
        : (0.02 * Math.sin(a + ph) + 0.008 * Math.sin(2 * a + 1.2 + ph)) * W;
      const hoverPull = hoverBoost * W * 0.02;
      const reach = reachWave + hoverPull + (side ? -smoothPtrX : smoothPtrX) * W * 0.012;
      const lift =
        (reducedMotion ? 0 : 0.011 * Math.sin(a * 2 + 0.7 + ph) * H) + smoothPtrY * H * 0.012;
      const sc = reducedMotion ? 1 : 1 + 0.036 * Math.sin(a + 0.8 + ph) + hoverBoost * 0.018;
      const rot = reducedMotion ? 0 : (side ? -1 : 1) * 0.024 * Math.sin(a + 2.0 + ph);
      const x = side ? W - L.hw + W * 0.035 - reach : reach - W * 0.035;
      return { x, y: L.cy - L.hh / 2 + lift, sc, rot, anchorX: side ? W : 0, anchorY: L.cy };
    };

    const drawTile = (
      key: 'human' | 'robot',
      side: 0 | 1,
      t: number,
      L: ReturnType<typeof computeLayout>
    ) => {
      const tile = tiles[key];
      if (!tile) return;
      const tr = getHandTransform(side, t, L);
      ctx.save();
      ctx.translate(tr.anchorX, tr.anchorY);
      ctx.rotate(tr.rot);
      ctx.scale(tr.sc, tr.sc);
      ctx.translate(-tr.anchorX, -tr.anchorY);
      ctx.drawImage(tile, tr.x, tr.y, L.hw, L.hh);
      ctx.restore();
    };

    const render = (t: number) => {
      if (disposed || W === 0 || H === 0) return;

      smoothPtrX += (pointerX - smoothPtrX) * 0.06;
      smoothPtrY += (pointerY - smoothPtrY) * 0.06;
      const targetHover = hoverRef.current ? 1 : 0;
      hoverBoost += (targetHover - hoverBoost) * 0.08;

      const L = computeLayout();

      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.clearRect(0, 0, W, H);

      // Soft radial center synaptic aura between the reaching fingertips
      const auraX = W * 0.5;
      const auraY = L.cy;
      const auraRadius = Math.min(W, H) * (isDark ? 0.25 + hoverBoost * 0.045 : 0.16 + hoverBoost * 0.035);
      const aura = ctx.createRadialGradient(auraX, auraY, 2, auraX, auraY, auraRadius);
      if (isDark) {
        aura.addColorStop(0, `rgba(200, 255, 46, ${(0.14 + hoverBoost * 0.08).toFixed(3)})`);
        aura.addColorStop(0.36, 'rgba(212, 216, 224, 0.07)');
        aura.addColorStop(1, 'rgba(7, 8, 10, 0)');
      } else {
        aura.addColorStop(0, `rgba(190, 242, 100, ${(0.3 + hoverBoost * 0.14).toFixed(3)})`);
        aura.addColorStop(0.4, 'rgba(255, 255, 255, 0.22)');
        aura.addColorStop(1, 'rgba(255, 255, 255, 0)');
      }
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, W, H);

      // Clean studio photoreal human (left) & mechanical robot (right) hands
      if (tiles.human && tiles.robot) {
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        if (isDark) {
          ctx.globalCompositeOperation = 'screen';
          ctx.filter = 'contrast(1.08)';
          ctx.globalAlpha = 0.88;
          drawTile('human', 0, t, L);
          ctx.globalAlpha = 0.96;
          drawTile('robot', 1, t, L);
        } else {
          ctx.globalCompositeOperation = 'source-over';
          ctx.shadowColor = 'rgba(15, 23, 42, 0.12)';
          ctx.shadowBlur = 22;
          ctx.shadowOffsetY = 10;
          ctx.globalAlpha = 0.97;
          drawTile('human', 0, t, L);
          ctx.globalAlpha = 0.99;
          drawTile('robot', 1, t, L);
        }
        ctx.filter = 'none';
        ctx.restore();
      }
    };

    const img = new Image();
    img.onload = () => {
      if (disposed) return;
      (Object.keys(HAND_CROPS) as Array<'human' | 'robot'>).forEach((key) => {
        const [rx, ry, rw, rh] = HAND_CROPS[key];
        if (!isDark) {
          tiles[key] = buildSmoothLightTile(img, rx, ry, rw, rh, key === 'human');
          return;
        }

        const sw = Math.round(img.width * rw);
        const sh = Math.round(img.height * rh);
        const tile = document.createElement('canvas');
        tile.width = sw;
        tile.height = sh;
        const g = tile.getContext('2d');
        if (g) {
          g.imageSmoothingEnabled = true;
          g.imageSmoothingQuality = 'high';
          g.drawImage(img, img.width * rx, img.height * ry, sw, sh, 0, 0, sw, sh);

          g.globalCompositeOperation = 'destination-in';
          const vMask = g.createLinearGradient(0, 0, 0, sh);
          vMask.addColorStop(0, 'rgba(255,255,255,0)');
          vMask.addColorStop(0.08, 'rgba(255,255,255,1)');
          vMask.addColorStop(0.92, 'rgba(255,255,255,1)');
          vMask.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = vMask;
          g.fillRect(0, 0, sw, sh);

          tiles[key] = tile;
        }
      });
      render(0);
    };
    img.src = HANDS_SRC;

    const onPointerMove = (e: PointerEvent) => {
      if (reducedMotion) return;
      pointerX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      pointerY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const t0 = performance.now();
    if (reducedMotion) {
      render(0);
    } else {
      const loop = (now: number) => {
        if (disposed) return;
        render((now - t0) / 1000);
        rafId = window.requestAnimationFrame(loop);
      };
      rafId = window.requestAnimationFrame(loop);
    }

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [theme, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 block h-full w-full ${
        theme === 'dark' ? 'mix-blend-screen' : ''
      }`}
    />
  );
};
