// The few numeric behaviours of Python and numpy that the chart's drawing
// depends on, written so that the port can be compared with the design
// comp's drawing (`sky.py`) character for character.

/** Python's `%` on floats: the result has the sign of the divisor. */
export function pymod(x, y) {
  const m = x % y;
  return m !== 0 && m < 0 !== y < 0 ? m + y : m;
}

/**
 * `f"{v:.1f}"`: the exact binary value rounded to one decimal. toFixed agrees
 * except on exact ties (x.25, x.75), which Python rounds to the even digit.
 */
export function fixed1(v) {
  if (Number.isInteger(v * 4) && !Number.isInteger(v * 2)) {
    const t = Math.floor(v * 10);
    return ((t % 2 === 0 ? t : t + 1) / 10).toFixed(1);
  }
  return v.toFixed(1);
}

/** The comp's `geo._f`: one decimal, no trailing ".0", never "-0". */
export function num(v) {
  let s = fixed1(v);
  if (s.endsWith(".0")) s = s.slice(0, -2);
  if (s === "-0") s = "0";
  return s;
}

/** `f"{v:.0f}"` and `f"{v:.2f}"` (no tie can occur in the values formatted so). */
export const fixed = (v, digits) => v.toFixed(digits);

/** Python's round() to an integer: ties to even. */
export function roundHalfEven(v) {
  const f = Math.floor(v);
  const d = v - f;
  if (d > 0.5) return f + 1;
  if (d < 0.5) return f;
  return f % 2 === 0 ? f : f + 1;
}

/**
 * `np.arange(start, stop, step)` for floats, as numpy fills it: the length is
 * ceil((stop - start) / step), the second value is start + step, and every
 * value is start + i * (second - start).
 */
export function arange(start, stop, step) {
  const length = Math.max(0, Math.ceil((stop - start) / step));
  const out = new Array(length);
  if (length === 0) return out;
  out[0] = start;
  if (length === 1) return out;
  const second = start + step;
  const delta = second - start;
  out[1] = second;
  for (let i = 2; i < length; i += 1) out[i] = start + i * delta;
  return out;
}

/** `np.linspace(start, stop, num)`: i * step + start, the last value exact. */
export function linspace(start, stop, count) {
  const step = (stop - start) / (count - 1);
  const out = new Array(count);
  for (let i = 0; i < count; i += 1) out[i] = i * step + start;
  out[count - 1] = stop;
  return out;
}

/** `np.searchsorted(a, v)` (side "left"): the first index whose value is >= v. */
export function searchsorted(values, v) {
  let lo = 0;
  let hi = values.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (values[mid] < v) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** `np.argmin`: the first index of the smallest value. */
export function argmin(values) {
  let best = 0;
  for (let i = 1; i < values.length; i += 1) {
    if (values[i] < values[best]) best = i;
  }
  return best;
}

export const radians = (deg) => deg * (Math.PI / 180);
export const degrees = (rad) => rad * (180 / Math.PI);
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
