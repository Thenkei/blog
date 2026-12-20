import type { FigureMotif, FigureScene } from "./figureScenes";

type Point = readonly [number, number];

/** The drawing of a storyboard: 900×430 wide; on a phone 540×520, one station at a time. */
export const STORYBOARD_WIDE = { width: 900, height: 430 } as const;
export const STORYBOARD_COMPACT = { width: 540, height: 520 } as const;
/** Three stations, 105 frames each, at 30 fps. */
export const STORYBOARD_STAGE_FRAMES = 105;
export const STORYBOARD_FRAMES = STORYBOARD_STAGE_FRAMES * 3;
/** Where the second and third stations begin, as a share of the film. */
export const STORYBOARD_MARKS = [
  STORYBOARD_STAGE_FRAMES / (STORYBOARD_FRAMES - 1),
  (2 * STORYBOARD_STAGE_FRAMES) / (STORYBOARD_FRAMES - 1),
] as const;
/** The frame drawn on the still poster: the last station reached. */
export const STORYBOARD_POSTER_FRAME = STORYBOARD_FRAMES - 1;

const POSITIONS: Record<FigureMotif, readonly [Point, Point, Point]> = {
  pipeline: [[155, 215], [450, 215], [745, 215]],
  stack: [[450, 92], [450, 215], [450, 338]],
  network: [[165, 120], [450, 285], [735, 120]],
  queue: [[170, 215], [450, 215], [730, 215]],
  gauge: [[175, 282], [450, 220], [725, 148]],
  branch: [[170, 215], [450, 120], [730, 292]],
  orbit: [[215, 120], [450, 304], [685, 120]],
  exchange: [[165, 215], [450, 215], [735, 215]],
  comparison: [[170, 255], [450, 195], [730, 135]],
  route: [[155, 280], [450, 320], [745, 135]],
};

export const stationAt = (frame: number) => Math.min(2, Math.max(0, Math.floor(frame / STORYBOARD_STAGE_FRAMES)));

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const lerp = (start: number, end: number, progress: number) => start + (end - start) * progress;

// The inks of the atlas: structure in the second ink on firmer hairlines, the
// accent for what moves, flat paper, square corners, one weight of line.
const INK = "var(--visual-line)";
const RULE = "var(--rule-2)";
const HOT = "var(--visual-hot)";
const PAPER = "var(--visual-surface)";

function Link({ from, to, state, progress }: { from: Point; to: Point; state: "done" | "active" | "ahead"; progress: number }) {
  const middle = (from[0] + to[0]) / 2;
  const path = `M${from[0]} ${from[1]} C${middle} ${from[1]},${middle} ${to[1]},${to[0]} ${to[1]}`;
  return <>
    <path d={path} fill="none" stroke={RULE} strokeWidth="1.5" />
    {state === "ahead" ? null : <path
      d={path}
      fill="none"
      stroke={state === "active" ? HOT : INK}
      strokeWidth={state === "active" ? 2 : 1.5}
      pathLength="1"
      strokeDasharray="1"
      strokeDashoffset={state === "active" ? 1 - progress : 0}
    />}
  </>;
}

