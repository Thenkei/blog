// Dev-only preview for bespoke scenes (served by `npm run dev`, not built):
//   /blog/scene-lab.html?id=<scene>&frame=<n|all|settled|probe>&theme=<light|dark|mountain|rocket>&compact=1&locale=fr&play=1&lift=0.3
import { StrictMode, use, Suspense, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "../styles/fonts.css";
import "../styles/tokens.css";
import "../styles/base.css";
import "../styles/article.css";
import "../styles/figures.css";
import "../styles/article-scenes.css";
import BespokePlayer from "../features/posts/motion/bespoke/BespokePlayer";
import { bespokeSceneIds, loadBespokeScene } from "../features/posts/motion/bespoke/registry";
import { SceneShell } from "../features/posts/motion/bespoke/SceneShell";
import { COMPACT, COMPACT_TYPE_LIFT, WIDE } from "../features/posts/motion/bespoke/primitives";
import type { BespokeScene } from "../features/posts/motion/bespoke/types";
import type { PostLocale } from "../features/posts/content/types";
import { diffProbe, isFault, probeTile, type ProbeFinding } from "./sceneProbe";

const params = new URLSearchParams(location.search);
const id = params.get("id");
const compact = params.get("compact") === "1";
const locale: PostLocale = params.get("locale") === "fr" ? "fr" : "en";
// &lift=0.25: the compact canvas's type lift, in place of the scene's own.
const typeLift = params.has("lift") ? Number(params.get("lift")) : undefined;
document.documentElement.setAttribute("data-theme", params.get("theme") ?? "dark");

function Lab({ sceneId }: { sceneId: string }) {
  const scene = use(loadBespokeScene(sceneId));
  // The figure as an article sets it: the reading column (789px at most), the
  // player, its control under the plate and the caption. The player picks its
  // canvas from the window's width, as on the page.
  if (params.get("play") === "1") return <div style={{ width: "min(789px, 100% - 2 * var(--page-pad))", margin: "48px auto" }}>
    <figure className="post-visual bespoke-scene-figure inline-motion-figure" aria-label={scene.title[locale]}>
      <BespokePlayer scene={scene} locale={locale} />
      <figcaption>{scene.caption[locale]}</figcaption>
    </figure>
  </div>;
  const frameParam = params.get("frame") ?? "all";
  // all: the middle of each beat; settled: the end of each beat, when its moves
  // are done (where each beat lands); probe: both, the poster and the last frame,
  // checked by the probe (sceneProbe.ts) against the same frames at lift 0.
  const middles = scene.beats.map((beat, index) => Math.round((beat.at + (scene.beats[index + 1]?.at ?? scene.durationInFrames)) / 2));
  const ends = scene.beats.map((beat, index) => (scene.beats[index + 1]?.at ?? scene.durationInFrames) - 3);
  const frames = frameParam === "all"
    ? [...middles, scene.posterFrame, scene.durationInFrames - 1]
    : frameParam === "settled"
      ? [...new Set([...ends, scene.posterFrame])]
      : frameParam === "probe"
        ? [...new Set([...middles, ...ends, scene.posterFrame, scene.durationInFrames - 1])]
        : frameParam.split(",").map(Number);
  const probe = frameParam === "probe";
  return <>
    <Tiles scene={scene} frames={frames} lift={typeLift} />
    {probe && compact ? <Tiles scene={scene} frames={frames} lift={0} reference /> : null}
    {probe ? <ProbeReport scene={scene} /> : null}
  </>;
}

function Tiles({ scene, frames, lift, reference = false }: { scene: BespokeScene; frames: readonly number[]; lift: number | undefined; reference?: boolean }) {
  const size = compact ? COMPACT : WIDE;
  // The lift 0 row is the probe's reference: its tiles carry data-reference-frame, not data-frame.
  return <div data-reference={reference ? "" : undefined} style={{ display: "flex", flexWrap: "wrap", gap: 16, padding: 16 }}>
    {frames.map((frame) => <div key={frame} {...{ [reference ? "data-reference-frame" : "data-frame"]: frame }} style={{ width: size.width, height: size.height, position: "relative", overflow: "hidden", outline: "1px solid var(--divider)" }}>
      <div className="bespoke-scene-composition" style={{ position: "absolute", inset: 0 }}>
        <SceneShell scene={scene} frame={Math.min(frame, scene.durationInFrames - 1)} compact={compact} locale={locale} typeLift={lift} />
      </div>
      <code style={{ position: "absolute", right: 8, bottom: 8, color: "var(--text-muted)", fontSize: 11 }}>f{frame}{reference ? " · lift 0" : ""}</code>
    </div>)}
  </div>;
}

export type SceneProbeResult = { id: string; locale: PostLocale; compact: boolean; lift: number; findings: ProbeFinding[]; reference: ProbeFinding[]; added: ProbeFinding[] };

// The probe's verdict once the fonts are in: on the compact canvas, what the
// lift adds against lift 0 (`added`, which must be empty); on the wide one,
// what it finds. Also on window.__sceneProbe for scripts.
function ProbeReport({ scene }: { scene: BespokeScene }) {
  const [result, setResult] = useState<SceneProbeResult>();
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    void document.fonts.ready.then(() => new Promise((resolve) => setTimeout(resolve, 60))).then(() => {
      const read = (attribute: string) => [...document.querySelectorAll<HTMLElement>(`[${attribute}]`)].flatMap((tile) => probeTile(tile, tile.getAttribute(attribute) ?? ""));
      const findings = read("data-frame");
      const reference = compact ? read("data-reference-frame") : [];
      const lift = compact ? Math.min(COMPACT_TYPE_LIFT, typeLift ?? scene.compactTypeLift ?? 0) : 0;
      const next = { id: id ?? "", locale, compact, lift, findings, reference, added: compact ? diffProbe(reference, findings) : findings.filter(isFault) };
      (window as unknown as { __sceneProbe?: SceneProbeResult }).__sceneProbe = next;
      setResult(next);
    });
  }, [scene]);
  if (!result) return null;
  const list = result.added;
  return <pre id="scene-probe" data-added={list.length} style={{ margin: 16, font: "12px/1.5 var(--font-mono, monospace)", color: "var(--text)" }}>
    {result.compact ? `probe, lift ${result.lift} against lift 0: ${list.length} new` : `probe, wide canvas: ${list.length} found`}
    {list.map((f) => `\n  f${f.frame} ${f.kind} "${f.a}"${f.b ? ` / "${f.b}"` : ""} ${f.v}`).join("")}
  </pre>;
}

