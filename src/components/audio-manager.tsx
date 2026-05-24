import { useEffect, useRef } from 'react';
import { useGameStore } from '../lib/store';

export function AudioManager() {
  const currentLevel = useGameStore((s) => s.currentLevel);
  const endingType = useGameStore((s) => s.endingType);
  const musicRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const endingTriggeredRef = useRef(false);

  // Background music: L1-L3 = m0.mp3, L4 = m1.mp3
  useEffect(() => {
    // Don't change music if ending is being triggered
    if (endingType) return;

    const src = currentLevel >= 4 ? '/m1.mp3' : '/m0.mp3';

    // If music is already playing the right track, skip
    if (musicRef.current) {
      const currentSrc = musicRef.current.src.replace(window.location.origin, '');
      if (currentSrc === src) return;
      // Different track needed, stop current
      musicRef.current.pause();
      musicRef.current = null;
    }

    const audio = new Audio(src);
    audio.loop = true;
    audio.volume = 0.5;
    musicRef.current = audio;
    audio.play().catch(() => {});

    return () => {
      audio.pause();
      audio.src = '';
    };
  }, [currentLevel, endingType]);

  // Ending video
  useEffect(() => {
    if (!endingType || endingTriggeredRef.current) return;
    endingTriggeredRef.current = true;

    // Stop music
    if (musicRef.current) {
      musicRef.current.pause();
      musicRef.current = null;
    }

    const videoSrc = endingType === 'good' ? '/good.mp4' : '/bad.mp4';
    const video = document.createElement('video');
    video.src = videoSrc;
    video.autoplay = true;
    video.playsInline = true;
    video.muted = false;
    video.style.cssText = `
      position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
      object-fit: cover; z-index: 200; background: #000;
    `;
    video.onended = () => {
      document.body.removeChild(video);
    };
    video.onerror = () => {
      if (document.body.contains(video)) document.body.removeChild(video);
    };
    document.body.appendChild(video);
    videoRef.current = video;
    video.play().catch(() => {
      if (document.body.contains(video)) document.body.removeChild(video);
    });

    return () => {
      if (videoRef.current && document.body.contains(videoRef.current)) {
        document.body.removeChild(videoRef.current);
      }
    };
  }, [endingType]);

  return null;
}
