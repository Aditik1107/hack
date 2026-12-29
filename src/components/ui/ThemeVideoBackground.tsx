import React, { useEffect, useRef, useState } from 'react';
import { useTheme } from '@/context/ThemeContext';
import { useNetworkQuality } from '@/hooks/useNetworkQuality';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

const VIDEO_SRC = '/assets/theme-bg.mp4';

export const ThemeVideoBackground: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const { theme } = useTheme();
  const reducedMotion = useReducedMotionPreference();
  const { isSlowConnection } = useNetworkQuality();
  const isDark = theme === 'dark';
  // Defer fetching the heavy 13MB ambient video until critical hero & studio images have loaded
  // Skip entirely on Slow 2G/3G or Save-Data mobile connections for blazing-fast FCP
  const [videoReadyToFetch, setVideoReadyToFetch] = useState(false);

  useEffect(() => {
    if (isSlowConnection || reducedMotion) {
      setVideoReadyToFetch(false);
      return;
    }
    let cancelled = false;
    let timer = 0;
    const scheduleEnable = () => {
      timer = window.setTimeout(() => {
        if (!cancelled) setVideoReadyToFetch(true);
      }, 650);
    };

    if (document.readyState === 'complete') {
      scheduleEnable();
    } else {
      window.addEventListener('load', scheduleEnable, { once: true });
      timer = window.setTimeout(() => {
        if (!cancelled) setVideoReadyToFetch(true);
      }, 1500);
    }

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener('load', scheduleEnable);
    };
  }, [isSlowConnection, reducedMotion]);

  useEffect(() => {
    if (!videoReadyToFetch) return;
    const video = videoRef.current;
    if (!video) return;

    video.muted = true;
    video.defaultMuted = true;
    video.playbackRate = 0.75;

    const handleReady = () => {
      if (reducedMotion) {
        video.pause();
        return;
      }
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Ignore autoplay rejection if browser defers playback
        });
      }
    };

    if (video.readyState >= 2) {
      handleReady();
    }
    video.addEventListener('loadeddata', handleReady);
    video.addEventListener('canplay', handleReady);
    return () => {
      video.removeEventListener('loadeddata', handleReady);
      video.removeEventListener('canplay', handleReady);
    };
  }, [reducedMotion, videoReadyToFetch]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-bg-primary transition-colors duration-300"
    >
      {/* Flowing silver-mesh background video graded cleanly into both Dark & Light modes from Screen 2 onward */}
      {videoReadyToFetch && (
        <video
          ref={videoRef}
          src={VIDEO_SRC}
          autoPlay
          loop
          muted
          playsInline
          preload="metadata"
          style={{
            filter: isDark
              ? 'invert(1) grayscale(1) brightness(1.85) contrast(1.8)'
              : 'grayscale(1) brightness(1.03) contrast(1.24)',
          }}
          className={
            isDark
              ? 'h-full w-full scale-[1.03] object-cover opacity-[0.68]'
              : 'h-full w-full scale-[1.03] object-cover opacity-[0.54]'
          }
        />
      )}

      {/* Crisp structural architectural framing rails over the video */}
      <div className="mx-auto hidden h-full max-w-7xl border-x border-line-subtle/[0.06] lg:block" />

      {/* Monochrome depth glaze so flowing silk waves show clearly while typography stays razor-sharp */}
      <div
        className="absolute inset-0 transition-opacity duration-300"
        style={{
          background: isDark
            ? 'linear-gradient(180deg, rgba(7,8,10,0.34) 0%, rgba(7,8,10,0.12) 28%, rgba(7,8,10,0.22) 52%, rgba(7,8,10,0.10) 76%, rgba(7,8,10,0.42) 100%)'
            : 'linear-gradient(180deg, rgba(245,246,249,0.24) 0%, rgba(245,246,249,0.10) 36%, rgba(245,246,249,0.16) 72%, rgba(245,246,249,0.30) 100%)',
        }}
      />

      {/* Subtle corner vignette */}
      <div
        className="absolute inset-0"
        style={{
          background: isDark
            ? 'radial-gradient(ellipse 88% 78% at 50% 48%, transparent 35%, rgba(7,8,10,0.48) 100%)'
            : 'radial-gradient(ellipse 92% 84% at 50% 40%, transparent 45%, rgba(235,238,244,0.32) 100%)',
        }}
      />

      {/* Subtle obsidian-lime atmospheric glaze */}
      {isDark ? (
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 50% 36% at 50% 54%, rgba(200,255,46,0.08) 0%, rgba(200,255,46,0.02) 48%, transparent 76%)',
          }}
        />
      ) : (
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 55% 40% at 72% 18%, rgba(163,230,53,0.09) 0%, rgba(163,230,53,0.02) 50%, transparent 78%)',
          }}
        />
      )}
    </div>
  );
};
