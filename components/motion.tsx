"use client";

import { useEffect } from "react";

const MOVES = ".edge i, .welcome .wrap > *, .corner, .about-photo, .about .stack > *, .values > div, .theme .wrap > *, section > .big, section > .wrap > .big, .society-card, .shows > li, .count > div, .stat, .team li, .party, .card, .faq .stack > *, .faq details, .strip img";

/**
 * Lets each part of the page rise into place as it is scrolled to. Parts are hidden
 * only here, so the page is whole without JavaScript or for people who ask for less movement.
 */
export function Motion() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { (e.target as HTMLElement).dataset.rise = "in"; seen.unobserve(e.target); }
    }, { rootMargin: "0px 0px -8% 0px" });
    const parts = [...document.querySelectorAll<HTMLElement>(MOVES)].filter((el) => el.getBoundingClientRect().top > innerHeight);
    for (const el of parts) {
      el.style.setProperty("--i", String(Math.min([...el.parentElement!.children].indexOf(el), 5)));
      el.dataset.rise = "wait";
      seen.observe(el);
    }
    return () => { seen.disconnect(); for (const el of parts) delete el.dataset.rise; };
  }, []);
  return null;
}
