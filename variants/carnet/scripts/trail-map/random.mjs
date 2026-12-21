// numpy's default random generator, reproduced: `np.random.default_rng(seed)`
// is a PCG64 (XSL-RR 128/64) seeded through numpy's SeedSequence, and
// `uniform(low, high)` is `low + (high - low) * next_double()`.
//
// The trail map was designed with the Python generator of the comp; using the
// same random stream keeps the terrain, the switchbacks and the hachures of
// the approved drawing instead of a lookalike. Only the generator runs this.

const MASK32 = 0xffffffffn;
const MASK64 = (1n << 64n) - 1n;
const MASK128 = (1n << 128n) - 1n;
const PCG_MULTIPLIER = 0x2360ed051fc65da44385df649fccf645n;

const INIT_A = 0x43b0d7e5;
const MULT_A = 0x931e8875;
const INIT_B = 0x8b51f9dd;
const MULT_B = 0x58f38ded;
const MIX_MULT_L = 0xca01f9dd;
const MIX_MULT_R = 0x4973f715;
const POOL_SIZE = 4;

const mul32 = (a, b) => Math.imul(a, b) >>> 0;

/** SeedSequence(seed).generate_state(n_words, uint32), for a small seed. */
function seedSequenceState(seed, words) {
  // The entropy of a non-negative integer seed below 2^32 is one word.
  const entropy = [seed >>> 0];
  let hashConst = INIT_A;
  const hashmix = (value) => {
    let result = (value ^ hashConst) >>> 0;
    hashConst = mul32(hashConst, MULT_A);
    result = mul32(result, hashConst);
    return (result ^ (result >>> 16)) >>> 0;
  };
  const mix = (x, y) => {
    let result = (mul32(MIX_MULT_L, x) - mul32(MIX_MULT_R, y)) >>> 0;
    return (result ^ (result >>> 16)) >>> 0;
  };

  const pool = [];
  for (let i = 0; i < POOL_SIZE; i += 1) {
    pool.push(hashmix(i < entropy.length ? entropy[i] : 0));
  }
  for (let src = 0; src < POOL_SIZE; src += 1) {
    for (let dst = 0; dst < POOL_SIZE; dst += 1) {
      if (src !== dst) {
        pool[dst] = mix(pool[dst], hashmix(pool[src]));
      }
    }
  }

  let constB = INIT_B;
  const state = [];
  for (let i = 0; i < words; i += 1) {
    let value = (pool[i % POOL_SIZE] ^ constB) >>> 0;
    constB = mul32(constB, MULT_B);
    value = mul32(value, constB);
    state.push((value ^ (value >>> 16)) >>> 0);
  }
  return state;
}

export function defaultRng(seed) {
  // generate_state(4, uint64): eight words, read as little-endian pairs.
  const words = seedSequenceState(seed, 8).map(BigInt);
  const u64 = (i) => words[2 * i] | (words[2 * i + 1] << 32n);
  const initState = (u64(0) << 64n) | u64(1);
  const initSeq = (u64(2) << 64n) | u64(3);

  const increment = ((initSeq << 1n) | 1n) & MASK128;
  let state = 0n;
  const step = () => {
    state = (state * PCG_MULTIPLIER + increment) & MASK128;
  };
  step();
  state = (state + initState) & MASK128;
  step();

  const nextUint64 = () => {
    step();
    const high = state >> 64n;
    const low = state & MASK64;
    const value = (high ^ low) & MASK64;
    const rotation = state >> 122n;
    return ((value >> rotation) | (value << ((64n - rotation) & 63n))) & MASK64;
  };
  const nextDouble = () => Number(nextUint64() >> 11n) * (1 / 9007199254740992);

  return {
    /** One draw, or `count` draws in C order, uniform in [low, high). */
    uniform(low, high, count) {
      if (count === undefined) {
        return low + (high - low) * nextDouble();
      }
      const out = new Float64Array(count);
      for (let i = 0; i < count; i += 1) {
        out[i] = low + (high - low) * nextDouble();
      }
      return out;
    },
  };
}

export const _internals = { seedSequenceState, MASK32 };