export function SceneArtwork({ scene, frame, compact, imageSrc }: {
  scene: FigureScene;
  frame: number;
  compact: boolean;
  imageSrc?: string | undefined;
}) {
  const stageIndex = stationAt(frame);
  const phase = clamp((frame - stageIndex * STORYBOARD_STAGE_FRAMES) / (STORYBOARD_STAGE_FRAMES - 1));
  const points = POSITIONS[scene.motif];
  const source = points[Math.max(0, stageIndex - 1)]!;
  const target = points[stageIndex]!;
  const packetX = lerp(source[0], target[0], phase);
  const packetY = lerp(source[1], target[1], phase);
  const orbitAngle = frame / 24;
  const travel = (frame % STORYBOARD_STAGE_FRAMES) / STORYBOARD_STAGE_FRAMES;
  const linkState = (index: number) => (stageIndex > index + 1 ? "done" : stageIndex === index + 1 ? "active" : "ahead");

  return <div className={`native-scene-art native-scene-${scene.motif}${compact ? " native-scene-compact" : ""}`}>
    {imageSrc ? <img className="native-scene-image" src={imageSrc} alt="" /> : null}
    <svg className="native-scene-background" viewBox="0 0 900 430" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      {scene.motif === "stack" ? <>
        {[0, 1, 2].map((level) => <rect key={level} x={245 + level * 28} y={45 + level * 123} width={410 - level * 56} height="96" fill={PAPER} stroke={INK} strokeWidth="1.3" opacity={level <= stageIndex ? 1 : .35} />)}
        <path d="M450 70V364" stroke={HOT} strokeWidth="1.5" strokeDasharray="6 6" />
      </> : null}
      {scene.motif === "network" ? <>
        {[82, 205, 328].map((y) => <path key={y} d={`M450 215C310 ${y} 260 ${y} 130 ${y}M450 215C590 ${y} 640 ${y} 770 ${y}`} fill="none" stroke={RULE} strokeWidth="1.3" />)}
        <circle cx="450" cy="215" r="9" fill={PAPER} stroke={HOT} strokeWidth="1.3" />
        <circle cx="450" cy="215" r="3.5" fill={HOT} opacity={.55 + .45 * Math.sin(frame / 10) ** 2} />
      </> : null}
      {scene.motif === "queue" ? <>
        {[0, 1, 2, 3, 4].map((item) => <rect key={item} x={46 + item * 25} y={115 + (item % 2) * 36} width="16" height="16" fill={HOT} opacity={stageIndex === 0 ? .8 : .25} />)}
        <rect x="383" y="122" width="134" height="188" fill="none" stroke={HOT} strokeWidth="1.3" strokeDasharray="6 6" />
        <path d="M375 138L450 190L525 138" fill="none" stroke={HOT} strokeWidth="1.3" opacity=".6" />
      </> : null}
      {scene.motif === "gauge" ? <>
        <path d="M90 334H810" stroke={RULE} strokeWidth="1.5" />
        <path d="M90 334H810" stroke={HOT} strokeWidth="3" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - (stageIndex + phase) / 3} />
        <path d="M600 72V342" stroke={INK} strokeWidth="1.3" strokeDasharray="6 5" />
        <circle cx={90 + 720 * (stageIndex + phase) / 3} cy="334" r="7" fill={HOT} />
      </> : null}
      {scene.motif === "branch" ? <>
        <path d="M170 215C340 215 340 120 450 120M450 120C590 120 600 292 730 292" fill="none" stroke={INK} strokeWidth="1.5" />
        <path d="M450 120C570 120 645 95 785 75" fill="none" stroke={HOT} strokeWidth="1.5" strokeDasharray="7 6" opacity={stageIndex >= 1 ? 1 : .3} />
        <rect x="756" y="49" width="55" height="50" fill={PAPER} stroke={HOT} strokeWidth="1.3" opacity={stageIndex >= 1 ? 1 : .3} />
      </> : null}
      {scene.motif === "orbit" ? <>
        <ellipse cx="450" cy="215" rx="278" ry="143" fill="none" stroke={RULE} strokeWidth="1.3" strokeDasharray="6 6" />
        <circle cx={450 + 278 * Math.cos(orbitAngle)} cy={215 + 143 * Math.sin(orbitAngle)} r="6" fill={HOT} />
        <circle cx="450" cy="215" r="9" fill={PAPER} stroke={INK} strokeWidth="1.3" />
      </> : null}
      {scene.motif === "exchange" ? <>
        <rect x="38" y="58" width="325" height="305" fill="none" stroke={RULE} strokeWidth="1.3" strokeDasharray="6 6" />
        <rect x="537" y="58" width="325" height="305" fill="none" stroke={RULE} strokeWidth="1.3" strokeDasharray="6 6" />
        <path d="M170 160H730M730 285H170" fill="none" stroke={HOT} strokeWidth="1.5" strokeDasharray="7 6" opacity=".7" />
        <circle cx={170 + 560 * travel} cy="160" r="6" fill={HOT} />
        <circle cx={730 - 560 * travel} cy="285" r="4.5" fill={HOT} opacity=".75" />
      </> : null}
      {scene.motif === "comparison" ? <>
        {[0, 1, 2].map((bar) => <g key={bar}>
          <rect x={92 + bar * 280} y={90 + bar * 35} width="155" height={255 - bar * 35} fill={PAPER} stroke={INK} strokeWidth="1.3" />
          <rect x={92 + bar * 280} y={345 - (bar + 1) * (stageIndex + 1) * 24} width="155" height={(bar + 1) * (stageIndex + 1) * 24} fill={HOT} opacity={bar === stageIndex ? .4 : .16} />
        </g>)}
      </> : null}
      {scene.motif === "route" ? <>
        {[0, 1, 2, 3].map((line) => <path key={line} d={`M40 ${110 + line * 70}C220 ${55 + line * 70} 270 ${155 + line * 70} 430 ${110 + line * 70}S650 ${55 + line * 70} 860 ${110 + line * 70}`} fill="none" stroke={RULE} strokeWidth="1.2" />)}
        <path d="M155 280C310 120 355 370 450 320S610 210 745 135" fill="none" stroke={HOT} strokeWidth="2" strokeDasharray="8 7" />
      </> : null}
      {scene.motif === "pipeline" || scene.motif === "queue" || scene.motif === "network" ? <>
        <Link from={points[0]} to={points[1]} state={linkState(0)} progress={stageIndex === 1 ? phase : 1} />
        <Link from={points[1]} to={points[2]} state={linkState(1)} progress={stageIndex === 2 ? phase : 1} />
      </> : null}
      {scene.motif === "route" || scene.motif === "gauge" || scene.motif === "branch" ? <circle cx={packetX} cy={packetY} r="7" fill={HOT} /> : null}
    </svg>
    {scene.stages.map((stage, index) => {
      if (compact && index !== stageIndex) return null;
      const [x, y] = points[index]!;
      return <div
        key={`${index}-${stage.nodeLabel}`}
        className={`native-scene-node${index === stageIndex ? " is-active" : ""}${index < stageIndex ? " is-complete" : ""}`}
        style={{
          left: compact ? "50%" : `${x / 900 * 100}%`,
          top: compact ? "50%" : `${y / 430 * 100}%`,
          opacity: index > stageIndex ? .45 : 1,
        }}
      >
        <span className="native-scene-node-index">{String(index + 1).padStart(2, "0")}</span>
        <strong>{stage.nodeLabel}</strong>
      </div>;
    })}
  </div>;
}
