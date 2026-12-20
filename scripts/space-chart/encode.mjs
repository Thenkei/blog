// Compact SVG path data for the site's chart: coordinates on a 0.1 grid,
// relative moves and lines after the first point, implicit line commands
// after a move, and no separator where the next number's sign or decimal
// point already separates it.

export const tenths = (v) => Math.round(v * 10);

/** A number of tenths as the shortest decimal ("-.5", "12", "3.4"). */
export function formatTenths(t) {
  const magnitude = Math.abs(t);
  const whole = Math.floor(magnitude / 10);
  const fraction = magnitude % 10;
  const body = fraction === 0 ? String(whole) : whole === 0 ? `.${fraction}` : `${whole}.${fraction}`;
  return t < 0 ? `-${body}` : body;
}

export class PathWriter {
  constructor() {
    this.out = "";
    this.x = null;
    this.y = null;
    this.startX = 0;
    this.startY = 0;
    this.lastNumber = null;
    this.mode = "";
  }

  number(t) {
    const s = formatTenths(t);
    const last = this.lastNumber;
    if (last !== null && s[0] !== "-" && !(s[0] === "." && last.includes("."))) {
      this.out += " ";
    }
    this.out += s;
    this.lastNumber = s;
  }

  command(letter) {
    this.out += letter;
    this.lastNumber = null;
  }

  moveTo(x, y) {
    const tx = tenths(x);
    const ty = tenths(y);
    if (this.x === null) {
      this.command("M");
      this.number(tx);
      this.number(ty);
      // After an absolute move, implicit pairs would be absolute too.
      this.mode = "M";
    } else {
      this.command("m");
      this.number(tx - this.x);
      this.number(ty - this.y);
      this.mode = "m";
    }
    this.x = tx;
    this.y = ty;
    this.startX = tx;
    this.startY = ty;
  }

  lineTo(x, y) {
    const tx = tenths(x);
    const ty = tenths(y);
    if (tx === this.x && ty === this.y) return;
    if (this.mode !== "m" && this.mode !== "l") {
      this.command("l");
      this.mode = "l";
    }
    this.number(tx - this.x);
    this.number(ty - this.y);
    this.x = tx;
    this.y = ty;
  }

  close() {
    this.command("z");
    this.x = this.startX;
    this.y = this.startY;
    this.mode = "z";
  }

  /** A dot: a zero-length line, drawn by the stroke's round caps. */
  dot(x, y) {
    this.moveTo(x, y);
    this.command("h0");
    this.mode = "h";
  }

  toString() {
    return this.out;
  }
}

/** Polylines (arrays of [x, y]) as one path. */
export function encodeRuns(runs, { close = false } = {}) {
  const writer = new PathWriter();
  for (const run of runs) {
    if (run.length < 2) continue;
    writer.moveTo(run[0][0], run[0][1]);
    for (let i = 1; i < run.length; i += 1) writer.lineTo(run[i][0], run[i][1]);
    if (close) writer.close();
  }
  return writer.toString();
}

/** Dots as one path (see PathWriter.dot). */
export function encodeDots(points) {
  const writer = new PathWriter();
  for (const [x, y] of points) writer.dot(x, y);
  return writer.toString();
}

/** One decimal, without a trailing ".0" (for attributes and tables). */
export function decimal(v, digits = 1) {
  const s = v.toFixed(digits).replace(/\.?0+$/, "");
  return s === "-0" ? "0" : s;
}

/** Decodes a path written by PathWriter back into absolute subpaths (for tests of the generator). */
export function decodePath(d) {
  const tokens = d.match(/[MmLlHhZz]|-?(?:\d+\.?\d*|\.\d+)/g) ?? [];
  const runs = [];
  let run = null;
  let x = 0;
  let y = 0;
  let command = "";
  let startX = 0;
  let startY = 0;
  for (let i = 0; i < tokens.length; ) {
    const token = tokens[i];
    if (/[A-Za-z]/.test(token)) {
      command = token;
      i += 1;
      if (command === "z" || command === "Z") {
        x = startX;
        y = startY;
        run?.push([x, y]);
      }
      continue;
    }
    const a = Number(tokens[i]);
    if (command === "h" || command === "H") {
      x = command === "h" ? x + a : a;
      run?.push([x, y]);
      i += 1;
      continue;
    }
    const b = Number(tokens[i + 1]);
    i += 2;
    if (command === "M" || command === "m") {
      x = command === "m" ? x + a : a;
      y = command === "m" ? y + b : b;
      startX = x;
      startY = y;
      run = [[x, y]];
      runs.push(run);
      command = command === "m" ? "l" : "L";
    } else {
      x = command === "l" ? x + a : a;
      y = command === "l" ? y + b : b;
      run?.push([x, y]);
    }
  }
  return runs;
}
