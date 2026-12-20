import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { useTheme } from "../../app/providers/ThemeProvider";
import { useLocaleTranslation } from "../../shared/components/useLocaleTranslation";
import { MountainReadingProgress } from "./MountainReadingProgress";
import { LineCourseDrawing, type DrawnMark } from "./ReadingCourse";
import { RocketReadingProgress } from "./RocketReadingProgress";
import {
  computeCourseStride,
  formatMarkerTransform,
  getCourseGeometry,
  placeCourseMarker,
  sampleReadingCourse,
  type CourseKind,
} from "./readingCourseGeometry";
import {
  computeArticleReadingProgress,
  computeMinutesLeft,
  computeRocketReadingState,
  computeSectionReach,
  mapReadingToCourse,
  placeCourseMarks,
  type CourseMark,
  type RocketReadingPhase,
} from "./readingProgressState";
import { findSectionHeadings, measureReadingLine } from "./readingSections";
import { useMediaQuery } from "./useMediaQuery";

type ReadingProgressBarProps = {
  /** The block the progress runs over: the rail and the text. */
  articleRef: RefObject<HTMLElement | null>;
  contentKey: string;
  /** The post's reading time, for the minutes left in the readout. */
  readingMinutes?: number | undefined;
};

/**
 * Phones, in portrait or landscape, and windows too low for a drawing: up to
 * 640px tall (a laptop's browser under its toolbars), the Trail or Space
 * drawing would take the room of two or three entries of the contents under
 * it, which would show only two or three; the ruled line leaves them about
 * five. The Trail and Space drawings are not rendered at all there (pinned
 * by the reading-progress-bar tests), so no work runs for a scene nobody
 * sees.
 */
export const COMPACT_READING_QUERY = "(max-width: 900px), (max-height: 640px)";

/**
 * Where the rail folds (article.css): the text takes the full width, the
 * contents become a line above it, and the progress is a 2px line under the
 * header in every theme.
 */
export const READING_LINE_QUERY = "(max-width: 1040px)";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/** Under reduced motion the plume keeps one length while the ship flies. */
const STEADY_BOOST = 0.6;

type Layout = {
  span: { articleTop: number; articleBottom: number };
  viewportHeight: number;
  marks: CourseMark[];
};

function sameMarks(a: readonly DrawnMark[], b: readonly DrawnMark[]): boolean {
  return (
    a.length === b.length &&
    a.every((mark, index) => {
      const other = b[index];
      return (
        other !== undefined &&
        Math.abs(mark.drawn - other.drawn) < 1e-5 &&
        Math.abs(mark.x - other.x) < 0.01 &&
        Math.abs(mark.y - other.y) < 0.01
      );
    })
  );
}

/**
 * Reading progress, in the article's rail from 1041px (the course device,
 * above the contents) and as a line under the header below that.
 *
 * The course: Light and Dark run a ruled line, Trail the elevation profile
 * of the home scene's course with its runner, Space a launch arc to a moon
 * with the scene's ship. One ring per section stands where that section's
 * heading reaches the reading line, the line where the contents list makes
 * it current; a section whose heading reaches it only once the text is over
 * has its ring at the destination, and the list makes it current at the end
 * too. A mono readout gives the percentage and the minutes left.
 *
 * Work per scroll frame: one passive scroll listener, one animation frame,
 * the scroll position read once, then custom properties and the marker's
 * transform written (the stylesheets read them in transforms and opacities).
 * Geometry is read only when the layout changes (resize, the article or the
 * page changing size, fonts), never after a write in the same frame.
 */
