import {
  useId,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useMarkLabels } from "./markLabels";
import type { ReadingStore } from "./readingStore";

/**
 * The plot of a band, in the units of its viewBox: 1000 wide, 46 high,
 * stretched to the track's width and drawn 1:1 in height, so a y here is a
 * y in pixels from the top of the plot. The axis sits at 30, the highest
 * point of a profile at 9, so the marker (a 10px ring) clears the header.
 */
export const BAND_PLOT_WIDTH = 1000;
export const BAND_PLOT_HEIGHT = 46;
export const BAND_AXIS_Y = 30;
export const BAND_CEILING_Y = 9;
/** The plot starts this far under the top of the band. */
const BAND_PLOT_TOP = 4;
/** Two labels closer than this: the one of lower priority is not printed. */
const LABEL_GAP_PX = 12;
/**
 * Which label stays when two collide: the number of the section being read,
 * then the end of the route, then the other numbers; once the reader has
 * arrived, the end of the route.
 */
const END_PRIORITY = 2;
const CURRENT_PRIORITY = 3;
const REACHED_END_PRIORITY = 4;

/** The plot y of a height, from 0 (on the axis) to 1 (the ceiling). */
export function bandPlotY(share: number): number {
  return BAND_AXIS_Y - share * (BAND_AXIS_Y - BAND_CEILING_Y);
}

/** A polyline through plot points, from x = 0 to x = 1000. */
export function bandPlotPath(points: ReadonlyArray<readonly [number, number]>): string {
  return points
    .map(([x, y], index) => `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(2)}`)
    .join("");
}

export type BandReadout = readonly [string, string];

type ReadingBandProps = {
  store: ReadingStore;
  /** The theme's hook: `mountain-progress` or `rocket-progress`. */
  className: string;
  labelClassName: string;
  /** "Reading 34%". */
  label: string;
  /** The profile, as a path through plot points from x 0 to x 1000. */
  trace: string;
  /** The plot y of the profile at a progress, on the drawn path. */
  heightAt: (progress: number) => number;
  /** The two live values beside the label, for a progress. */
  readout: (progress: number) => BandReadout;
  /** The name of the end of the route, printed at its end. */
  endLabel: string;
  endReached: boolean;
  /** The marker, centred on the point (0, 0) of its box. */
  marker: ReactNode;
  /** State hooks of the theme (`data-*`). */
  attributes?: Readonly<Record<string, string>> | undefined;
  /** Drawn in the track, at its start (the liftoff). */
  children?: ReactNode;
};

/**
 * The reading band of Trail and Space: 64px under the header, pinned while
 * the article is read. Columns 1 to 3 carry the label and the live readout;
 * columns 4 to 12, above the text they measure, carry the profile, a tick and
 * a number per section, the end of the route and the marker.
 *
 * What moves is written on each frame by `store.onFrame`, as transforms: the
 * marker rides a carriage moved by its own width times the progress (linear
 * with reading) and is lifted to the profile; the lit trace is the same path
 * seen through a window that slides open with the reader. Nothing re-renders
 * on a scroll frame but the readout's text.
 */
