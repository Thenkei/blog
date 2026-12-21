// Number formatting as Python writes it, so the port can be compared with
// the comp's drawing character for character.

/**
 * `f"{v:.1f}"`: the exact binary value rounded to one decimal. JavaScript's
 * toFixed agrees except on exact ties (x.25, x.75), which Python rounds to
 * the even digit and toFixed rounds up.
 */
export function fixed1(v) {
  if (Number.isInteger(v * 4) && !Number.isInteger(v * 2)) {
    const t = Math.floor(v * 10);
    return ((t % 2 === 0 ? t : t + 1) / 10).toFixed(1);
  }
  return v.toFixed(1);
}

/** The comp's `geo._f`: one decimal, without a trailing ".0", never "-0". */
export function num(v) {
  let s = fixed1(v);
  if (s.endsWith(".0")) s = s.slice(0, -2);
  if (s === "-0") s = "0";
  return s;
}

/** Python's round() to an integer: ties to even. */
export function roundHalfEven(v) {
  const f = Math.floor(v);
  const d = v - f;
  if (d > 0.5) return f + 1;
  if (d < 0.5) return f;
  return f % 2 === 0 ? f : f + 1;
}

/** `str(float)` for the few literal floats of the comp (e.g. "98.0"). */
export function pyFloat(v) {
  return Number.isInteger(v) ? `${v}.0` : String(v);
}

export const radians = (deg) => deg * (Math.PI / 180);
export const degrees = (rad) => rad * (180 / Math.PI);
