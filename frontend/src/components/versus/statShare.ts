/** Driver A's share of a total the two drivers' figures add up to, in per cent. */
export function shareOfA(valA: number, valB: number): number {
    const total = valA + valB;
    return total > 0 ? (valA / total) * 100 : 50;
}
