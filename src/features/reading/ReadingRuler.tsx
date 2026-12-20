import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { useMarkLabels } from "./markLabels";
import type { ReadingStore } from "./readingStore";

type ReadingRulerProps = {
  store: ReadingStore;
  /** The theme on screen, for the stylesheet's hooks. */
  theme: string;
  label: string;
};

/** Two numbers closer than this: the one of lower priority is not printed. */
const NUMBER_GAP_PX = 8;

/**
 * The instrument of Light and Dark, and of every theme on phones: the
 * header's bottom rule becomes a ruler. A tick and a mono number per section,
 * placed where the section opens, a taller tick and an ink number for the
 * section being read, and a 2px signal line growing along the rule.
 *
 * It is drawn inside the header (a portal into `.global-header`), the only
 * place nothing scrolls over: the page is a stacking context under the
 * header. Without a header (a component rendered on its own) it stays where
 * it is rendered.
 */
export function ReadingRuler({ store, theme, label }: ReadingRulerProps) {
  const labelId = useId();
  const [host, setHost] = useState<HTMLElement | "inline" | null>(null);
  const fillRef = useRef<HTMLSpanElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const numbersRef = useRef<HTMLSpanElement | null>(null);
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const { marks, numbers, current } = snapshot;

  useLayoutEffect(() => {
    setHost(document.querySelector<HTMLElement>(".global-header") ?? "inline");
  }, []);

  useLayoutEffect(() => {
    const fill = fillRef.current;
    if (!fill) {
      return;
    }
    const draw = (progress: number) => {
      fill.style.transform = `scaleX(${(progress / 100).toFixed(4)})`;
    };
    draw(store.getProgress());
    return store.onFrame(draw);
  }, [store, host]);

  useMarkLabels(
    trackRef,
    numbersRef,
    "after",
    NUMBER_GAP_PX,
    `${host === null ? "" : "on"}|${marks.join()}|${numbers.join()}`,
    String(current),
  );

  if (host === null) {
    return null;
  }

  const ruler = (
    <div className="reading-ruler-host" data-theme-ruler={theme}>
      <div className="container">
        <div
          ref={trackRef}
          className={`reading-ruler clean-progress clean-progress-${theme}`}
          role="progressbar"
          aria-labelledby={labelId}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={snapshot.rounded}
        >
          {/* The ruler shows no percentage: its line says it to the eye, and
              this label to assistive technology. */}
          <span
            id={labelId}
            className="reading-progress-label clean-progress-label visually-hidden"
          >
            {label}
          </span>
          <span className="reading-ruler-fill" ref={fillRef} aria-hidden="true" />
          <span className="reading-ruler-marks" aria-hidden="true" ref={numbersRef}>
            {marks.map((mark, index) => (
              <span
                key={index}
                className="reading-ruler-mark"
                data-current={index === current ? "true" : "false"}
                data-passed={index < current ? "true" : "false"}
                style={{ left: `${mark}%` }}
              />
            ))}
            <span className="reading-ruler-mark reading-ruler-end" style={{ left: "100%" }} />
            {/* A section the author left unnumbered keeps its tick only. */}
            {marks.map((mark, index) =>
              numbers[index] ? (
                <span
                  key={`number-${index}`}
                  className="reading-ruler-number"
                  data-mark-label=""
                  data-at={mark}
                  data-priority={index === current ? 2 : 1}
                  data-current={index === current ? "true" : "false"}
                >
                  {numbers[index]}
                </span>
              ) : null,
            )}
          </span>
        </div>
      </div>
    </div>
  );

  return host === "inline" ? ruler : createPortal(ruler, host);
}
