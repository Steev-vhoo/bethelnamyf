import { BADGES } from "@/lib/quiz";

const STAR = "M50 6l13.5 28 30.5 4-22.300 21.500 5.500 30.500L50 75 22.800 90l5.500-30.500L6 38l30.500-4z";

/** Three stars, the earned ones filled. */
export const Stars = ({ n }: { n: number }) => (
  <span className="stars" role="img" aria-label={`${n} of 3 stars`}>{[1, 2, 3].map((k) => <svg key={k} viewBox="0 0 100 100" className={k <= n ? "star star-on" : "star"} aria-hidden="true"><path d={STAR} /></svg>)}</span>
);

export const Badge = ({ name, earned }: { name: string; earned: boolean }) => {
  const i = BADGES.findIndex((b) => b.name === name);
  return (
    <li className={earned ? `medal medal-${i % 3}` : "medal medal-off"}>
      <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42" /><path d={STAR} transform="translate(22 21) scale(.56)" /></svg>
      <b>{name}</b><span>{earned ? "Earned" : BADGES[i].how}</span>
    </li>
  );
};
