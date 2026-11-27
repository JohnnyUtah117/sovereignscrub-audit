/** A source of uniform random numbers in the half-open interval [0, 1). */
export type RandomSource = () => number;

export const MIN_GAP_MINUTES = 1;
export const MAX_GAP_MINUTES = 1440;

/**
 * Probability that the sampled delay is exactly zero for a given epsilon.
 *
 * p0 = 1 / (1 + e^epsilon)
 *
 * A larger epsilon (weaker privacy, tighter calibration) lowers the chance of
 * an immediate release, so p0 shrinks as epsilon grows: roughly 0.378 at 0.5,
 * 0.269 at 1.0 and 0.119 at 2.0.
 */
export function zeroDelayProbability(epsilon: number): number {
  return 1 / (1 + Math.exp(epsilon));
}

/** Expected delay in minutes: (1 - p0) of the mass is uniform on (0, g], mean g / 2. */
export function expectedDelayMinutes(
  epsilon: number,
  gapMinutes: number,
): number {
  return (1 - zeroDelayProbability(epsilon)) * (gapMinutes / 2);
}

/**
 * Zero-Inflated Uniform one-sided noise sampler.
 *
 * With probability p0 the delay d is 0; otherwise d is uniform on (0, g]
 * minutes. Noise is one-sided: a release is only ever postponed, never moved
 * earlier. Pure given its random source, which is consumed twice at most
 * (one draw for the zero-inflation coin, one for the uniform magnitude).
 */
export function sampleZeroInflatedUniformDelay(
  epsilon: number,
  gapMinutes: number,
  random: RandomSource,
): number {
  if (!(gapMinutes > 0)) return 0;
  if (random() < zeroDelayProbability(epsilon)) return 0;
  // 1 - u maps [0, 1) onto (0, 1], so the delay is in (0, g] and never zero.
  return gapMinutes * (1 - random());
}

/** Uniform [0, 1) from crypto.getRandomValues, using 53 bits of entropy. */
export const cryptoRandom: RandomSource = () => {
  const words = new Uint32Array(2);
  crypto.getRandomValues(words);
  const high = words[0] >>> 5; // 27 bits
  const low = words[1] >>> 6; // 26 bits
  return (high * 67108864 + low) / 9007199254740992;
};

/** Validates the max gap input; returns a message or null when valid. */
export function validateGapMinutes(raw: string): string | null {
  const text = raw.trim();
  if (text === "") return "Enter a max gap in minutes.";
  const value = Number(text);
  if (!Number.isFinite(value)) return "Max gap must be a number.";
  if (!Number.isInteger(value)) return "Use whole minutes, for example 60.";
  if (value < MIN_GAP_MINUTES)
    return `Max gap must be at least ${MIN_GAP_MINUTES} minute.`;
  if (value > MAX_GAP_MINUTES)
    return `Max gap cannot exceed ${MAX_GAP_MINUTES} minutes (24 hours).`;
  return null;
}

/** Local-time timestamp with seconds and time zone, e.g. "26 Nov 2026, 14:03:07 GMT+1". */
export function formatLocalTime(epochMs: number): string {
  return new Date(epochMs).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZoneName: "short",
  });
}

/** Human delay label such as "0 min", "12.40 min". */
export function formatDelayMinutes(minutes: number): string {
  return minutes === 0 ? "0 min" : `${minutes.toFixed(2)} min`;
}
