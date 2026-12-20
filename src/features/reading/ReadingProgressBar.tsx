import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../app/providers/ThemeProvider";
import {
  computeArticleReadingProgress,
  computeSectionProgress,
} from "./readingProgressState";
import {
  getSectionEdge,
  getSectionHeadings,
  SECTION_EDGE_STEP_PX,
} from "./sectionLine";
import { useMediaQuery } from "./useMediaQuery";

type ReadingProgressBarProps = {
  articleRef: RefObject<HTMLElement | null>;
  contentKey: string;
};

/**
 * Phones, in portrait or landscape, and short windows. The Trail and Space
 * rails live in the article's two right columns, which these windows do not
 * have: there the rails are not rendered at all, and the line takes over.
 */
export const COMPACT_READING_QUERY = "(max-width: 900px), (max-height: 520px)";

/**
 * Where the article grid keeps its two right columns free (from 1180px) and
 * the window is tall enough for the whole rail: the Trail and Space themes
 * show their rail there, and the 2px line everywhere else.
 */
export const READING_RAIL_QUERY = "(min-width: 1180px) and (min-height: 600px)";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

// The rails carry the scenes' geometry: only a reader who sees one loads it.
const ClimbRail = lazy(() => import("./MountainReadingProgress"));
const FlightRail = lazy(() => import("./RocketReadingProgress"));

// Exact: a section's start must stay on the same scroll position as in the
// contents list, to the subpixel.
function sameSections(current: readonly number[], next: readonly number[]) {
  return (
    current.length === next.length && current.every((value, index) => value === next[index])
  );
}

/**
 * Reading progress. One frame callback reads the article's place and sets
 * the progress; the sections' starts are measured only when the layout
 * changes (load, resize, a new article), never while scrolling.
 */
export function ReadingProgressBar({
  articleRef,
  contentKey,
}: ReadingProgressBarProps) {
  const { appliedTheme } = useTheme();
  const { t } = useTranslation();
  const isCompact = useMediaQuery(COMPACT_READING_QUERY);
  const isRailWindow = useMediaQuery(READING_RAIL_QUERY);
  const reducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  const scene =
    appliedTheme === "mountain" || appliedTheme === "rocket" ? appliedTheme : null;
  const showRail = scene !== null && isRailWindow && !isCompact;

  const [progress, setProgress] = useState(0);
  const [direction, setDirection] = useState<"down" | "up">("down");
  const [sections, setSections] = useState<readonly number[]>([]);
  const lastScrollYRef = useRef(0);

  useEffect(() => {
    let frame: number | null = null;
    let layoutChanged = true;

    const update = () => {
      frame = null;
      const article = articleRef.current;
      if (!article) {
        setProgress(0);
        setSections([]);
        return;
      }

      const scrollY = window.scrollY;
      const rect = article.getBoundingClientRect();
      const articleTop = rect.top + scrollY;
      const articleBottom = rect.bottom + scrollY;
      const viewportHeight = window.innerHeight;

      if (layoutChanged) {
        layoutChanged = false;
        if (showRail) {
          // A section begins just past the scroll position that puts its
          // heading on the edge, as in the contents list.
          const edge = getSectionEdge();
          const next = getSectionHeadings(article).map((heading) =>
            computeSectionProgress({
              articleTop,
              articleBottom,
              viewportHeight,
              sectionLine: edge,
              headingTop:
                heading.getBoundingClientRect().top + scrollY + SECTION_EDGE_STEP_PX,
            }),
          );
          setSections((current) => (sameSections(current, next) ? current : next));
        }
      }

      const scrolled = scrollY - lastScrollYRef.current;
      if (Math.abs(scrolled) > 0.5) {
        setDirection(scrolled > 0 ? "down" : "up");
        lastScrollYRef.current = scrollY;
      }

      setProgress(
        computeArticleReadingProgress({
          articleTop,
          articleBottom,
          scrollY,
          viewportHeight,
        }),
      );
    };

    const schedule = () => {
      if (frame === null) {
        frame = window.requestAnimationFrame(update);
      }
    };
    const scheduleLayout = () => {
      layoutChanged = true;
      schedule();
    };

    lastScrollYRef.current = window.scrollY;
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", scheduleLayout);
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(scheduleLayout);
    if (articleRef.current) {
      observer?.observe(articleRef.current);
    }

    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", scheduleLayout);
      observer?.disconnect();
      if (frame !== null) {
        window.cancelAnimationFrame(frame);
      }
    };
  }, [articleRef, contentKey, showRail]);

  const rounded = Math.round(progress);
  const label = t("ui.readingProgress", { progress: rounded });

  if (showRail) {
    const Rail = scene === "mountain" ? ClimbRail : FlightRail;
    return (
      <div className="reading-rail-track">
        <Suspense fallback={null}>
          <Rail
            progress={progress}
            sections={sections}
            label={label}
            direction={direction}
            reducedMotion={reducedMotion}
          />
        </Suspense>
      </div>
    );
  }

  return (
    <div
      className="reading-line"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={rounded}
      aria-label={label}
      style={{ "--reading-ratio": (progress / 100).toFixed(4) } as CSSProperties}
    >
      <span className="reading-line-fill" />
    </div>
  );
}
