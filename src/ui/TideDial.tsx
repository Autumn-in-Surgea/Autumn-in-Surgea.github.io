import type { ReactNode } from "react";
import { tideMotion, tideNames, tideRadii, type TidePhase, type worldTide } from "../game/rules/tides";

type Tide = ReturnType<typeof worldTide>;

const glyphs: Record<TidePhase, string> = {
  wilds: "M-16-5H-6C2-5-2-15-7-10M-17 1H-6M-12 11Q1 8 11-11M7-5Q6-12 13-13Q13-7 7-5M3 1Q-1-2 3-8Q6-4 3 1M3 1Q9 3 15-3Q8-4 3 1M-2 6Q-5 3-2-2M-2 6Q4 9 10 3M-6 14Q3 11 9 11",
  home: "M-14 15L9-8M-9 10Q-17-10 17-16Q14 13-9 10ZM-4 5L-5-4M-4 5L8 4",
  forest: "M0-16L-8-3H-5L-12 7H-8L-14 14H14L8 7H12L5-3H8ZM0-9V17M-5 1L0 6L5 1",
  mountain: "M-17 12L-4-15L3-2L8-10L17 12ZM-11 0L-5-4L-1 0L2-4M3-2L-4 12M6-6L10-2L12-3",
  cradle: "M0 13V1C3-12 11-12 15-13C15-3 12 1 0 2C-4-7-8-8-15-8C-13 0-9 5 0 5M-16 10Q0 19 16 10M-9 15Q0 18 9 15",
};

export function TideSeal({ phase }: { phase: TidePhase }) {
  return <svg className="tide-seal" data-phase={phase} viewBox="-25 -25 50 50" aria-hidden="true"
    stroke="currentColor" strokeLinejoin="round" strokeLinecap="round" fill="none">
    <circle r="23" strokeWidth="2" strokeDasharray="1 5" />
    <circle r="20" strokeWidth="1.5" />
    <path d={glyphs[phase]} strokeWidth="2.5" />
  </svg>;
}

const regions = [["wilds", -1, -1], ["home", 1, -1], ["forest", 1, 1], ["mountain", -1, 1]] as const;
const unit = 26;
const rim = tideRadii.limit * unit;

const pretty = (n: number) => String(Math.round(n * 100) / 100);
const coordinates = (x: number, y: number) => `(${pretty(x)}, ${pretty(y)})`;

function direction(dx: number, dy: number) {
  const horizontal = dx ? (dx < 0 ? "←" : "→") + pretty(Math.abs(dx)) : "";
  const vertical = dy ? (dy < 0 ? "↑" : "↓") + pretty(Math.abs(dy)) : "";
  return horizontal + vertical;
}

type Point = { x: number; y: number };

function clearOfRoute(route: Point[], x: number, y: number, padding: number) {
  return route.every((a, i) => {
    const b = route[i+1] ?? a;
    const dx = b.x - a.x, dy = b.y - a.y;
    const length2 = dx*dx + dy*dy;
    const t = length2 ? Math.max(0, Math.min(1, ((x-a.x)*dx + (y-a.y)*dy) / length2)) : 0;
    return Math.hypot(x-a.x - dx*t, y-a.y - dy*t) > padding;
  });
}

function Trend({ tide }: { tide: Tide }) {
  if (tide.trend === null) return <div className="tide-trend">新趋势尚未公布，推演暂不计自然推力</div>;
  const angle = tide.trend * Math.PI / 180;
  const x = Math.round(tideMotion.force * Math.cos(angle) * 100);
  const y = Math.round(tideMotion.force * Math.sin(angle) * 100);
  const towards = [x && (x < 0 ? "理性" : "感性"), y && (y < 0 ? "麻木" : "激情")].filter(Boolean);
  return <div className="tide-trend">
    <strong>自然趋势 · {towards.join("与")}</strong>
    <span>{tide.remaining ? `第 ${tide.round + tide.remaining + 1} 轮换向` : "下轮换向"}</span>
  </div>;
}

// Only the short arrow on the rim marks the natural trend. It never
// doubles as a target or as a predicted position.
function Compass({ trend }: { trend: number }) {
  return <g className="tide-hand" style={{ transform: `rotate(${trend}deg)` }}>
    <path d={`M${rim-2} -22a${rim} ${rim} 0 0 1 0 44`} fill="none" stroke="currentColor" strokeWidth="3" />
    <path d={`M${rim-14} 0h28m-9-7l9 7-9 7`} fill="none" stroke="currentColor" strokeWidth="3.5"
      strokeLinejoin="round" strokeLinecap="round" />
  </g>;
}

function stepKind(label: string, echo: boolean) {
  if (label === "自然推力") return "natural";
  if (label === "回落" || label === "盘缘限幅") return "recede";
  return echo ? "echo" : "event";
}

function Movements({ tide }: { tide: Tide }) {
  if (tide.legacy) return <div>本轮沿用旧档记录的潮相与落点</div>;
  if (tide.round === 1) return <div>首轮停在温床中心，下一轮开始施加自然推力</div>;
  const natural: ReactNode[] = [], events: ReactNode[] = [];
  for (const { label, dx, dy, echo } of tide.steps) {
    const row = label === "回落" || label === "自然推力" ? natural : events;
    row.push(<span key={row.length} data-step={stepKind(label, echo)}>
      {echo && "余波 · "}{label} {direction(dx, dy)}
    </span>);
  }
  return <>
    {natural.length > 0 && <div>{natural}</div>}
    {events.length > 0 && <div>{events}</div>}
  </>;
}

