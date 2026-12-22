"use client";

import { useEffect, useRef, useState } from "react";

// Plays silently behind the headline. People who ask their device for less
// movement get the still picture, and anyone can pause it.
export function HeroVideo() {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) video.current?.play().catch(() => {});
  }, []);
  return (
    <>
      <video ref={video} className="hero-video" src="/hero.mp4" poster="/hero.jpg" muted loop playsInline preload="metadata" aria-hidden="true" tabIndex={-1}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
      <button type="button" className="hero-pause" onClick={() => (playing ? video.current?.pause() : video.current?.play())}>
        {playing ? "Pause video" : "Play video"}
      </button>
    </>
  );
}
