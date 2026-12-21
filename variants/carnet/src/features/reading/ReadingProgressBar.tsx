import { useEffect, useId, useLayoutEffect, useRef, useState, type ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../app/providers/ThemeProvider";
import { readingPercent } from "./readingProgressState";
import { useMediaQuery } from "./useMediaQuery";
import type { ReadingSource } from "./useReadingProgress";

/**
 * Phones in portrait or landscape, and short windows. The Trail and Space
 * devices are not rendered at all there (no geometry, no frame work for a
 * drawing nobody sees); the reader gets the line under the header.
 */
export const COMPACT_READING_QUERY = "(max-width: 900px), (max-height: 520px)";

/**
 * Where the article needs its full width: under 1181px the text column, the
 * margin and the aside no longer fit side by side (168 + 48 + 648 + 32 + 200
 * plus the page's gutters), the aside folds into a "Contents" row
 * (article.css) and the route card's head and device go with it. Every theme
 * then shows its progress as the line under the header.
 */
export const FOLDED_ROUTE_QUERY = "(max-width: 1180px)";

type ReadingPartProps = {
  source: ReadingSource;
};

type Device = "trail" | "space";

type ReadingLayout = {
  /** The aside is folded: the line carries the progress. */
  folded: boolean;
  /** The theme's device is drawn in the route card. */
  device: Device | null;
};

type DeviceComponent = ComponentType<ReadingPartProps>;

/*
 * The devices are drawn from the hero scenes' geometry (readingDeviceGeometry):
 * only a Trail or Space reader on a wide screen downloads it, once, when the
 * route card first asks for its device. Held in a module rather than behind
 * `lazy` + Suspense, which would hold back a device already there.
 */
const DEVICE_MODULES: Record<Device, () => Promise<DeviceComponent>> = {
  trail: () => import("./TrailReadingDevice").then((module) => module.TrailReadingDevice),
  space: () => import("./SpaceReadingDevice").then((module) => module.SpaceReadingDevice),
};
const loadedDevices: Partial<Record<Device, DeviceComponent>> = {};
const pendingDevices: Partial<Record<Device, Promise<DeviceComponent>>> = {};

/** Fetches a device's module, once; a failed fetch is tried again next time. */
export function loadReadingDevice(device: Device): Promise<DeviceComponent> {
  pendingDevices[device] ??= DEVICE_MODULES[device]().then(
    (component) => {
      loadedDevices[device] = component;
      return component;
    },
    (error: unknown) => {
      delete pendingDevices[device];
      throw error;
    },
  );
  return pendingDevices[device];
}

/** Draws the device whose module has arrived (held as a value, not declared here). */
function DeviceDrawing({ drawing: Drawing, source }: ReadingPartProps & { drawing: DeviceComponent }) {
  return <Drawing source={source} />;
}

/** The device's component once its module is there; null until then. */
function useDeviceComponent(device: Device | null): DeviceComponent | null {
  const [, setLoaded] = useState<DeviceComponent | null>(null);

  useEffect(() => {
    if (!device || loadedDevices[device]) return;
    let active = true;
    loadReadingDevice(device).then(
      (component) => {
        if (active) setLoaded(() => component);
      },
      () => {
        // The card keeps its head: the percentage is still there.
      },
    );
    return () => {
      active = false;
    };
  }, [device]);

  return device ? (loadedDevices[device] ?? null) : null;
}

function useReadingLayout(): ReadingLayout {
  const { appliedTheme } = useTheme();
  const folded = useMediaQuery(FOLDED_ROUTE_QUERY);
  const compact = useMediaQuery(COMPACT_READING_QUERY);
  const device =
    folded || compact
      ? null
      : appliedTheme === "mountain"
        ? "trail"
        : appliedTheme === "rocket"
          ? "space"
          : null;
  return { folded, device };
}

/** The progress as React state: the percentage, and whether there is a text to read. */
function useReadingPercent(source: ReadingSource) {
  const [state, setState] = useState({ hasText: false, percent: 0 });
  const lastRef = useRef(state);

  useLayoutEffect(
    () =>
      source.subscribe((frame) => {
        const next = { hasText: frame.track !== null, percent: readingPercent(frame.progress) };
        const last = lastRef.current;
        if (last.hasText === next.hasText && last.percent === next.percent) return;
        lastRef.current = next;
        setState(next);
      }),
    [source],
  );

  return state;
}

function formatPercent(percent: number, locale: string): string {
  return new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }).format(
    percent / 100,
  );
}

/**
 * The 2px spot line hanging under the header, as long as the page column
 * and as far along it as the reader is. Light and dark show it always; Trail
 * and Space wherever their device is not drawn. Where the route card is
 * folded it is the page's progress bar; elsewhere the card's head is, and
 * the line is a picture of it.
 */
export function ReadingLine({ source }: ReadingPartProps) {
  const { t } = useTranslation();
  const { folded, device } = useReadingLayout();
  const { hasText, percent } = useReadingPercent(source);
  const barRef = useRef<HTMLSpanElement | null>(null);

  useLayoutEffect(
    () =>
      source.subscribe((frame) => {
        barRef.current?.style.setProperty("transform", `scaleX(${frame.progress.toFixed(4)})`);
      }),
    [device, source],
  );

  if (device) return null;

  const semantics =
    folded && hasText
      ? {
          role: "progressbar",
          "aria-label": t("article.reading"),
          "aria-valuemin": 0,
          "aria-valuemax": 100,
          "aria-valuenow": percent,
        }
      : { "aria-hidden": true };

  return (
    <div className="reading-line" {...semantics}>
      <span ref={barRef} className="reading-line-bar" style={{ transform: "scaleX(0)" }} />
    </div>
  );
}

/**
 * The top of the route card (the aside, wide screens): "Reading" and the
 * percentage over an ink rule, then the Trail or Space device. Nothing
 * while the text loads or if it could not be loaded, and nothing where the
 * aside is folded.
 */
export function ReadingRoute({ source }: ReadingPartProps) {
  const { t, i18n } = useTranslation();
  const labelId = useId();
  const { folded, device } = useReadingLayout();
  const { hasText, percent } = useReadingPercent(source);
  // Asked for as soon as the layout wants it: it is usually there before the text.
  const drawing = useDeviceComponent(device);

  if (folded || !hasText) return null;

  return (
    <div className="reading-route">
      <div
        className="reading-head"
        role="progressbar"
        aria-labelledby={labelId}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <span className="label reading-head-label" id={labelId}>
          {t("article.reading")}
        </span>
        <span className="readout reading-head-value">{formatPercent(percent, i18n.language)}</span>
      </div>
      {drawing ? <DeviceDrawing drawing={drawing} source={source} /> : null}
    </div>
  );
}
