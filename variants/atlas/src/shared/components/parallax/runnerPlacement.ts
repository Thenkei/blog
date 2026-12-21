/**
 * How the Trail runner stands on his course, shared by the home plate's
 * camera and the reading device of the Trail articles. A module of its own,
 * without the camera: an article loads this and the course, not the hook
 * that frames the home plate.
 */

export type TrailSample = {
  x: number;
  y: number;
  /** Direction of travel at this point (does not need to be normalised). */
  dx: number;
  dy: number;
};

export type RunnerPlacement = {
  x: number;
  y: number;
  /** Degrees, already signed for the direction the runner faces. */
  rotate: number;
  /** 1 when running towards the right, -1 on a switchback going left. */
  facing: 1 | -1;
};

/** The runner leans with the slope, but only part of the way. */
const SLOPE_LEAN = 0.35;
const MAX_LEAN_DEGREES = 14;

export function computeRunnerPlacement(sample: TrailSample): RunnerPlacement {
  const facing = sample.dx < 0 ? -1 : 1;
  const slopeDegrees =
    (Math.atan2(sample.dy, Math.abs(sample.dx)) * 180) / Math.PI;
  const lean = Math.min(
    Math.max(slopeDegrees * SLOPE_LEAN, -MAX_LEAN_DEGREES),
    MAX_LEAN_DEGREES,
  );

  return {
    x: sample.x,
    y: sample.y,
    rotate: lean * facing,
    facing,
  };
}
