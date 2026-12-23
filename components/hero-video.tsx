"use client";

import { useEffect, useRef, useState } from "react";

// Plays silently behind the headline. People who ask their device for less
// movement get the still picture, and anyone can pause it. The button also
// stops the drawings and the ribbon further down the page.
export function HeroVideo() {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) video.current?.play().catch(() => {});
  }, []);
  const toggle = () => {
    document.documentElement.toggleAttribute("data-still", playing);
    if (playing) video.current?.pause(); else video.current?.play();
  };
  useEffect(() => () => document.documentElement.removeAttribute("data-still"), []);
  return (
    <>
      <video ref={video} className="hero-video" src="/hero.mp4" poster="/hero.jpg" muted loop playsInline preload="metadata" aria-hidden="true" tabIndex={-1}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
      <button type="button" className="hero-pause" onClick={toggle}>
        {playing ? "Pause motion" : "Play motion"}
      </button>
    </>
  );
}
