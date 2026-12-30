import {
  Camera,
  CameraOff,
  Clock,
  Lock,
  Maximize2,
  Mic,
  MicOff,
  ShieldCheck,
  Smartphone,
  Volume2,
} from 'lucide-react';
import type { ProctorStatusState } from '@/hooks/useSecureExamProctor';

interface ExamProctorBarProps {
  title: string;
  stageLabel: string;
  anonymousId: string;
  remainingSeconds: number;
  proctorState: ProctorStatusState;
  requireWebcam: boolean;
  requireMic?: boolean;
  requireFullscreen: boolean;
  savingText: string;
  videoRef: React.RefObject<HTMLVideoElement>;
  onRequestFullscreen: () => void;
  onRequestCameraAndMic?: () => void;
  extraControls?: React.ReactNode;
}

function formatTimer(totalSec: number): string {
  const clamped = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function ExamProctorBar({
  title,
  stageLabel,
  anonymousId,
  remainingSeconds,
  proctorState,
  requireWebcam,
  requireMic = false,
  requireFullscreen,
  savingText,
  videoRef,
  onRequestFullscreen,
  onRequestCameraAndMic,
  extraControls,
}: ExamProctorBarProps) {
  const isUrgent = remainingSeconds <= 180;
  const mediaMissing = !proctorState.cameraActive || (requireMic && !proctorState.micActive);

  return (
    <div className="sticky top-0 z-[70] border-b border-line-subtle/15 bg-bg-primary/95 px-4 py-3 backdrop-blur-xl sm:px-6">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-lime-600/40 bg-lime-500/15 text-lime-700 dark:border-[#C8FF2E]/40 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
                {stageLabel}
              </span>
              <span className="rounded-md border border-line-subtle/15 bg-bg-inset px-1.5 py-0.5 font-mono text-[10px] text-text-muted">
                {anonymousId}
              </span>
              <span className="text-[10px] text-text-muted">{savingText}</span>
            </div>
            <h1 className="truncate font-display text-sm font-bold text-text-main sm:text-base">
              {title}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {extraControls}

          {/* Local Blind-Safe Webcam & Microphone Monitor */}
          {requireWebcam && (
            <div className="flex items-center gap-2 rounded-xl border border-line-subtle/15 bg-bg-inset px-2 py-1">
              <div className="relative h-8 w-11 overflow-hidden rounded-lg bg-black">
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  autoPlay
                  className="h-full w-full object-cover"
                />
                {!proctorState.cameraActive && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/80 text-rose-400">
                    <CameraOff className="h-3.5 w-3.5" />
                  </span>
                )}
              </div>
              <div className="text-[10px] leading-tight">
                <p className="flex items-center gap-1 font-semibold text-text-main">
                  {proctorState.detectedGadget ? (
                    <>
                      <Smartphone className="h-3 w-3 text-rose-500" />
                      <span className="text-rose-500 dark:text-rose-300">Gadget Alert</span>
                    </>
                  ) : (
                    <>
                      <Camera className="h-3 w-3 text-lime-600 dark:text-[#C8FF2E]" />
                      {proctorState.faceStatus === 'ok'
                        ? 'Cam OK'
                        : proctorState.faceStatus === 'multi_face'
                          ? 'Multi-Person'
                          : proctorState.faceStatus === 'no_face'
                            ? 'No Face'
                            : proctorState.faceStatus === 'gaze_away'
                              ? 'Look Forward'
                              : 'Cam Offline'}
                    </>
                  )}
                </p>
                {requireMic ? (
                  <div className="mt-0.5 space-y-0.5">
                    <p className="flex items-center gap-1 text-text-muted">
                      {!proctorState.micActive ? (
                        <>
                          <MicOff className="h-2.5 w-2.5 text-rose-400" />
                          <span className="text-rose-400">Mic Off</span>
                        </>
                      ) : proctorState.speechDetected ? (
                        <>
                          <Volume2 className="h-2.5 w-2.5 text-amber-500" />
                          <span className="font-semibold text-amber-500">Voice Detected</span>
                        </>
                      ) : (
                        <>
                          <Mic className="h-2.5 w-2.5 text-lime-600 dark:text-[#C8FF2E]" />
                          <span>Mic On</span>
                        </>
                      )}
                      <span className="ml-1 font-mono text-[9px] text-text-muted/80">
                        • {proctorState.detectorReady ? 'AI Guard' : 'Loading AI'}
                      </span>
                    </p>
                    {proctorState.micActive && (
                      <div className="h-1 w-20 overflow-hidden rounded-full bg-line-subtle/20">
                        <div
                          className={`h-full transition-all duration-100 ${
                            proctorState.speechDetected || proctorState.audioLevel > 40
                              ? 'bg-amber-500'
                              : 'bg-lime-600 dark:bg-[#C8FF2E]'
                          }`}
                          style={{ width: `${Math.max(6, proctorState.audioLevel)}%` }}
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-text-muted">Blind • Local Only</p>
                )}
              </div>
            </div>
          )}

          {requireWebcam && mediaMissing && onRequestCameraAndMic && (
            <button
              type="button"
              onClick={onRequestCameraAndMic}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/45 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-300"
            >
              <Camera className="h-3.5 w-3.5" />
              Enable Cam &amp; Mic
            </button>
          )}

          {/* Fullscreen indicator */}
          {requireFullscreen && !proctorState.isFullscreen && (
            <button
              type="button"
              onClick={onRequestFullscreen}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/45 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-600 dark:text-amber-300"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              Enter Fullscreen
            </button>
          )}

          {/* Authoritative Server-Synced Countdown */}
          <div
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono text-sm font-bold ${
              isUrgent
                ? 'animate-pulse border-rose-500/60 bg-rose-500/15 text-rose-500 dark:text-rose-300'
                : 'border-line-subtle/20 bg-bg-inset text-text-main'
            }`}
          >
            <Clock className="h-4 w-4" />
            <span>{formatTimer(remainingSeconds)}</span>
            <Lock className="h-3 w-3 text-text-muted" aria-label="Server enforced timer" />
          </div>
        </div>
      </div>
    </div>
  );
}
