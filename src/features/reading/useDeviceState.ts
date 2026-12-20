import { useCallback, useRef, useState } from "react";
import {
  readingStage,
  sectionsReached,
  type ReadingStage,
  type ReadingTrack,
} from "./readingProgressState";
import type { ReadingFrame } from "./useReadingProgress";

type DeviceState = {
  track: ReadingTrack | null;
  /** Sections reached; the last of them is the current one. */
  reached: number;
  stage: ReadingStage;
};

/**
 * What a device renders through React: its stops and their states. They
 * change when a section is reached or the article is measured again, not on
 * every frame; `follow` is called from the frame and only sets state then.
 */
export function useDeviceState() {
  const [state, setState] = useState<DeviceState>({ track: null, reached: 0, stage: "start" });
  const lastRef = useRef<DeviceState>(state);

  const follow = useCallback((frame: ReadingFrame) => {
    const next: DeviceState = {
      track: frame.track,
      reached: frame.track ? sectionsReached(frame.track, frame.scrollY) : 0,
      stage: readingStage(frame.progress),
    };
    const last = lastRef.current;
    if (last.track === next.track && last.reached === next.reached && last.stage === next.stage) {
      return;
    }
    lastRef.current = next;
    setState(next);
  }, []);

  return { ...state, follow };
}