// The board and the observatory both use a downward positive Y axis.
// Only the published movements reach this component, including clipped steps.
export function TideDial({ tide }: { tide: Tide }) {
  const { baseX, baseY, x, y, amp, phase, legacy } = tide;
  const moved = !legacy && tide.round > 1;
  const steps = moved ? tide.steps : [];
  const points = moved ? [{ x: baseX, y: baseY }] : [{ x, y }];
  for (const { dx, dy } of steps) {
    const previous = points.at(-1)!;
    points.push({ x: previous.x + dx, y: previous.y + dy });
  }
  // A sequence of public pushes can temporarily extend beyond the rim.
  // Clip only for drawing. The final coordinate comes directly from the rules.
  const route = points.map(p => {
    const scale = unit * Math.min(1, tideRadii.limit / Math.hypot(p.x, p.y));
    return { x: p.x * scale, y: p.y * scale };
  });
  const [cx, cy] = [[0,0], [0,-29], [0,29], [-28,0], [28,0]]
    .find(([x,y]) => clearOfRoute(route, x, y, 24)) ?? [0,0];
  const close = moved && Math.hypot(x-baseX, y-baseY)*unit < 13;
  const previous = moved ? `上轮 ${coordinates(baseX,baseY)}` : "";
  const arrival = `${legacy ? "旧档落点" : "落点"} ${coordinates(x,y)}`;
  const title = [`第 ${tide.round} 轮`, tideNames[phase], previous, arrival, `振幅 ${pretty(amp)}`]
    .filter(Boolean).join("，");
  return <figure className="tide-dial">
    {!legacy && <Trend tide={tide} />}
    <svg role="img" aria-label={title} viewBox="-184 -169 368 338" textAnchor="middle" dominantBaseline="central">
      {regions.map(([id, sx, sy]) => <path key={id} data-phase={id}
        d={`M0 0H${sx*rim}A${rim} ${rim} 0 0 ${sx === sy ? 1 : 0} 0 ${sy*rim}Z`}
        fill="var(--tide-shade)" opacity={id === phase ? .36 : .14} />)}
      <g stroke="currentColor" fill="none">
        <circle r={rim} stroke="var(--menu-brass)" strokeWidth="1.5" />
        <circle r={tideRadii.strong*unit} strokeDasharray="3 4" opacity=".65" />
        <circle r={tideRadii.cradle*unit} className="tide-cradle" strokeWidth={phase === "cradle" ? 2.5 : 1.25} />
        <path d="M-133 0H133M0-133V133" opacity=".4" />
        <path d="M-128-3L-133 0L-128 3M128-3L133 0L128 3M-3-128L0-133L3-128M-3 128L0 133L3 128" />
      </g>
      {!legacy && tide.trend !== null && <Compass trend={tide.trend} />}
      <g fill="currentColor" fontSize="16" fontWeight="700">
        <text y="-157">麻木</text><text y="157">激情</text>
        <text x="-165">理性</text><text x="165">感性</text>
        {regions.map(([id, sx, sy]) => {
          return <g key={id} data-phase={id} transform={`translate(${sx*135} ${sy*123})`}>
            <text fontSize={phase === id ? 20 : 17}>{tideNames[id]}</text>
            {phase === id && <path d="M-20 15H20" stroke="currentColor" strokeWidth="2" />}
          </g>;
        })}
        <text x={cx} y={cy} className="tide-origin">{tideNames.cradle}</text>
      </g>
      <g key={tide.round} className="tide-track">
        {steps.map(({ label, echo }, index) => {
          const kind = stepKind(label, echo);
          const from = route[index], to = route[index+1];
          const dx = to.x - from.x, dy = to.y - from.y;
          const length = Math.hypot(dx, dy);
          if (length < 1) return null;
          const angle = Math.atan2(dy, dx) * 180 / Math.PI;
          const width = kind === "recede" ? 2 : 3.5;
          const dash = kind === "echo" ? "4 4" : kind === "recede" ? "1 4" : undefined;
          return <g key={index} transform={`translate(${from.x} ${from.y}) rotate(${angle})`}
            data-step={kind} fill="none" strokeLinejoin="round" strokeLinecap="round">
            <path d={`M0 0H${length}`} stroke="var(--menu-field)" strokeWidth={width+2} />
            <path d={`M0 0H${length}`} stroke="currentColor" strokeWidth={width} strokeDasharray={dash} />
            {length >= 17 && <path d={`M${length*.6-5} -5l5 5-5 5`} stroke="currentColor" strokeWidth="3" />}
          </g>;
        })}
        {previous && <circle cx={baseX*unit} cy={baseY*unit} r={close ? 7 : 4.5}
          stroke="currentColor" strokeWidth="2" fill="none" />}
        <g transform={`translate(${x*unit} ${y*unit}) scale(${close ? .52 : 1})`}>
          <circle r="8.5" fill="var(--menu-field)" stroke="currentColor" strokeWidth="1.5" />
          <circle r="4.5" fill="var(--menu-field)" stroke="var(--menu-brass)" strokeWidth="4" />
        </g>
      </g>
    </svg>
    <figcaption>
      <strong>
        {previous && <span>○ {previous}</span>}
        <span className="tide-final">◉ {arrival}</span>
        <span>振幅 {pretty(amp)}</span>
      </strong>
      <Movements tide={tide} />
    </figcaption>
  </figure>;
}
