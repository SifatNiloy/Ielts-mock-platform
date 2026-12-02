import type { MapSpec } from "@/lib/types";

/** Draws a map / plan on a 100 x 70 grid. Used for Listening map labelling and Writing map tasks. */
export function MapView({ map, caption, hideMarkers }: { map: MapSpec; caption?: string; hideMarkers?: boolean }) {
  const W = 100;
  const H = 70;
  return (
    <figure className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-xl border border-line-strong bg-[#f8faf4]" role="img" aria-label={map.title ?? caption ?? "Map"}>
        <defs>
          <pattern id="mapgrid" width="10" height="10" patternUnits="userSpaceOnUse">
            <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#e5eadb" strokeWidth="0.25" />
          </pattern>
        </defs>
        <rect width={W} height={H} fill="url(#mapgrid)" />
        {(map.paths ?? []).map((p, i) => (
          <g key={i}>
            <polyline points={p.points.map(([x, y]) => `${x},${y}`).join(" ")} fill="none" stroke="#d4c9a8" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points={p.points.map(([x, y]) => `${x},${y}`).join(" ")} fill="none" stroke="#fffdf5" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            {p.label && p.points.length > 1 && (() => {
              const [x1, y1] = p.points[0];
              const [x2, y2] = p.points[p.points.length - 1];
              const vertical = Math.abs(x2 - x1) < Math.abs(y2 - y1);
              const mx = (x1 + x2) / 2;
              const my = (y1 + y2) / 2;
              return (
                <text
                  x={vertical ? mx - 2 : mx}
                  y={vertical ? my : my - 2}
                  textAnchor={vertical ? "end" : "middle"}
                  dominantBaseline={vertical ? "central" : "auto"}
                  fontSize="2.3"
                  fill="#7a6f4f"
                  fontStyle="italic"
                  stroke="#f8faf4"
                  strokeWidth="0.9"
                  paintOrder="stroke"
                >
                  {p.label}
                </text>
              );
            })()}
          </g>
        ))}
        {map.landmarks.map((l, i) => (
          <g key={i}>
            <rect x={l.x} y={l.y} width={l.w} height={l.h} rx="1.2" fill="#e2e8f5" stroke="#8b97b8" strokeWidth="0.35" />
            <text x={l.x + l.w / 2} y={l.y + l.h / 2} fontSize="2.7" textAnchor="middle" dominantBaseline="middle" fill="#2a3350">
              {wrap(l.name, Math.max(8, Math.floor(l.w / 1.7))).map((line, k, arr) => (
                <tspan key={k} x={l.x + l.w / 2} dy={k === 0 ? `${-(arr.length - 1) * 0.6}em` : "1.2em"}>
                  {line}
                </tspan>
              ))}
            </text>
          </g>
        ))}
        {map.you && (
          <g>
            <polygon points={`${map.you.x},${map.you.y - 3} ${map.you.x - 2.4},${map.you.y + 1.4} ${map.you.x + 2.4},${map.you.y + 1.4}`} fill="#c42b3a" />
            <text x={map.you.x} y={Math.min(map.you.y + 4.6, 68.6)} fontSize="2.6" textAnchor="middle" fill="#c42b3a" fontWeight="600">
              {map.you.label}
            </text>
          </g>
        )}
        {!hideMarkers &&
          (map.markers ?? []).map((m) => (
            <g key={m.label}>
              <circle cx={m.x} cy={m.y} r="2.6" fill="#fff" stroke="#3d3fd1" strokeWidth="0.5" />
              <text x={m.x} y={m.y} fontSize="3" textAnchor="middle" dominantBaseline="central" fontWeight="700" fill="#3d3fd1">
                {m.label}
              </text>
            </g>
          ))}
        {/* compass */}
        <g transform={`translate(${W - 6}, 7)`}>
          <polygon points="0,-4 1.4,0.5 -1.4,0.5" fill="#444" />
          <text y="3.6" fontSize="2.4" textAnchor="middle" fill="#444">
            N
          </text>
        </g>
      </svg>
      {(map.title || caption) && <figcaption className="mt-1.5 text-center text-xs text-muted">{caption ?? map.title}</figcaption>}
    </figure>
  );
}

function wrap(text: string, width: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > width && cur) {
      lines.push(cur);
      cur = w;
    } else cur = (cur + " " + w).trim();
  }
  if (cur) lines.push(cur);
  return lines;
}
