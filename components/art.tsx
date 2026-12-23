// Drawings in the brand colours, made from the hero's arcs and the shapes in the
// MYF badge. They are decoration only. --a, --b and --c set the colours.
const ring = (n: number, of: number) => ({ animationDelay: `${(n / of) * -6}s` });
const RIBS = [-75, -50, -25, 0, 25, 50, 75];

const DRAWINGS = {
  arcs: [150, 118, 86, 54].map((r, i) => <circle key={r} className="art-breathe" style={ring(i, 4)} cx="250" cy="200" r={r} fill={i === 3 ? "var(--b)" : "none"} stroke={`var(--${"abca"[i]})`} strokeWidth="16" />),
  shell: (
    <g className="art-sway">
      {RIBS.map((d, i) => <ellipse key={d} cx="215" cy="98" rx="17" ry="82" fill={`var(--${"abc"[i % 3]})`} transform={`rotate(${d} 215 182)`} />)}
      <circle cx="215" cy="182" r="30" fill="var(--a)" />
    </g>
  ),
  triangle: [[200, 8, "a"], [200, 56, "b"], [200, 98, "c"]].map(([x, y, c], i) => {
    const h = 186 - Number(y) - i * 14, w = h * 0.62;
    return <path key={String(y)} className="art-breathe" style={ring(i, 3)} d={`M${x} ${y} l${w} ${h} h${-2 * w} z`} fill={`var(--${c})`} stroke={`var(--${c})`} strokeWidth="10" strokeLinejoin="round" />;
  }),
  chain: [100, 160, 220, 280].map((x, i) => <circle key={x} className="art-bob" style={ring(i, 4)} cx={x} cy={100} r="42" fill="none" stroke={`var(--${"abca"[i]})`} strokeWidth="16" />),
};
export type Drawing = keyof typeof DRAWINGS;

export const Art = ({ of }: { of: Drawing }) => (
  <svg className="art" viewBox="0 0 300 200" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">{DRAWINGS[of]}</svg>
);

/** A brush-stroke edge: paints the colour of the section below over the end of the one above. */
export const Edge = ({ to, flip }: { to: "white" | "mist" | "yellow" | "blue" | "night"; flip?: boolean }) => (
  <div className="edge" aria-hidden="true"><i className={flip ? "edge-flip" : undefined} style={{ background: `var(--${to})` }} /></div>
);

/** The motto moving across the page. Read out once in the hero, so hidden here. */
export function Ribbon() {
  const words = ["We work", "We witness", "We worship", "We-One"];
  return (
    <div className="ribbon" aria-hidden="true"><div className="ribbon-run">
      {[0, 1, 2, 3, 4, 5].map((k) => <span key={k}>{words.map((w) => <b key={w}>{w}<i /></b>)}</span>)}
    </div></div>
  );
}
