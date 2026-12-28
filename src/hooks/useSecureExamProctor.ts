import { useCallback, useEffect, useRef, useState } from 'react';
import { recordProctorEvent } from '@/services/assessmentService';
import type {
  ProctorEventSeverity,
  ProctorEventType,
  ProctorSummary,
} from '@/types/assessment';

export interface ProctorStatusState {
  isFullscreen: boolean;
  cameraActive: boolean;
  cameraError: string | null;
  faceStatus: 'initializing' | 'ok' | 'no_face' | 'multi_face' | 'gaze_away' | 'camera_off';
  violationCount: number;
  trustScore: number;
  maxViolations: number;
  lastWarning: string | null;
  concurrentTabLocked: boolean;
  summary: ProctorSummary;
}

interface UseSecureExamProctorOptions {
  sessionId: string | null;
  sessionNonce: string | null;
  enabled: boolean;
  requireFullscreen: boolean;
  requireWebcam: boolean;
  strictMode: boolean;
  maxViolations: number;
  initialViolationCount?: number;
  initialTrustScore?: number;
  initialSummary?: Partial<ProctorSummary>;
  videoRef: React.RefObject<HTMLVideoElement>;
  onMaxViolationsReached?: () => void;
  onWarningToast?: (title: string, description: string) => void;
}

const DEFAULT_SUMMARY: ProctorSummary = {
  tab_switches: 0,
  fullscreen_exits: 0,
  blur_events: 0,
  copy_paste_blocks: 0,
  devtools_attempts: 0,
  webcam_anomalies: 0,
  concurrent_tab_flags: 0,
};

interface FaceDetectorLike {
  detect: (source: CanvasImageSource) => Promise<Array<{ boundingBox: DOMRectReadOnly }>>;
}

declare global {
  interface Window {
    FaceDetector?: new (options?: { fastMode?: boolean; maxDetectedFaces?: number }) => FaceDetectorLike;
  }
}

/**
 * ExamSecure-Hardened Proctoring Hook:
 * - Fullscreen enforcement & content-mask lockout on exit
 * - Tab switch (visibilitychange), window focus loss (blur), and split-screen/DevTools detection
 * - Right-click, PrintScreen, DevTools hotkeys, and prompt copy/paste lockdown
 * - Cryptographic single-tab session lock via BroadcastChannel + localStorage nonce
 * - On-device webcam presence / multi-face / gaze / obstruction / frame-freeze detection
 *   (ZERO video or face images are ever uploaded or shown to recruiters — blind hiring preserved!)
 */
