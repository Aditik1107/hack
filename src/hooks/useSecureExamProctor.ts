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
  micActive: boolean;
  micError: string | null;
  audioLevel: number;
  speechDetected: boolean;
  detectedGadget: string | null;
  detectorReady: boolean;
  faceStatus: 'initializing' | 'ok' | 'no_face' | 'multi_face' | 'gaze_away' | 'camera_off';
  violationCount: number;
  trustScore: number;
  maxViolations: number;
  lastWarning: string | null;
  lastWarningAt: number;
  concurrentTabLocked: boolean;
  summary: ProctorSummary;
}

export interface MediaPermissionResult {
  ok: boolean;
  video: boolean;
  audio: boolean;
  error: string | null;
}

interface UseSecureExamProctorOptions {
  sessionId: string | null;
  sessionNonce: string | null;
  enabled: boolean;
  requireFullscreen: boolean;
  requireWebcam: boolean;
  requireMic?: boolean;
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

interface CocoSsdPrediction {
  class: string;
  score: number;
  bbox: [number, number, number, number];
}

interface CocoSsdModelLike {
  detect: (
    img: HTMLVideoElement | HTMLCanvasElement,
    maxNumBoxes?: number,
    minScore?: number
  ) => Promise<CocoSsdPrediction[]>;
}

declare global {
  interface Window {
    FaceDetector?: new (options?: { fastMode?: boolean; maxDetectedFaces?: number }) => FaceDetectorLike;
    webkitAudioContext?: typeof AudioContext;
  }
}

const GADGET_THRESHOLDS: Record<string, { label: string; minScore: number }> = {
  'cell phone': { label: 'Mobile Phone', minScore: 0.28 },
  remote: { label: 'Handheld Device / Remote', minScore: 0.38 },
  laptop: { label: 'Secondary Laptop', minScore: 0.45 },
  tv: { label: 'External Display / Screen', minScore: 0.48 },
};

/**
 * ExamSecure-Hardened Proctoring Hook:
 * - Fullscreen enforcement & content-mask lockout on exit
 * - Tab switch (visibilitychange), window focus loss (blur), and split-screen/DevTools detection
 * - Right-click, PrintScreen, DevTools hotkeys, and prompt copy/paste lockdown
 * - Cryptographic single-tab session lock via BroadcastChannel + localStorage nonce
 * - On-device Camera + Microphone monitoring:
 *   - Multi-person detection (COCO-SSD + FaceDetector)
 *   - Mobile / external gadget detection (COCO-SSD)
 *   - Sustained loud voice / reading-aloud detection (Web Audio API initialized in user gesture)
 *   - Camera obstruction, freeze-frame spoof, and camera/mic disconnect alerts
 *   - 5 total warnings (matching tab-switch strike cap) auto-submitting the session
 */
export function useSecureExamProctor({
  sessionId,
  sessionNonce,
  enabled,
  requireFullscreen,
  requireWebcam,
  requireMic = requireWebcam,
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
    micActive: false,
    micError: null,
    audioLevel: 0,
    speechDetected: false,
    detectedGadget: null,
    detectorReady: false,
    faceStatus: 'initializing',
    violationCount: initialViolationCount,
    trustScore: initialTrustScore,
    maxViolations,
    lastWarning: null,
    lastWarningAt: 0,
    concurrentTabLocked: false,
    summary: { ...DEFAULT_SUMMARY, ...(initialSummary ?? {}) },
  }));

  const cooldownRef = useRef<Record<string, number>>({});
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cocoModelRef = useRef<CocoSsdModelLike | null>(null);
  const cocoLoadingRef = useRef<Promise<CocoSsdModelLike | null> | null>(null);
  const prevFrameDigestRef = useRef<string>('');
  const freezeStreakRef = useRef<number>(0);
  const noFaceStreakRef = useRef<number>(0);
  const speechStreakRef = useRef<number>(0);
  const noiseFloorRef = useRef<number>(0.006);
  const maxTriggeredRef = useRef(false);
  const [mediaRevision, setMediaRevision] = useState(0);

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

  const ensureCocoModelLoaded = useCallback(async (): Promise<CocoSsdModelLike | null> => {
    if (cocoModelRef.current) {
      setState((prev) => (prev.detectorReady ? prev : { ...prev, detectorReady: true }));
      return cocoModelRef.current;
    }
    if (cocoLoadingRef.current) {
      return cocoLoadingRef.current;
    }

    cocoLoadingRef.current = (async () => {
      try {
        const tf = await import('@tensorflow/tfjs');
        try {
          await tf.setBackend('webgl');
        } catch {
          await tf.setBackend('cpu');
        }
        await tf.ready();
        const cocoSsd = await import('@tensorflow-models/coco-ssd');
        const loaded = (await cocoSsd.load({
          base: 'lite_mobilenet_v2',
        })) as unknown as CocoSsdModelLike;
        cocoModelRef.current = loaded;
        setState((prev) => ({ ...prev, detectorReady: true }));
        return loaded;
      } catch {
        setState((prev) => ({ ...prev, detectorReady: false }));
        return null;
      } finally {
        cocoLoadingRef.current = null;
      }
    })();

    return cocoLoadingRef.current;
  }, []);

  // Preload COCO-SSD as soon as webcam-proctored assessment component mounts
  useEffect(() => {
    if (requireWebcam) {
      void ensureCocoModelLoaded();
    }
  }, [requireWebcam, ensureCocoModelLoaded]);

  const teardownAudioNodes = useCallback(() => {
    try {
      audioSourceRef.current?.disconnect();
      analyserRef.current?.disconnect();
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close();
      }
    } catch {
      // Ignore cleanup errors
    }
    audioSourceRef.current = null;
    analyserRef.current = null;
    audioCtxRef.current = null;
  }, []);

  const attachAudioAnalyser = useCallback(
    async (stream: MediaStream) => {
      teardownAudioNodes();
      const audioTrack = stream.getAudioTracks()[0];
      const AudioCtxCtor =
        typeof window !== 'undefined'
          ? window.AudioContext || window.webkitAudioContext
          : undefined;
      if (!audioTrack || !AudioCtxCtor) return;

      try {
        const ctx = new AudioCtxCtor();
        if (ctx.state === 'suspended') {
          await ctx.resume().catch(() => undefined);
        }
        const audioOnlyStream = new MediaStream([audioTrack]);
        const source = ctx.createMediaStreamSource(audioOnlyStream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.25;
        source.connect(analyser);

        audioCtxRef.current = ctx;
        audioSourceRef.current = source;
        analyserRef.current = analyser;
      } catch {
        // Handled cleanly by audio polling loop
      }
    },
    [teardownAudioNodes]
  );

  const emitViolation = useCallback(
    async (
      eventType: ProctorEventType,
      severity: ProctorEventSeverity,
      warningText: string,
      details: Record<string, unknown> = {},
      cooldownMs = 4500
    ) => {
      if (!enabled || !sessionId || !sessionNonce) return;
      const now = Date.now();
      const last = cooldownRef.current[eventType] ?? 0;
      if (now - last < cooldownMs) return;
      cooldownRef.current[eventType] = now;

      const res = await recordProctorEvent(sessionId, sessionNonce, eventType, severity, details);
      if (res.ok && res.data) {
        const count = res.data.violation_count;
        const limit = res.data.max_violations ?? maxViolations;
        const numberedWarning = `Warning ${count}/${limit}: ${warningText}`;
        onWarningToast?.(`Malpractice Warning (${count}/${limit})`, warningText);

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
            eventType === 'webcam_gadget_detected' ||
            eventType === 'audio_speech_detected' ||
            eventType === 'mic_muted_or_off' ||
            eventType === 'frame_freeze_spoof'
          ) {
            nextSummary.webcam_anomalies += 1;
          }
          if (eventType === 'concurrent_tab') nextSummary.concurrent_tab_flags += 1;

          return {
            ...prev,
            lastWarning: numberedWarning,
            lastWarningAt: Date.now(),
            violationCount: count,
            trustScore: res.data!.proctor_trust_score,
            maxViolations: limit,
            summary: nextSummary,
          };
        });

        if (res.data.should_auto_submit && !maxTriggeredRef.current) {
          maxTriggeredRef.current = true;
          onMaxViolationsReached?.();
        }
      } else {
        onWarningToast?.('Malpractice Warning', warningText);
        setState((prev) => ({
          ...prev,
          lastWarning: warningText,
          lastWarningAt: Date.now(),
        }));
      }
    },
    [enabled, sessionId, sessionNonce, maxViolations, onMaxViolationsReached, onWarningToast]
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

  const startCamera = useCallback(async (): Promise<MediaPermissionResult> => {
    if (!navigator.mediaDevices?.getUserMedia) {
      const msg = 'Browser does not expose camera or microphone APIs.';
      setState((prev) => ({
        ...prev,
        cameraActive: false,
        micActive: false,
        cameraError: msg,
        micError: msg,
        faceStatus: 'camera_off',
      }));
      return { ok: false, video: false, audio: false, error: msg };
    }

    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 480, height: 360, facingMode: 'user' },
        audio: requireMic
          ? { echoCancellation: true, noiseSuppression: false, autoGainControl: true }
          : false,
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }

      // Initialize & resume AudioContext directly inside user gesture so Chrome never suspends it!
      if (requireMic) {
        await attachAudioAnalyser(stream);
      }

      // Warm up COCO-SSD model immediately
      void ensureCocoModelLoaded();

      const vTrack = stream.getVideoTracks()[0];
      const aTrack = stream.getAudioTracks()[0];
      const videoOk = Boolean(vTrack && vTrack.readyState === 'live' && vTrack.enabled);
      const audioOk = !requireMic || Boolean(aTrack && aTrack.readyState === 'live' && aTrack.enabled);

      setMediaRevision((n) => n + 1);
      setState((prev) => ({
        ...prev,
        cameraActive: videoOk,
        cameraError: videoOk ? null : 'Webcam video track unavailable.',
        micActive: audioOk,
        micError: audioOk ? null : 'Microphone track unavailable.',
        faceStatus: videoOk ? 'ok' : 'camera_off',
      }));

      return {
        ok: videoOk && audioOk,
        video: videoOk,
        audio: audioOk,
        error: null,
      };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Camera or microphone permission was denied or unavailable.';

      let videoOk = false;
      if (requireMic) {
        try {
          const videoOnly = await navigator.mediaDevices.getUserMedia({
            video: { width: 480, height: 360, facingMode: 'user' },
            audio: false,
          });
          streamRef.current = videoOnly;
          if (videoRef.current) {
            videoRef.current.srcObject = videoOnly;
            await videoRef.current.play().catch(() => undefined);
          }
          setMediaRevision((n) => n + 1);
          videoOk = true;
        } catch {
          videoOk = false;
        }
      }

      setState((prev) => ({
        ...prev,
        cameraActive: videoOk,
        cameraError: videoOk ? null : msg,
        micActive: false,
        micError: requireMic ? msg : null,
        faceStatus: videoOk ? 'ok' : 'camera_off',
      }));

      return {
        ok: false,
        video: videoOk,
        audio: false,
        error: msg,
      };
    }
  }, [requireMic, videoRef, attachAudioAnalyser, ensureCocoModelLoaded]);

  const stopCamera = useCallback(() => {
    teardownAudioNodes();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setState((prev) => ({
      ...prev,
      cameraActive: false,
      micActive: false,
      audioLevel: 0,
      speechDetected: false,
      detectedGadget: null,
    }));
  }, [videoRef, teardownAudioNodes]);

  // Attach live stream once the video element mounts in ExamProctorBar
  useEffect(() => {
    if (!enabled || !requireWebcam) return;
    if (streamRef.current && videoRef.current && videoRef.current.srcObject !== streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => undefined);
    }
  }, [enabled, requireWebcam, videoRef, mediaRevision]);

  // Resume AudioContext on any pointer/key interaction if Chrome suspended it
  useEffect(() => {
    if (!enabled || !requireMic) return;
    const resumeIfSuspended = () => {
      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        void audioCtxRef.current.resume().catch(() => undefined);
      }
    };
    window.addEventListener('pointerdown', resumeIfSuspended, { passive: true });
    window.addEventListener('keydown', resumeIfSuspended, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', resumeIfSuspended);
      window.removeEventListener('keydown', resumeIfSuspended);
    };
  }, [enabled, requireMic]);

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

  // 2. Cryptographic Single-Tab Session Lock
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

  // 3. On-Device Webcam Proctoring + Multi-Person & Gadget Object Detection
  useEffect(() => {
    if (!enabled || !requireWebcam) return;

    let cancelled = false;
    const faceDetector =
      typeof window !== 'undefined' && window.FaceDetector
        ? new window.FaceDetector({ fastMode: true, maxDetectedFaces: 4 })
        : null;

    void ensureCocoModelLoaded();

    const analyzeFrame = async () => {
      if (cancelled) return;
      const video = videoRef.current;
      const stream = streamRef.current;

      if (video && stream && video.srcObject !== stream) {
        video.srcObject = stream;
        await video.play().catch(() => undefined);
      }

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

      if (avgLuma < 14) {
        setState((prev) => ({ ...prev, faceStatus: 'camera_off', detectedGadget: null }));
        void emitViolation(
          'webcam_camera_off',
          'high',
          'Camera feed appears covered or too dark to verify presence.',
          { avgLuma: Math.round(avgLuma) },
          10000
        );
        return;
      }

      if (frameDigest === prevFrameDigestRef.current) {
        freezeStreakRef.current += 1;
        if (freezeStreakRef.current >= 10) {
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

      // 3A. Run on-device COCO-SSD object detection (multi-person + mobile/electronic gadget)
      let cocoPeopleCount: number | null = null;
      if (cocoModelRef.current && video.videoWidth > 0 && video.videoHeight > 0) {
        try {
          const predictions = await cocoModelRef.current.detect(video, 10, 0.25);
          if (cancelled) return;

          const people = predictions.filter((p) => p.class === 'person' && p.score >= 0.40);
          cocoPeopleCount = people.length;

          const gadget = predictions.find((p) => {
            const spec = GADGET_THRESHOLDS[p.class];
            return spec && p.score >= spec.minScore;
          });

          if (gadget) {
            const label = GADGET_THRESHOLDS[gadget.class].label;
            setState((prev) => ({ ...prev, detectedGadget: label }));
            void emitViolation(
              'webcam_gadget_detected',
              'high',
              `${label} detected in webcam frame. Remove phones and external devices from view.`,
              { objectClass: gadget.class, confidence: Number(gadget.score.toFixed(2)) },
              8000
            );
          } else {
            setState((prev) => ({ ...prev, detectedGadget: null }));
          }

          if (cocoPeopleCount > 1) {
            setState((prev) => ({ ...prev, faceStatus: 'multi_face' }));
            void emitViolation(
              'webcam_multi_face',
              'high',
              `Multiple people (${cocoPeopleCount}) detected in camera frame. Only one candidate may be present.`,
              { personCount: cocoPeopleCount, detector: 'coco-ssd' },
              7000
            );
            return;
          }
        } catch {
          // Continue cleanly to FaceDetector / skin heuristics
        }
      }

      // 3B. Native FaceDetector multi-face & presence check
      if (faceDetector) {
        try {
          const faces = await faceDetector.detect(canvasRef.current);
          if (faces.length === 0 && (cocoPeopleCount === null || cocoPeopleCount === 0)) {
            noFaceStreakRef.current += 1;
            if (noFaceStreakRef.current >= 3) {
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
              `Multiple people (${faces.length} faces) detected in webcam frame.`,
              { faceCount: faces.length, detector: 'FaceDetector' },
              7000
            );
            return;
          }

          if (faces.length === 1) {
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
          }

          setState((prev) => ({ ...prev, cameraActive: true, faceStatus: 'ok' }));
          return;
        } catch {
          // Fall back cleanly to skin-region analysis below
        }
      }

      // 3C. Fallback heuristic if FaceDetector isn't available
      const skinRatio = skinPixels / sampledPixels;
      if (skinRatio < 0.025 && (cocoPeopleCount === null || cocoPeopleCount === 0)) {
        noFaceStreakRef.current += 1;
        if (noFaceStreakRef.current >= 4) {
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
      if (skinLeft > 120 && skinRight > 120 && skinRatio > 0.24 && (cocoPeopleCount === null || cocoPeopleCount > 1)) {
        setState((prev) => ({ ...prev, faceStatus: 'multi_face' }));
        void emitViolation(
          'webcam_multi_face',
          'high',
          'Multiple people detected in camera frame.',
          { skinLeft, skinRight },
          8000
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
        setState((prev) => ({ ...prev, cameraActive: true, faceStatus: 'ok' }));
      }
    };

    const intervalId = window.setInterval(() => {
      void analyzeFrame();
    }, 1200);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [enabled, requireWebcam, videoRef, emitViolation, ensureCocoModelLoaded, mediaRevision]);

  // 4. On-Device Microphone Speech / Loud Audio Monitoring (reuses AudioContext opened in user gesture)
  useEffect(() => {
    if (!enabled || !requireMic) return;

    let cancelled = false;
    let timeData: Uint8Array<ArrayBuffer> | null = null;
    let freqData: Uint8Array<ArrayBuffer> | null = null;

    const ensureAudioReady = async () => {
      if (!analyserRef.current && streamRef.current) {
        await attachAudioAnalyser(streamRef.current);
      } else if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        await audioCtxRef.current.resume().catch(() => undefined);
      }
    };
    void ensureAudioReady();

    const intervalId = window.setInterval(() => {
      if (cancelled) return;
      const liveTrack = streamRef.current?.getAudioTracks()[0];

      if (!liveTrack || liveTrack.readyState !== 'live' || !liveTrack.enabled || liveTrack.muted) {
        setState((prev) => ({ ...prev, micActive: false, audioLevel: 0, speechDetected: false }));
        void emitViolation(
          'mic_muted_or_off',
          'high',
          'Microphone is muted or disconnected during the proctored assessment.',
          {},
          12000
        );
        return;
      }

      const analyser = analyserRef.current;
      const ctx = audioCtxRef.current;
      if (!analyser || !ctx) {
        void ensureAudioReady();
        return;
      }

      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => undefined);
      }

      if (!timeData || timeData.length !== analyser.fftSize) {
        timeData = new Uint8Array(analyser.fftSize);
      }
      if (!freqData || freqData.length !== analyser.frequencyBinCount) {
        freqData = new Uint8Array(analyser.frequencyBinCount);
      }

      analyser.getByteTimeDomainData(timeData);
      analyser.getByteFrequencyData(freqData);

      let sumSq = 0;
      for (let i = 0; i < timeData.length; i += 1) {
        const norm = (timeData[i] - 128) / 128;
        sumSq += norm * norm;
      }
      const rms = Math.sqrt(sumSq / timeData.length);

      const nyquist = ctx.sampleRate / 2;
      const binHz = nyquist / analyser.frequencyBinCount;
      const voiceStartBin = Math.max(1, Math.floor(250 / binHz));
      const voiceEndBin = Math.min(analyser.frequencyBinCount - 1, Math.ceil(3500 / binHz));

      let peakVoiceBin = 0;
      for (let b = voiceStartBin; b <= voiceEndBin; b += 1) {
        if (freqData[b] > peakVoiceBin) peakVoiceBin = freqData[b];
      }

      // Slowly adapt ambient noise floor when room is quiet
      if (rms < 0.015) {
        noiseFloorRef.current = noiseFloorRef.current * 0.92 + rms * 0.08;
      }

      const dynamicSpeechThreshold = Math.max(0.014, noiseFloorRef.current * 2.2);
      const isVoiceFrame =
        (rms >= dynamicSpeechThreshold && peakVoiceBin >= 24) || rms >= 0.032;

      if (isVoiceFrame) {
        speechStreakRef.current += 1;
      } else {
        speechStreakRef.current = Math.max(0, speechStreakRef.current - 0.35);
      }

      const levelPct = Math.min(100, Math.round(rms * 650));
      const sustainedSpeech = speechStreakRef.current >= 2;

      setState((prev) => ({
        ...prev,
        micActive: true,
        micError: null,
        audioLevel: levelPct,
        speechDetected: sustainedSpeech,
      }));

      if (sustainedSpeech) {
        speechStreakRef.current = 0;
        void emitViolation(
          'audio_speech_detected',
          'high',
          'Voice or reading aloud detected on microphone. Stay silent during the assessment.',
          {
            rms: Number(rms.toFixed(4)),
            peakVoiceBin,
            noiseFloor: Number(noiseFloorRef.current.toFixed(4)),
          },
          8000
        );
      }
    }, 200);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [enabled, requireMic, emitViolation, attachAudioAnalyser, mediaRevision]);

  // Cleanup media streams & audio nodes on unmount
  useEffect(() => {
    return () => {
      teardownAudioNodes();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [teardownAudioNodes]);

  return {
    proctorState: state,
    requestFullscreen,
    startCamera,
    stopCamera,
    emitViolation,
  };
}
