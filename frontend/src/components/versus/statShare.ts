/**
 * Each side's share of the bar.
 *
 * Inverted metrics are ranks, where 0 means "none" (never classified). The
 * old formula gave A the share `valB / total`, so a driver with no finish (0)
 * against a P3 took the whole bar, and P1 against P2 split 33/67 rather than
 * in P1's favour by the ratio of their ranks. Ranks are compared by their
 * reciprocals instead, with "none" scoring nothing.
 */
export function shareOfA(valA: number, valB: number, invert: boolean): number {
    const score = (v: number) => (invert ? (v > 0 ? 1 / v : 0) : Math.max(v, 0));
    const a = score(valA);
    const b = score(valB);
    return a + b === 0 ? 50 : (a / (a + b)) * 100;
}