export function useSecureExamProctor({
  sessionId,
  sessionNonce,
  enabled,
  requireFullscreen,
  requireWebcam,
  strictMode,
  maxViolations,
  initialViolationCount = 0,
  initialTrustScore = 100,
  initialSummary,
  videoRef,
  onMaxViolationsReached,
  onWarningToast,
}: UseSecureExamProctorOptions) {
  const [state, setState] = useState<ProctorStatusState>(() => ({
    isFullscreen: typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false,
    cameraActive: false,
    cameraError: null,
    faceStatus: 'initializing',
    violationCount: initialViolationCount,
    trustScore: initialTrustScore,
    maxViolations,
    lastWarning: null,
    concurrentTabLocked: false,
    summary: { ...DEFAULT_SUMMARY, ...(initialSummary ?? {}) },
  }));

  const cooldownRef = useRef<Record<string, number>>({});
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevFrameDigestRef = useRef<string>('');
  const freezeStreakRef = useRef<number>(0);
  const noFaceStreakRef = useRef<number>(0);
  const maxTriggeredRef = useRef(false);

  // Sync baseline values when session loads
  useEffect(() => {
    setState((prev) => ({
      ...prev,
      violationCount: Math.max(prev.violationCount, initialViolationCount),
      trustScore: Math.min(prev.trustScore, initialTrustScore),
      maxViolations,
      summary: {
        ...DEFAULT_SUMMARY,
        ...prev.summary,
        ...(initialSummary ?? {}),
      },
    }));
  }, [initialViolationCount, initialTrustScore, maxViolations, initialSummary]);

  const emitViolation = useCallback(
    async (
      eventType: ProctorEventType,
      severity: ProctorEventSeverity,
      warningText: string,
      details: Record<string, unknown> = {},
      cooldownMs = 3500
    ) => {
      if (!enabled || !sessionId || !sessionNonce) return;
      const now = Date.now();
      const last = cooldownRef.current[eventType] ?? 0;
      if (now - last < cooldownMs) return;
      cooldownRef.current[eventType] = now;

      setState((prev) => ({ ...prev, lastWarning: warningText }));
      onWarningToast?.('Integrity Warning Logged', warningText);

      const res = await recordProctorEvent(sessionId, sessionNonce, eventType, severity, details);
      if (res.ok && res.data) {
        setState((prev) => {
          const nextSummary = { ...prev.summary };
          if (eventType === 'tab_switch') nextSummary.tab_switches += 1;
          if (eventType === 'fullscreen_exit') nextSummary.fullscreen_exits += 1;
          if (eventType === 'window_blur') nextSummary.blur_events += 1;
          if (
            eventType === 'copy_paste_blocked' ||
            eventType === 'paste_spike' ||
            eventType === 'context_menu_blocked'
          ) {
            nextSummary.copy_paste_blocks += 1;
          }
          if (eventType === 'devtools_attempt') nextSummary.devtools_attempts += 1;
          if (
            eventType === 'webcam_no_face' ||
            eventType === 'webcam_multi_face' ||
            eventType === 'webcam_gaze_away' ||
            eventType === 'webcam_camera_off' ||
            eventType === 'frame_freeze_spoof'
          ) {
            nextSummary.webcam_anomalies += 1;
          }
          if (eventType === 'concurrent_tab') nextSummary.concurrent_tab_flags += 1;

          return {
            ...prev,
            violationCount: res.data!.violation_count,
            trustScore: res.data!.proctor_trust_score,
            maxViolations: res.data!.max_violations ?? prev.maxViolations,
            summary: nextSummary,
          };
        });

        if (res.data.should_auto_submit && !maxTriggeredRef.current) {
          maxTriggeredRef.current = true;
          onMaxViolationsReached?.();
        }
      }
    },
    [enabled, sessionId, sessionNonce, onMaxViolationsReached, onWarningToast]
  );

  const requestFullscreen = useCallback(async (): Promise<boolean> => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
      const active = Boolean(document.fullscreenElement);
      setState((prev) => ({ ...prev, isFullscreen: active }));
      return active;
    } catch {
      return false;
    }
  }, []);

  const startCamera = useCallback(async (): Promise<boolean> => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setState((prev) => ({
        ...prev,
        cameraActive: false,
        cameraError: 'Browser does not expose camera APIs.',
        faceStatus: 'camera_off',
      }));
      return false;
    }

    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 320, height: 240, facingMode: 'user' },
        audio: false,
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }

      setState((prev) => ({
        ...prev,
        cameraActive: true,
        cameraError: null,
        faceStatus: 'ok',
      }));
      return true;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Camera permission was denied or unavailable.';
      setState((prev) => ({
        ...prev,
        cameraActive: false,
        cameraError: msg,
        faceStatus: 'camera_off',
      }));
      return false;
    }
  }, [videoRef]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setState((prev) => ({ ...prev, cameraActive: false }));
  }, [videoRef]);

  // 1. Browser Lockdown listeners (Fullscreen, Tab Switch, Blur, Shortcuts, Context Menu, Copy/Paste, DevTools)
  useEffect(() => {
    if (!enabled) return;

    const handleFullscreenChange = () => {
      const fs = Boolean(document.fullscreenElement);
      setState((prev) => ({ ...prev, isFullscreen: fs }));
      if (!fs && requireFullscreen) {
        void emitViolation(
          'fullscreen_exit',
          'high',
          'Full-screen mode exited. Re-enter full screen to continue.',
          { strictMode }
        );
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void emitViolation(
          'tab_switch',
          'high',
          'Tab switch or minimized window detected and recorded.',
          { visibilityState: document.visibilityState }
        );
      }
    };

    const handleWindowBlur = () => {
      void emitViolation(
        'window_blur',
        'medium',
        'Window focus left the secure assessment viewport.',
        { focused: false },
        5000
      );
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      void emitViolation(
        'context_menu_blocked',
        'low',
        'Right-click context menu is disabled during proctored assessments.',
        {},
        5000
      );
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;
      const isDevToolsCombo =
        e.key === 'F12' ||
        (ctrlOrMeta && e.shiftKey && ['i', 'j', 'c', 'k'].includes(key)) ||
        (ctrlOrMeta && key === 'u');

      if (isDevToolsCombo) {
        e.preventDefault();
        e.stopPropagation();
        void emitViolation(
          'devtools_attempt',
          'high',
          'Developer Tools shortcut blocked and logged.',
          { key: e.key, shift: e.shiftKey }
        );
        return;
      }

      if (e.key === 'PrintScreen' || (ctrlOrMeta && key === 'p')) {
        e.preventDefault();
        void emitViolation(
          'copy_paste_blocked',
          'medium',
          'Screen capture / print shortcut blocked.',
          { key: e.key }
        );
        return;
      }

      // Allow typing inside code editor / textarea, but block copying exam prompts outside inputs
      const target = e.target as HTMLElement | null;
      const isEditable =
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'INPUT' ||
        Boolean(target?.isContentEditable);

      if (!isEditable && ctrlOrMeta && ['c', 'x', 'a'].includes(key)) {
        e.preventDefault();
        void emitViolation(
          'copy_paste_blocked',
          'medium',
          'Copying assessment questions is disabled.',
          { shortcut: `Ctrl+${key.toUpperCase()}` }
        );
      }
    };

    const handlePaste = (e: ClipboardEvent) => {
      const pasted = e.clipboardData?.getData('text') ?? '';
      if (strictMode && pasted.length > 40) {
        e.preventDefault();
        void emitViolation(
          'paste_spike',
          'high',
          `Large external paste (${pasted.length} chars) blocked under Strict Proctoring.`,
          { length: pasted.length }
        );
      } else if (pasted.length > 120) {
        void emitViolation(
          'paste_spike',
          'medium',
          `Large clipboard paste (${pasted.length} chars) logged for reviewer audit.`,
          { length: pasted.length }
        );
      }
    };

    const handleResize = () => {
      const widthGap = Math.abs(window.outerWidth - window.innerWidth);
      const heightGap = Math.abs(window.outerHeight - window.innerHeight);
      if (strictMode && (widthGap > 220 || heightGap > 240)) {
        void emitViolation(
          'devtools_attempt',
          'medium',
          'Suspicious docked DevTools or split-screen viewport resize detected.',
          { widthGap, heightGap },
          15000
        );
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    document.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('paste', handlePaste, true);
    window.addEventListener('resize', handleResize);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('paste', handlePaste, true);
      window.removeEventListener('resize', handleResize);
    };
  }, [enabled, requireFullscreen, strictMode, emitViolation]);

  // 2. Cryptographic Single-Tab Session Lock (prevents opening exam in duplicate tabs)
  useEffect(() => {
    if (!enabled || !sessionId || !sessionNonce) return;
    const channelName = `meritiq-exam-lock-${sessionId}`;
    const storageKey = `meritiq-exam-nonce-${sessionId}`;

    try {
      window.localStorage.setItem(storageKey, sessionNonce);
    } catch {
      // Ignore storage restrictions
    }

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(channelName);
      bc.postMessage({ type: 'CLAIM', nonce: sessionNonce });
      bc.onmessage = (ev: MessageEvent<{ type: string; nonce: string }>) => {
        if (ev.data?.type === 'CLAIM' && ev.data.nonce !== sessionNonce) {
          setState((prev) => ({ ...prev, concurrentTabLocked: true }));
          void emitViolation(
            'concurrent_tab',
            'critical',
            'Multiple exam tabs detected. Only one active browser tab is permitted.',
            { channel: channelName },
            8000
          );
        }
      };
    }

    const handleStorage = (ev: StorageEvent) => {
      if (ev.key === storageKey && ev.newValue && ev.newValue !== sessionNonce) {
        setState((prev) => ({ ...prev, concurrentTabLocked: true }));
        void emitViolation(
          'concurrent_tab',
          'critical',
          'Another browser window took over this assessment session.',
          {},
          8000
        );
      }
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      window.removeEventListener('storage', handleStorage);
      bc?.close();
    };
  }, [enabled, sessionId, sessionNonce, emitViolation]);

  // 3. On-Device Webcam Proctoring Loop (Blind-Safe: ZERO images leave the device)
  useEffect(() => {
    if (!enabled || !requireWebcam) return;

    let cancelled = false;
    const faceDetector =
      typeof window !== 'undefined' && window.FaceDetector
        ? new window.FaceDetector({ fastMode: true, maxDetectedFaces: 4 })
        : null;

    const analyzeFrame = async () => {
      if (cancelled) return;
      const video = videoRef.current;
      const stream = streamRef.current;
      const track = stream?.getVideoTracks()[0];

      if (!video || !track || track.readyState !== 'live' || !track.enabled || video.readyState < 2) {
        setState((prev) => ({ ...prev, cameraActive: false, faceStatus: 'camera_off' }));
        void emitViolation(
          'webcam_camera_off',
          'high',
          'Webcam stream disconnected or disabled during proctored session.',
          {},
          10000
        );
        return;
      }

      if (!canvasRef.current) {
        canvasRef.current = document.createElement('canvas');
        canvasRef.current.width = 160;
        canvasRef.current.height = 120;
      }
      const ctx = canvasRef.current.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, 160, 120);
      const frame = ctx.getImageData(0, 0, 160, 120);
      const data = frame.data;

      // Compute brightness, skin-tone regions (left/center/right), and frame-freeze checksum
      let lumaSum = 0;
      let digestAcc = 0;
      let skinPixels = 0;
      let skinLeft = 0;
      let skinRight = 0;
      let skinCenterXSum = 0;

      for (let y = 0; y < 120; y += 2) {
        for (let x = 0; x < 160; x += 2) {
          const idx = (y * 160 + x) * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          const luma = 0.299 * r + 0.587 * g + 0.114 * b;
          lumaSum += luma;
          digestAcc = (digestAcc * 31 + ((r >> 4) ^ (g >> 4) ^ (b >> 4))) & 0xffffff;

          // Broad inclusive skin/face-tone range in YCbCr space
          const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
          const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
          if (luma > 35 && cb >= 75 && cb <= 135 && cr >= 130 && cr <= 180) {
            skinPixels += 1;
            skinCenterXSum += x;
            if (x < 55) skinLeft += 1;
            else if (x > 105) skinRight += 1;
          }
        }
      }

      const sampledPixels = 80 * 60;
      const avgLuma = lumaSum / sampledPixels;
      const frameDigest = `${digestAcc}-${Math.round(avgLuma)}`;

      // Check covered / obstructed dark camera
      if (avgLuma < 14) {
        setState((prev) => ({ ...prev, faceStatus: 'camera_off' }));
        void emitViolation(
          'webcam_camera_off',
          'high',
          'Camera feed appears blocked or too dark to verify presence.',
          { avgLuma: Math.round(avgLuma) },
          10000
        );
        return;
      }

      // Check frozen/virtual static photo spoof (identical digest 6 consecutive checks = 18s)
      if (frameDigest === prevFrameDigestRef.current) {
        freezeStreakRef.current += 1;
        if (freezeStreakRef.current >= 6) {
          freezeStreakRef.current = 0;
          void emitViolation(
            'frame_freeze_spoof',
            'high',
            'Static/frozen camera stream detected. Keep a live unobstructed webcam feed.',
            {},
            15000
          );
        }
      } else {
        freezeStreakRef.current = 0;
        prevFrameDigestRef.current = frameDigest;
      }

      // Use native Chromium FaceDetector when supported; fallback to YCbCr heuristic
      if (faceDetector) {
        try {
          const faces = await faceDetector.detect(canvasRef.current);
          if (faces.length === 0) {
            noFaceStreakRef.current += 1;
            if (noFaceStreakRef.current >= 2) {
              setState((prev) => ({ ...prev, faceStatus: 'no_face' }));
              void emitViolation(
                'webcam_no_face',
                'medium',
                'Candidate face not visible in webcam frame.',
                { faceCount: 0 },
                10000
              );
            }
            return;
          }
          noFaceStreakRef.current = 0;

          if (faces.length > 1) {
            setState((prev) => ({ ...prev, faceStatus: 'multi_face' }));
            void emitViolation(
              'webcam_multi_face',
              'high',
              `Multiple faces (${faces.length}) detected in webcam frame.`,
              { faceCount: faces.length },
              10000
            );
            return;
          }

          const box = faces[0].boundingBox;
          const centerX = box.x + box.width / 2;
          if (centerX < 28 || centerX > 132) {
            setState((prev) => ({ ...prev, faceStatus: 'gaze_away' }));
            void emitViolation(
              'webcam_gaze_away',
              'low',
              'Head position shifted off-center from screen.',
              { centerX: Math.round(centerX) },
              12000
            );
            return;
          }

          setState((prev) => ({ ...prev, faceStatus: 'ok' }));
          return;
        } catch {
          // Fall back cleanly to skin-region analysis below
        }
      }

      const skinRatio = skinPixels / sampledPixels;
      if (skinRatio < 0.025) {
        noFaceStreakRef.current += 1;
        if (noFaceStreakRef.current >= 3) {
          setState((prev) => ({ ...prev, faceStatus: 'no_face' }));
          void emitViolation(
            'webcam_no_face',
            'medium',
            'Candidate presence not detected in frame.',
            { skinRatio: Number(skinRatio.toFixed(3)) },
            12000
          );
        }
        return;
      }

      noFaceStreakRef.current = 0;
      const meanX = skinCenterXSum / Math.max(1, skinPixels);
      if (skinLeft > 130 && skinRight > 130 && skinRatio > 0.28) {
        setState((prev) => ({ ...prev, faceStatus: 'multi_face' }));
        void emitViolation(
          'webcam_multi_face',
          'high',
          'Possible second person detected in frame.',
          { skinLeft, skinRight },
          14000
        );
      } else if (meanX < 36 || meanX > 124) {
        setState((prev) => ({ ...prev, faceStatus: 'gaze_away' }));
        void emitViolation(
          'webcam_gaze_away',
          'low',
          'Candidate appears to be looking away or off-center.',
          { meanX: Math.round(meanX) },
          14000
        );
      } else {
        setState((prev) => ({ ...prev, faceStatus: 'ok' }));
      }
    };

    const intervalId = window.setInterval(() => {
      void analyzeFrame();
    }, 3000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [enabled, requireWebcam, videoRef, emitViolation]);

  // Cleanup camera stream on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  return {
    proctorState: state,
    requestFullscreen,
    startCamera,
    stopCamera,
    emitViolation,
  };
}