// Contact sheet for review: ?sheet=1&from=0&count=12&at=poster|end|0.5
function Sheet() {
  const from = Number(params.get("from") ?? 0);
  const count = Number(params.get("count") ?? 12);
  const ids = bespokeSceneIds.slice(from, from + count);
  return <div style={{ display: "grid", gridTemplateColumns: `repeat(2, ${(compact ? 270 : 480)}px)`, gap: 12, padding: 12 }}>
    {ids.map((sceneId) => <SheetTile key={sceneId} sceneId={sceneId} />)}
  </div>;
}

function SheetTile({ sceneId }: { sceneId: string }) {
  const scene = use(loadBespokeScene(sceneId));
  const size = compact ? COMPACT : WIDE;
  const at = params.get("at") ?? "poster";
  const frame = at === "poster" ? scene.posterFrame : at === "end" ? scene.durationInFrames - 1 : Math.round(Number(at) * (scene.durationInFrames - 1));
  return <div style={{ width: size.width / 2, height: size.height / 2 + 16, overflow: "hidden" }}>
    <code style={{ fontSize: 10, color: "var(--text-muted)" }}>{sceneId}</code>
    <div style={{ width: size.width, height: size.height, transform: "scale(.5)", transformOrigin: "0 0", position: "relative" }}>
      <div className="bespoke-scene-composition" style={{ position: "absolute", inset: 0 }}>
        <SceneShell scene={scene} frame={frame} compact={compact} locale={locale} typeLift={typeLift} />
      </div>
    </div>
  </div>;
}

createRoot(document.getElementById("root")!).render(<StrictMode>
  {params.get("sheet") === "1" ? <Suspense fallback={null}><Sheet /></Suspense> : id
    ? <Suspense fallback={null}><Lab sceneId={id} /></Suspense>
    : <ul>{bespokeSceneIds.map((sceneId) => <li key={sceneId}><a href={`?id=${sceneId}`}>{sceneId}</a></li>)}</ul>}
</StrictMode>);
