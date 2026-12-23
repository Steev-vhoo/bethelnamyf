"use client";

import { useEffect, useRef } from "react";

/**
 * A short silent clip from public/clips. It plays only while it can be seen, and stops
 * with the page's "Pause motion" button. People who ask for less movement get the picture.
 */
export function Clip({ name, alt }: { name: string; alt: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.documentElement;
    let seen = false;
    const update = () => {
      if (seen && !root.hasAttribute("data-still")) video.play().catch(() => {}); else video.pause();
    };
    const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; update(); });
    const button = new MutationObserver(update);
    watch.observe(video);
    button.observe(root, { attributeFilter: ["data-still"] });
    // Some phones hold videos back until the first touch, for example to save battery.
    addEventListener("pointerup", update);
    return () => { watch.disconnect(); button.disconnect(); removeEventListener("pointerup", update); };
  }, []);
  return (
    <video ref={ref} src={`/clips/${name}.mp4`} poster={`/photos/${name}.jpg`} muted loop playsInline preload="none" tabIndex={-1}
      {...(alt ? { role: "img", "aria-label": alt } : { "aria-hidden": true })} />
  );
}
