/** 92.4 → "1:32.4" (axis); with `precise`, "1:32.400" (tooltip, table). */
export function formatLapTime(seconds: number, precise = false): string {
    const digits = precise ? 3 : 1;
    // Round once, on the whole value, so 59.96 s becomes "1:00.0" and never "0:60.0".
    const factor = 10 ** digits;
    const total = Math.round(seconds * factor) / factor;
    const minutes = Math.floor(total / 60);
    const rest = (total - minutes * 60).toFixed(digits).padStart(digits + 3, '0');
    return `${minutes}:${rest}`;
}
