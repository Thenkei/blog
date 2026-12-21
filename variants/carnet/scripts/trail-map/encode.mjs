// Compact SVG path data: relative commands, coordinates on a fixed grid (a
// tenth of a map unit by default), no redundant separators. The rounding is
// done on absolute positions and the deltas are taken between rounded
// points, so long merged paths never drift.

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Writes integer `n` grid steps (of 1/`per` unit) as the shortest number. */
function numberText(n, per) {
  if (n === 0) return "0";
  const sign = n < 0 ? "-" : "";
  const a = Math.abs(n);
  if (per === 1) return sign + a;
  const whole = Math.floor(a / per);
  const frac = a % per;
  if (per !== 10) throw new Error("only units and tenths are supported");
  return sign + (whole ? String(whole) : "") + (frac ? `.${frac}` : "");
}

/** Accumulates numbers and commands, adding a separator only when needed. */
class PathWriter {
  constructor(per) {
    this.per = per;
    this.out = "";
    this.lastCommand = "";
    this.lastNumber = null; // text of the previous number, if the last token was one
  }

  command(letter) {
    if (letter !== this.lastCommand || "MmZz".includes(letter)) {
      this.out += letter;
      this.lastNumber = null;
    }
    this.lastCommand = letter === "m" ? "l" : letter === "M" ? "L" : letter;
  }

  number(n) {
    const text = numberText(n, this.per);
    if (this.lastNumber !== null) {
      const needsSpace = !(
        text.startsWith("-") ||
        (text.startsWith(".") && this.lastNumber.includes("."))
      );
      if (needsSpace) this.out += " ";
    }
    this.out += text;
    this.lastNumber = text;
  }

  closePath() {
    this.out += "z";
    this.lastCommand = "z";
    this.lastNumber = null;
  }
}

export class CompactPath {
  /** `per`: grid steps per map unit (10 = tenths, 1 = whole units). */
  constructor(per = 10) {
    this.per = per;
    this.w = new PathWriter(per);
    this.cur = null; // current point, in grid steps
    this.start = null; // start of the current subpath
  }

  q(p) {
    return [Math.round(p[0] * this.per), Math.round(p[1] * this.per)];
  }

  moveTo(p) {
    const P = this.q(p);
    if (this.cur === null) {
      this.w.command("M");
      this.w.number(P[0]);
      this.w.number(P[1]);
    } else {
      // relative or absolute, whichever is shorter
      const rel = [P[0] - this.cur[0], P[1] - this.cur[1]];
      const relLen = numberText(rel[0], this.per).length + numberText(rel[1], this.per).length;
      const absLen = numberText(P[0], this.per).length + numberText(P[1], this.per).length;
      if (relLen <= absLen) {
        this.w.command("m");
        this.w.number(rel[0]);
        this.w.number(rel[1]);
      } else {
        this.w.command("M");
        this.w.number(P[0]);
        this.w.number(P[1]);
      }
    }
    this.cur = P;
    this.start = P;
  }

  lineTo(p) {
    const P = this.q(p);
    this.w.command("l");
    this.w.number(P[0] - this.cur[0]);
    this.w.number(P[1] - this.cur[1]);
    this.cur = P;
  }

  /** A relative line given directly in map units from the current point. */
  lineBy(d) {
    const D = this.q(d);
    this.w.command("l");
    this.w.number(D[0]);
    this.w.number(D[1]);
    this.cur = [this.cur[0] + D[0], this.cur[1] + D[1]];
  }

  quadTo(c, p) {
    const C = this.q(c);
    const P = this.q(p);
    this.w.command("q");
    this.w.number(C[0] - this.cur[0]);
    this.w.number(C[1] - this.cur[1]);
    this.w.number(P[0] - this.cur[0]);
    this.w.number(P[1] - this.cur[1]);
    this.cur = P;
  }

  close() {
    this.w.closePath();
    this.cur = this.start;
  }

  /** A polyline. */
  poly(pts, close = false) {
    this.moveTo(pts[0]);
    for (const p of pts.slice(1)) this.lineTo(p);
    if (close) this.close();
    return this;
  }

  /**
   * Quadratic smoothing through segment midpoints (C1), the same curve as
   * the comp's `path_smooth`.
   */
  smooth(pts) {
    if (pts.length < 3) return this.poly(pts);
    const closed = dist(pts[0], pts[pts.length - 1]) < 1e-6;
    if (closed) {
      const ring = pts.slice(0, -1);
      const n = ring.length;
      const mid = (i) => [
        (ring[i][0] + ring[(i + 1) % n][0]) / 2,
        (ring[i][1] + ring[(i + 1) % n][1]) / 2,
      ];
      this.moveTo(mid(0));
      for (let i = 1; i <= n; i += 1) this.quadTo(ring[i % n], mid(i % n));
      this.close();
      return this;
    }
    this.moveTo(pts[0]);
    for (let i = 1; i < pts.length - 1; i += 1) {
      const c = pts[i];
      const nx = pts[i + 1];
      const m = i < pts.length - 2 ? [(c[0] + nx[0]) / 2, (c[1] + nx[1]) / 2] : nx;
      this.quadTo(c, m);
    }
    return this;
  }

  toString() {
    return this.w.out;
  }
}