export function ReadingBand({
  store,
  className,
  labelClassName,
  label,
  trace,
  heightAt,
  readout,
  endLabel,
  endReached,
  marker,
  attributes,
  children,
}: ReadingBandProps) {
  const labelId = useId();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const marksRef = useRef<HTMLDivElement | null>(null);
  const carriageRef = useRef<HTMLSpanElement | null>(null);
  const liftRef = useRef<HTMLSpanElement | null>(null);
  const windowRef = useRef<HTMLSpanElement | null>(null);
  const litPlotRef = useRef<SVGSVGElement | null>(null);
  const firstValueRef = useRef<HTMLSpanElement | null>(null);
  const secondValueRef = useRef<HTMLSpanElement | null>(null);
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const { marks, numbers, current } = snapshot;

  useLayoutEffect(() => {
    const carriage = carriageRef.current;
    const lift = liftRef.current;
    const litWindow = windowRef.current;
    const litPlot = litPlotRef.current;
    const first = firstValueRef.current;
    const second = secondValueRef.current;
    if (!carriage || !lift || !litWindow || !litPlot || !first || !second) {
      return;
    }

    const draw = (progress: number) => {
      const share = progress / 100;
      carriage.style.transform = `translate3d(${(share * 100).toFixed(3)}%, 0, 0)`;
      litWindow.style.transform = `translate3d(${((share - 1) * 100).toFixed(3)}%, 0, 0)`;
      litPlot.style.transform = `translate3d(${((1 - share) * 100).toFixed(3)}%, 0, 0)`;
      lift.style.transform = `translate3d(0, ${(BAND_PLOT_TOP + heightAt(progress)).toFixed(2)}px, 0)`;
      const [firstValue, secondValue] = readout(progress);
      // Reading text is not a layout read; the text changes only when the
      // value printed does.
      if (first.textContent !== firstValue) {
        first.textContent = firstValue;
      }
      if (second.textContent !== secondValue) {
        second.textContent = secondValue;
      }
    };

    draw(store.getProgress());
    return store.onFrame(draw);
  }, [store, heightAt, readout]);

  useMarkLabels(
    trackRef,
    marksRef,
    "center",
    LABEL_GAP_PX,
    `${marks.join()}|${numbers.join()}|${endLabel}`,
    `${current}|${endReached}`,
  );

  const area = `${trace}L${BAND_PLOT_WIDTH} ${BAND_AXIS_Y}L0 ${BAND_AXIS_Y}Z`;

  return (
    <div
      className={`reading-band ${className}`}
      role="progressbar"
      aria-labelledby={labelId}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={snapshot.rounded}
      {...attributes}
    >
      <div className="container grid reading-band-grid">
        <p className="reading-band-read">
          <span id={labelId} className={`reading-progress-label ${labelClassName}`}>
            {label}
          </span>
          <span className="reading-band-readout" aria-hidden="true">
            <span className="reading-band-value" ref={firstValueRef} />
            <span className="reading-band-separator"> · </span>
            <span className="reading-band-value" ref={secondValueRef} />
          </span>
        </p>
        <div className="reading-band-track" ref={trackRef} aria-hidden="true">
          <svg
            className="reading-band-plot"
            viewBox={`0 0 ${BAND_PLOT_WIDTH} ${BAND_PLOT_HEIGHT}`}
            preserveAspectRatio="none"
            focusable="false"
          >
            <path className="reading-band-area" d={area} />
            <path className="reading-band-axis" d={`M0 ${BAND_AXIS_Y}H${BAND_PLOT_WIDTH}`} />
            <path className="reading-band-trace" d={trace} />
          </svg>
          <span className="reading-band-window" ref={windowRef}>
            <svg
              className="reading-band-plot reading-band-plot-lit"
              ref={litPlotRef}
              viewBox={`0 0 ${BAND_PLOT_WIDTH} ${BAND_PLOT_HEIGHT}`}
              preserveAspectRatio="none"
              focusable="false"
            >
              <path className="reading-band-trace-lit" d={trace} />
            </svg>
          </span>
          <div className="reading-band-marks" ref={marksRef}>
            {marks.map((mark, index) => (
              <span
                key={index}
                className="reading-band-mark"
                data-current={index === current ? "true" : "false"}
                style={{ left: `${mark}%` }}
              />
            ))}
            <span
              className="reading-band-mark reading-band-end"
              data-current={endReached ? "true" : "false"}
              style={{ left: "100%" }}
            />
            {/* A section the author left unnumbered keeps its tick only. */}
            {marks.map((mark, index) =>
              numbers[index] ? (
                <span
                  key={`number-${index}`}
                  className="reading-band-number"
                  data-mark-label=""
                  data-at={mark}
                  data-priority={index === current ? CURRENT_PRIORITY : 1}
                  data-current={index === current ? "true" : "false"}
                >
                  {numbers[index]}
                </span>
              ) : null,
            )}
            <span
              className="reading-band-number reading-band-end-label"
              data-mark-label=""
              data-at={100}
              data-align="end"
              data-priority={endReached ? REACHED_END_PRIORITY : END_PRIORITY}
              data-current={endReached ? "true" : "false"}
            >
              {endLabel}
            </span>
          </div>
          {children}
          <span className="reading-band-carriage" ref={carriageRef}>
            <span className="reading-band-lift" ref={liftRef}>
              {marker}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