export function ReadingProgressBar({
  articleRef,
  contentKey,
  readingMinutes,
}: ReadingProgressBarProps) {
  const { appliedTheme } = useTheme();
  const { t, locale } = useLocaleTranslation();
  const isFolded = useMediaQuery(READING_LINE_QUERY);
  const isCompact = useMediaQuery(COMPACT_READING_QUERY);
  const isReducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);

  const kind: CourseKind | null = isFolded
    ? null
    : appliedTheme === "mountain" && !isCompact
      ? "trail"
      : appliedTheme === "rocket" && !isCompact
        ? "space"
        : "line";
  const geometry = kind === null ? null : getCourseGeometry(kind);

  const [percent, setPercent] = useState(0);
  const [minutesLeft, setMinutesLeft] = useState<number | null>(() =>
    computeMinutesLeft(readingMinutes, 0),
  );
  const [started, setStarted] = useState(false);
  const [phase, setPhase] = useState<RocketReadingPhase>("ignition");
  const [marks, setMarks] = useState<DrawnMark[]>([]);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const markerRef = useRef<SVGGElement | null>(null);

  useLayoutEffect(() => {
    let frame: number | null = null;
    let layoutChanged = true;
    let layout: Layout | null = null;
    let stride = "a";
    let reachedCount = -1;
    let alive = true;

    const measure = () => {
      const body = articleRef.current;
      if (!body) {
        layout = null;
        return;
      }

      const scrollY = window.scrollY;
      const viewportHeight = window.innerHeight;
      const box = body.getBoundingClientRect();
      const span = {
        articleTop: box.top + scrollY,
        articleBottom: box.bottom + scrollY,
      };
      const line = measureReadingLine();
      const reached = findSectionHeadings(body).map(
        (heading) =>
          computeArticleReadingProgress({
            ...span,
            scrollY: computeSectionReach(
              heading.getBoundingClientRect().top + scrollY,
              line,
            ),
            viewportHeight,
          }) / 100,
      );

      let courseMarks: CourseMark[] = [];
      let drawnMarks: DrawnMark[] = [];
      if (geometry) {
        courseMarks = placeCourseMarks(reached, {
          gap: geometry.markGap / geometry.length,
          min: geometry.firstMark,
          max: geometry.lastMark,
        });
        drawnMarks = courseMarks.map((mark, index) => {
          const point = sampleReadingCourse(geometry, mark.drawn);
          return { key: `section-${index}`, drawn: mark.drawn, x: point.x, y: point.y };
        });
      }

      layout = { span, viewportHeight, marks: courseMarks };
      setMarks((current) => (sameMarks(current, drawnMarks) ? current : drawnMarks));
    };

    const draw = () => {
      const root = rootRef.current;
      if (!layout || !root) {
        return;
      }

      const value = computeArticleReadingProgress({
        ...layout.span,
        scrollY: window.scrollY,
        viewportHeight: layout.viewportHeight,
      });
      const read = value / 100;

      root.style.setProperty("--read", read.toFixed(4));
      if (geometry) {
        // The Space ship flies linearly with the reading (a contract of the
        // brief), even where the rings of short sections were spread apart:
        // such a ring then lights a little before or after the ship passes
        // it. On the line and the Trail profile, each leg between two rings
        // runs at its own pace, so the marker stands on a ring when its
        // section is reached.
        const course =
          geometry.kind === "space" ? read : mapReadingToCourse(read, layout.marks);
        root.style.setProperty("--course", course.toFixed(5));

        // The sections reached, by the rule of the contents list: a ring is
        // full from the scroll position where its heading reaches the line,
        // wherever the marker stands then.
        const reached = layout.marks.filter((mark) => mark.at <= read).length;
        if (reached !== reachedCount) {
          reachedCount = reached;
          root.style.setProperty("--reached", String(reached));
        }

        const marker = markerRef.current;
        if (marker) {
          marker.setAttribute(
            "transform",
            formatMarkerTransform(placeCourseMarker(geometry, course)),
          );
          if (geometry.kind === "trail") {
            const next = isReducedMotion
              ? "a"
              : computeCourseStride(geometry, course);
            if (next !== stride) {
              stride = next;
              marker.setAttribute("data-stride", next);
            }
          }
        }

        if (geometry.kind === "space") {
          const flight = computeRocketReadingState(value);
          const boost =
            value <= 0 || flight.orbitActive
              ? 0
              : isReducedMotion
                ? STEADY_BOOST
                : flight.boostPower;
          root.style.setProperty("--boost", boost.toFixed(3));
          setPhase(flight.phase);
        }
      }

      setPercent(Math.floor(value));
      setStarted(value > 0);
      setMinutesLeft(computeMinutesLeft(readingMinutes, read));
    };

    const run = () => {
      frame = null;
      if (layoutChanged) {
        layoutChanged = false;
        measure();
      }
      draw();
    };

    const schedule = () => {
      if (frame === null) {
        frame = window.requestAnimationFrame(run);
      }
    };

    const handleLayoutChange = () => {
      layoutChanged = true;
      schedule();
    };

    // Before the first paint: the device shows where the reader is.
    run();

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", handleLayoutChange);
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(handleLayoutChange);
    if (articleRef.current) {
      observer?.observe(articleRef.current);
    }
    // The title page above the text grows when its cover arrives.
    observer?.observe(document.documentElement);
    void document.fonts?.ready.then(() => {
      if (alive) {
        handleLayoutChange();
      }
    });

    return () => {
      alive = false;
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", handleLayoutChange);
      observer?.disconnect();
      if (frame !== null) {
        window.cancelAnimationFrame(frame);
      }
    };
  }, [articleRef, contentKey, geometry, isReducedMotion, readingMinutes]);

  // The drawing changes with the layout (its marks), not with the scroll: the
  // same element is handed back while the percentage moves, and React leaves
  // the drawing alone.
  const drawing = useMemo(() => {
    if (geometry === null) {
      return null;
    }
    if (geometry.kind === "trail") {
      return (
        <MountainReadingProgress
          geometry={geometry}
          marks={marks}
          markerRef={markerRef}
        />
      );
    }
    if (geometry.kind === "space") {
      return (
        <RocketReadingProgress
          geometry={geometry}
          marks={marks}
          markerRef={markerRef}
        />
      );
    }
    return (
      <LineCourseDrawing geometry={geometry} marks={marks} markerRef={markerRef} />
    );
  }, [geometry, marks]);

  const percentText = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        style: "percent",
        maximumFractionDigits: 0,
      }),
    [locale],
  ).format(percent / 100);
  // A fixed name; the value says how far and how long is left.
  const label = t("ui.readingProgress");
  const finished = percent >= 100;
  const remaining =
    minutesLeft === null
      ? undefined
      : finished
        ? t(
            kind === "trail"
              ? "ui.readingAtPass"
              : kind === "space"
                ? "ui.readingInOrbit"
                : "ui.readingFinished",
          )
        : t(
            kind === "trail"
              ? "ui.readingToPass"
              : kind === "space"
                ? "ui.readingToMoon"
                : "ui.readingLeft",
            { count: minutesLeft },
          );

  if (kind === null || geometry === null) {
    return (
      <div
        ref={rootRef}
        className="reading-line"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={remaining === undefined ? undefined : `${percentText}, ${remaining}`}
        aria-label={label}
      >
        <span className="reading-line-fill" />
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      className={`reading-course reading-course-${kind}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-valuetext={remaining === undefined ? undefined : `${percentText}, ${remaining}`}
      aria-label={label}
      data-started={started}
      data-finished={finished}
      data-reduced-motion={isReducedMotion}
      data-flight-phase={kind === "space" ? phase : undefined}
      data-orbiting={kind === "space" ? phase === "orbit" : undefined}
    >
      <svg
        className="reading-course-drawing"
        viewBox={`0 0 ${geometry.width} ${geometry.height}`}
        aria-hidden="true"
        focusable="false"
      >
        {drawing}
      </svg>
      <p className="reading-course-readout">
        <span className="reading-course-percent">{percentText}</span>
        {remaining === undefined ? null : (
          <span className="reading-course-left">{remaining}</span>
        )}
      </p>
    </div>
  );
}
