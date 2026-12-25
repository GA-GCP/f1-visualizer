import { hsl, lab } from 'd3';

export interface PairColours {
    a: string;
    b: string;
}

/** CIE76 ΔE below which two colours read as the same series on a dark surface. */
const MIN_DELTA_E = 25;

function deltaE(x: string, y: string): number {
    const p = lab(x);
    const q = lab(y);
    return Math.hypot(p.l - q.l, p.a - q.a, p.b - q.b);
}

/**
 * The two colours a head-to-head comparison draws with.
 *
 * Both drivers used their team colour directly, so teammates (and teams with
 * near-identical liveries) rendered as one colour: the marks, the stat bars and
 * the key were all indistinguishable. B is lightened (or, when already light,
 * darkened) until it separates from A. A lighter shade alone is easy to miss, so
 * B is marked with a ring as well, where A has a dot.
 */
export function pairColours(teamColourA: string, teamColourB: string): PairColours {
    if (deltaE(teamColourA, teamColourB) >= MIN_DELTA_E) {
        return { a: teamColourA, b: teamColourB };
    }
    const base = hsl(teamColourB);
    const lighter = base.copy({ l: Math.min(base.l + 0.25, 0.85) });
    const darker = base.copy({ l: Math.max(base.l - 0.25, 0.3) });
    const candidate =
        deltaE(teamColourA, lighter.formatHex()) >= deltaE(teamColourA, darker.formatHex())
            ? lighter
            : darker;
    return { a: teamColourA, b: candidate.formatHex() };
}
