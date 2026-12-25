import {
    Box,
    ButtonBase,
    FormControlLabel,
    Paper,
    Switch,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Typography,
} from '@mui/material';
import { visuallyHidden } from '@mui/utils';
import * as d3 from 'd3';
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { hasLapDuration, type PlottableLap } from '../api/schemas';
import {
    CHART_GRID,
    COMPOUND_COLOURS,
    COMPOUND_FALLBACK,
    CHART_GUIDE,
    FASTEST_LAP_PURPLE,
    FONT_SIZE,
    FONT_WEIGHT,
    OVERLAY_BG,
    OVERLAY_SHADOW,
    BORDER_STRONG,
    BORDER_SUBTLE,
    PAPER_BG,
    TEXT_DISABLED,
    TEXT_PRIMARY,
    WASH,
    WASH_HOVER,
    type TyreCompound,
} from '../theme/tokens';
import { getDriverColor } from '../utils/chartScales';
import {
    buildLapSeries,
    formatDelta,
    lapTimeDomain,
    nearestLapNumber,
    slowLapThreshold,
} from '../utils/lapChart';
import { formatLapTime } from '../utils/lapTime';
import type { LapDataRecord } from '../types/telemetry';

interface LapTimeChartProps {
    data: LapDataRecord[];
    title?: string;
    driverColorMap?: Record<number, string>;
    driverLabelMap?: Record<number, string>;
}

const MARGIN = { top: 16, right: 20, bottom: 40, left: 64 };
const TOOLTIP_WIDTH = 220;

/** Width and height of an element, rounded, committed only when they change. */
function useElementSize<T extends HTMLElement>() {
    const ref = useRef<T>(null);
    const [size, setSize] = useState({ width: 0, height: 0 });
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const observer = new ResizeObserver((entries) => {
            const { width, height } = entries[0].contentRect;
            if (width <= 0 || height <= 0) return;
            // Rounded, and only committed when it changes: the observer fires
            // per frame while a window is dragged, and sub-pixel jitter should
            // not re-render every series.
            setSize((current) => {
                const next = { width: Math.round(width), height: Math.round(height) };
                return next.width === current.width && next.height === current.height
                    ? current
                    : next;
            });
        });
        observer.observe(el);
        return () => observer.disconnect();
    }, []);
    return [ref, size] as const;
}

function compoundColour(compound: string | undefined): string {
    if (!compound) return COMPOUND_FALLBACK;
    return COMPOUND_COLOURS[compound.toUpperCase() as TyreCompound] ?? COMPOUND_FALLBACK;
}

/**
 * Lap time progression for every driver in a session.
 *
 * Rendered declaratively from d3 scales rather than built imperatively: the old
 * chart tore down and rebuilt its whole SVG on every change, which ruled out
 * an interactive legend and a crosshair without a second full build per
 * pointer move. Its height followed its width from a ResizeObserver callback,
 * so the page grew by several hundred pixels after the first paint; the plot
 * area now reserves its height in CSS before it is measured.
 */
const LapTimeChart: React.FC<LapTimeChartProps> = ({
    data,
    title,
    driverColorMap,
    driverLabelMap,
}) => {
    const headingId = useId();
    const hintId = useId();
    const [plotRef, { width, height }] = useElementSize<HTMLDivElement>();

    const [includeSlow, setIncludeSlow] = useState(false);
    const [hidden, setHidden] = useState<ReadonlySet<number>>(() => new Set());
    const [highlighted, setHighlighted] = useState<number | null>(null);
    const [cursorLap, setCursorLap] = useState<number | null>(null);

    const series = useMemo(() => buildLapSeries(data), [data]);
    const allLaps = useMemo(() => series.flatMap((s) => s.laps), [series]);
    const threshold = useMemo(() => slowLapThreshold(allLaps), [allLaps]);
    const slowLapCount = useMemo(
        () => allLaps.filter((l) => l.lapDuration > threshold).length,
        [allLaps, threshold],
    );
    const isPlotted = useCallback(
        (lap: PlottableLap) => includeSlow || lap.lapDuration <= threshold,
        [includeSlow, threshold],
    );

    const label = useCallback(
        (driverNumber: number) => driverLabelMap?.[driverNumber] ?? `#${driverNumber}`,
        [driverLabelMap],
    );
    const colours = useMemo(
        () =>
            new Map(
                series.map((s, idx) => [
                    s.driverNumber,
                    getDriverColor(s.driverNumber, idx, driverColorMap),
                ]),
            ),
        [series, driverColorMap],
    );

    const visible = useMemo(
        () => series.filter((s) => !hidden.has(s.driverNumber)),
        [series, hidden],
    );
    const lapNumbers = useMemo(
        () => [...new Set(allLaps.map((l) => l.lapNumber))].sort((a, b) => a - b),
        [allLaps],
    );

    // The fastest lap among what is on show, marked the way timing screens do.
    const fastest = useMemo(
        () =>
            d3.least(
                visible.flatMap((s) => (s.fastest ? [s.fastest] : [])),
                (l) => l.lapDuration,
            ),
        [visible],
    );

    const innerWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
    const innerHeight = Math.max(0, height - MARGIN.top - MARGIN.bottom);

    const scales = useMemo(() => {
        const [first = 0, last = 1] = [lapNumbers[0], lapNumbers[lapNumbers.length - 1]];
        const x = d3
            .scaleLinear()
            .domain(first === last ? [first - 0.5, last + 0.5] : [first, last])
            .range([0, innerWidth]);
        // The domain follows the drivers on show, so hiding the field and
        // keeping two drivers zooms in on their gap.
        const shown = visible.flatMap((s) => s.laps.filter(isPlotted).map((l) => l.lapDuration));
        const fallback = allLaps.filter(isPlotted).map((l) => l.lapDuration);
        const y = d3
            .scaleLinear()
            .domain(lapTimeDomain(shown.length > 0 ? shown : fallback))
            .range([innerHeight, 0]);
        return { x, y };
    }, [lapNumbers, visible, allLaps, isPlotted, innerWidth, innerHeight]);

    // Everything except the crosshair, memoised so a pointer move re-renders
    // only the overlay.
    const plot = useMemo(() => {
        if (innerWidth <= 0 || innerHeight <= 0) return null;
        const { x, y } = scales;
        const yTicks = y.ticks(Math.max(3, Math.floor(innerHeight / 48)));
        const xTicks = x.ticks(Math.max(3, Math.floor(innerWidth / 70))).filter(Number.isInteger);
        const line = d3
            .line<PlottableLap>()
            .defined(isPlotted)
            .x((d) => x(d.lapNumber))
            .y((d) => y(d.lapDuration))
            .curve(d3.curveMonotoneX);

        return (
            <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
                {/* Grid and y axis */}
                {yTicks.map((t) => (
                    <g key={t} transform={`translate(0,${y(t)})`}>
                        <line x2={innerWidth} stroke={CHART_GRID} />
                        <text
                            x={-8}
                            dy="0.32em"
                            textAnchor="end"
                            fill={TEXT_DISABLED}
                            fontSize={FONT_SIZE.xs}
                        >
                            {formatLapTime(t)}
                        </text>
                    </g>
                ))}
                {/* x axis */}
                <line
                    y1={innerHeight}
                    y2={innerHeight}
                    x2={innerWidth}
                    stroke={TEXT_DISABLED}
                    strokeOpacity={0.4}
                />
                {xTicks.map((t) => (
                    <g key={t} transform={`translate(${x(t)},${innerHeight})`}>
                        <line y2={5} stroke={TEXT_DISABLED} strokeOpacity={0.6} />
                        <text
                            y={18}
                            textAnchor="middle"
                            fill={TEXT_DISABLED}
                            fontSize={FONT_SIZE.xs}
                        >
                            {t}
                        </text>
                    </g>
                ))}
                <text
                    x={innerWidth / 2}
                    y={innerHeight + 36}
                    textAnchor="middle"
                    fill={TEXT_DISABLED}
                    fontSize={FONT_SIZE.xs}
                >
                    Lap
                </text>
                <text
                    transform="rotate(-90)"
                    x={-innerHeight / 2}
                    y={-MARGIN.left + 12}
                    textAnchor="middle"
                    fill={TEXT_DISABLED}
                    fontSize={FONT_SIZE.xs}
                >
                    Lap time
                </text>

                {/* Series */}
                {visible.map((s) => {
                    const colour = colours.get(s.driverNumber);
                    const dimmed = highlighted !== null && highlighted !== s.driverNumber;
                    return (
                        <g
                            key={s.driverNumber}
                            data-testid="lap-series"
                            data-driver={s.driverNumber}
                            opacity={dimmed ? 0.15 : 1}
                            style={{ transition: 'opacity 150ms' }}
                        >
                            <path
                                d={line(s.laps) ?? undefined}
                                fill="none"
                                stroke={colour}
                                strokeWidth={highlighted === s.driverNumber ? 3 : 2}
                                strokeLinejoin="round"
                                strokeLinecap="round"
                            />
                            {/* Laps off the scale, marked at the top edge so the
                                pit stops still show where they happened. */}
                            {s.laps
                                .filter((l) => !isPlotted(l))
                                .map((l) => (
                                    <path
                                        key={l.lapNumber}
                                        data-testid="slow-lap-marker"
                                        d="M0,-5 L4.5,2.5 L-4.5,2.5 Z"
                                        transform={`translate(${x(l.lapNumber)},6)`}
                                        fill={colour}
                                    />
                                ))}
                        </g>
                    );
                })}

                {fastest && isPlotted(fastest) && (
                    <circle
                        data-testid="fastest-lap"
                        cx={x(fastest.lapNumber)}
                        cy={y(fastest.lapDuration)}
                        r={6}
                        fill="none"
                        stroke={FASTEST_LAP_PURPLE}
                        strokeWidth={2.5}
                    />
                )}
            </g>
        );
    }, [scales, innerWidth, innerHeight, isPlotted, visible, colours, highlighted, fastest]);

    // ── Crosshair ──
    const rowsAtCursor = useMemo(() => {
        if (cursorLap === null) return [];
        const rows = visible.flatMap((s) => {
            const lap = s.laps.find((l) => l.lapNumber === cursorLap);
            return lap ? [{ driverNumber: s.driverNumber, lap }] : [];
        });
        return rows.sort((a, b) => a.lap.lapDuration - b.lap.lapDuration);
    }, [cursorLap, visible]);

    const moveCursorTo = useCallback(
        (clientX: number, target: Element) => {
            const left = target.getBoundingClientRect().left;
            const lap = nearestLapNumber(lapNumbers, scales.x.invert(clientX - left - MARGIN.left));
            setCursorLap(lap ?? null);
        },
        [lapNumbers, scales],
    );

    const onKeyDown = (event: React.KeyboardEvent) => {
        if (lapNumbers.length === 0) return;
        const index = cursorLap === null ? -1 : lapNumbers.indexOf(cursorLap);
        let next: number | null | undefined;
        if (event.key === 'ArrowRight')
            next = lapNumbers[Math.min(index + 1, lapNumbers.length - 1)];
        else if (event.key === 'ArrowLeft') next = lapNumbers[Math.max(index - 1, 0)];
        else if (event.key === 'Home') next = lapNumbers[0];
        else if (event.key === 'End') next = lapNumbers[lapNumbers.length - 1];
        else if (event.key === 'Escape') next = null;
        else return;
        event.preventDefault();
        setCursorLap(next ?? null);
    };

    const toggleDriver = (driverNumber: number) =>
        setHidden((current) => {
            const next = new Set(current);
            if (next.has(driverNumber)) next.delete(driverNumber);
            else next.add(driverNumber);
            return next;
        });

    const cursorX = cursorLap === null ? null : MARGIN.left + scales.x(cursorLap);
    const tooltipOnLeft = cursorX !== null && cursorX + 16 + TOOLTIP_WIDTH > width;
    const announcement =
        cursorLap === null
            ? ''
            : `Lap ${cursorLap}: ${rowsAtCursor
                  .map((r) => `${label(r.driverNumber)} ${formatLapTime(r.lap.lapDuration, true)}`)
                  .join(', ')}`;

    return (
        <Paper sx={{ p: { xs: 2, md: 3 } }}>
            <Box
                sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    flexWrap: 'wrap',
                    columnGap: 2,
                    mb: 1.5,
                }}
            >
                <Typography id={headingId} variant="h6" component="h2">
                    {title ?? 'Lap times'}
                </Typography>
                {fastest && (
                    <Typography variant="body2" color="textSecondary">
                        Fastest lap{' '}
                        <Box
                            component="span"
                            sx={{ color: FASTEST_LAP_PURPLE, fontWeight: FONT_WEIGHT.label }}
                        >
                            {formatLapTime(fastest.lapDuration, true)}
                        </Box>{' '}
                        · {label(fastest.driverNumber)}, lap {fastest.lapNumber}
                    </Typography>
                )}
            </Box>

            {/* Legend: a control, not a key. Click to show or hide a driver,
                hover or focus to bring one forward. */}
            <Box
                sx={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: 1,
                    mb: 1.5,
                }}
            >
                <Box
                    component="ul"
                    aria-label="Drivers"
                    sx={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 0.75,
                        listStyle: 'none',
                        m: 0,
                        p: 0,
                        flex: 1,
                    }}
                >
                    {series.map((s) => {
                        const shown = !hidden.has(s.driverNumber);
                        const colour = colours.get(s.driverNumber);
                        return (
                            <li key={s.driverNumber}>
                                <ButtonBase
                                    aria-pressed={shown}
                                    aria-label={`${label(s.driverNumber)}${shown ? '' : ' (hidden)'}`}
                                    onClick={() => toggleDriver(s.driverNumber)}
                                    onMouseEnter={() => shown && setHighlighted(s.driverNumber)}
                                    onMouseLeave={() => setHighlighted(null)}
                                    onFocus={() => shown && setHighlighted(s.driverNumber)}
                                    onBlur={() => setHighlighted(null)}
                                    sx={{
                                        gap: 0.75,
                                        px: 1,
                                        py: 0.5,
                                        borderRadius: 1,
                                        typography: 'caption',
                                        fontWeight: FONT_WEIGHT.label,
                                        color: shown ? 'common.white' : 'text.secondary',
                                        border: '1px solid',
                                        borderColor: shown ? BORDER_STRONG : 'transparent',
                                        bgcolor: shown ? WASH : 'transparent',
                                        textDecoration: shown ? 'none' : 'line-through',
                                        '&:hover': { bgcolor: WASH_HOVER },
                                    }}
                                >
                                    <Box
                                        component="span"
                                        aria-hidden="true"
                                        sx={{
                                            width: 14,
                                            height: 3,
                                            borderRadius: 1,
                                            bgcolor: shown ? colour : 'transparent',
                                            border: shown ? 'none' : `1px solid ${colour}`,
                                        }}
                                    />
                                    {label(s.driverNumber)}
                                </ButtonBase>
                            </li>
                        );
                    })}
                </Box>
                {slowLapCount > 0 && (
                    <FormControlLabel
                        sx={{ mr: 0 }}
                        control={
                            <Switch
                                size="small"
                                checked={includeSlow}
                                onChange={(_, checked) => setIncludeSlow(checked)}
                            />
                        }
                        label={`Include slow laps (${slowLapCount})`}
                    />
                )}
            </Box>

            <Box
                ref={plotRef}
                // Reserved before the first measurement, so the page does not
                // grow under the reader once the chart is built.
                sx={{
                    position: 'relative',
                    width: '100%',
                    height: { xs: 280, sm: 'clamp(320px, 36vw, 460px)' },
                    outline: 'none',
                    borderRadius: 1,
                    '&:focus-visible': { boxShadow: `0 0 0 2px ${TEXT_PRIMARY}` },
                }}
                tabIndex={0}
                role="group"
                aria-labelledby={headingId}
                aria-describedby={hintId}
                onKeyDown={onKeyDown}
                onBlur={() => setCursorLap(null)}
            >
                <Box id={hintId} component="span" sx={visuallyHidden}>
                    Use the left and right arrow keys to read the lap times lap by lap.
                </Box>
                <svg
                    role="img"
                    aria-labelledby={headingId}
                    width={width}
                    height={height}
                    style={{ display: 'block', overflow: 'visible' }}
                >
                    {plot}
                    {cursorX !== null && (
                        <g data-testid="crosshair" pointerEvents="none">
                            <line
                                x1={cursorX}
                                x2={cursorX}
                                y1={MARGIN.top}
                                y2={MARGIN.top + innerHeight}
                                stroke={CHART_GUIDE}
                                strokeDasharray="3 3"
                            />
                            {rowsAtCursor
                                .filter((r) => isPlotted(r.lap))
                                .map((r) => (
                                    <circle
                                        key={r.driverNumber}
                                        cx={cursorX}
                                        cy={MARGIN.top + scales.y(r.lap.lapDuration)}
                                        r={4}
                                        fill={colours.get(r.driverNumber)}
                                        stroke={PAPER_BG}
                                        strokeWidth={1.5}
                                    />
                                ))}
                        </g>
                    )}
                    {innerWidth > 0 && (
                        <rect
                            x={MARGIN.left}
                            y={MARGIN.top}
                            width={innerWidth}
                            height={innerHeight}
                            fill="transparent"
                            style={{ touchAction: 'pan-y', cursor: 'crosshair' }}
                            onPointerMove={(e) =>
                                moveCursorTo(
                                    e.clientX,
                                    e.currentTarget.ownerSVGElement ?? e.currentTarget,
                                )
                            }
                            onPointerDown={(e) =>
                                moveCursorTo(
                                    e.clientX,
                                    e.currentTarget.ownerSVGElement ?? e.currentTarget,
                                )
                            }
                            onPointerLeave={(e) => e.pointerType === 'mouse' && setCursorLap(null)}
                        />
                    )}
                </svg>

                {cursorX !== null && rowsAtCursor.length > 0 && (
                    <Box
                        data-testid="lap-tooltip"
                        aria-hidden="true"
                        sx={{
                            position: 'absolute',
                            top: MARGIN.top + 4,
                            left: tooltipOnLeft ? cursorX - 12 : cursorX + 12,
                            transform: tooltipOnLeft ? 'translateX(-100%)' : 'none',
                            width: TOOLTIP_WIDTH,
                            pointerEvents: 'none',
                            bgcolor: OVERLAY_BG,
                            border: `1px solid ${BORDER_SUBTLE}`,
                            borderRadius: 1,
                            boxShadow: OVERLAY_SHADOW,
                            p: 1,
                            fontSize: FONT_SIZE.xs,
                            fontVariantNumeric: 'tabular-nums',
                        }}
                    >
                        <Box
                            sx={{
                                color: 'text.secondary',
                                fontWeight: FONT_WEIGHT.label,
                                mb: 0.5,
                            }}
                        >
                            Lap {cursorLap}
                        </Box>
                        {rowsAtCursor.slice(0, 10).map((r, i) => (
                            <Box
                                key={r.driverNumber}
                                sx={{
                                    display: 'grid',
                                    gridTemplateColumns: '10px 1fr auto auto 18px',
                                    alignItems: 'center',
                                    columnGap: 0.75,
                                    lineHeight: 1.7,
                                }}
                            >
                                <Box
                                    sx={{
                                        width: 8,
                                        height: 8,
                                        borderRadius: '50%',
                                        bgcolor: colours.get(r.driverNumber),
                                    }}
                                />
                                <Box sx={{ fontWeight: FONT_WEIGHT.label }}>
                                    {label(r.driverNumber)}
                                    {r.lap.isPitOutLap && (
                                        <Box
                                            component="span"
                                            sx={{
                                                ml: 0.5,
                                                color: 'text.secondary',
                                                fontWeight: FONT_WEIGHT.body,
                                            }}
                                        >
                                            pit out
                                        </Box>
                                    )}
                                </Box>
                                <Box
                                    sx={{
                                        color:
                                            fastest && r.lap === fastest
                                                ? FASTEST_LAP_PURPLE
                                                : 'common.white',
                                    }}
                                >
                                    {formatLapTime(r.lap.lapDuration, true)}
                                </Box>
                                <Box
                                    sx={{
                                        color: 'text.secondary',
                                        minWidth: 44,
                                        textAlign: 'right',
                                    }}
                                >
                                    {i === 0
                                        ? ''
                                        : formatDelta(
                                              r.lap.lapDuration - rowsAtCursor[0].lap.lapDuration,
                                          )}
                                </Box>
                                <Box
                                    title={r.lap.compound}
                                    sx={{
                                        fontWeight: FONT_WEIGHT.label,
                                        textAlign: 'center',
                                        lineHeight: 1.3,
                                        borderBottom: '2px solid',
                                        borderColor: compoundColour(r.lap.compound),
                                    }}
                                >
                                    {r.lap.compound?.[0] ?? ''}
                                </Box>
                            </Box>
                        ))}
                        {rowsAtCursor.length > 10 && (
                            <Box sx={{ color: 'text.secondary', mt: 0.25 }}>
                                +{rowsAtCursor.length - 10} more
                            </Box>
                        )}
                    </Box>
                )}
                <Box aria-live="polite" sx={visuallyHidden}>
                    {announcement}
                </Box>
            </Box>

            {slowLapCount > 0 && !includeSlow && (
                <Typography variant="caption" component="p" color="textSecondary" sx={{ mt: 1 }}>
                    {slowLapCount === 1 ? '1 lap' : `${slowLapCount} laps`} more than 7% off the
                    session median (pit stops, safety car) {slowLapCount === 1 ? 'is' : 'are'} off
                    the scale and marked ▲ at the top.
                </Typography>
            )}

            {/* The same data as a table, so the chart is not the only way to
                read it. Collapsed by default; still reachable by keyboard and
                announced by a screen reader. */}
            {data.length > 0 && (
                <Box component="details" sx={{ mt: 2 }}>
                    <Box
                        component="summary"
                        sx={{ cursor: 'pointer', color: 'text.secondary', fontSize: FONT_SIZE.xs }}
                    >
                        View lap times as a table
                    </Box>
                    <TableContainer sx={{ maxHeight: 320, mt: 1 }}>
                        <Table size="small" stickyHeader aria-labelledby={headingId}>
                            <TableHead>
                                <TableRow>
                                    <TableCell>Driver</TableCell>
                                    <TableCell align="right">Lap</TableCell>
                                    <TableCell align="right">Time</TableCell>
                                    <TableCell>Tyre</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {data.filter(hasLapDuration).map((lap) => (
                                    <TableRow key={`${lap.driverNumber}-${lap.lapNumber}`}>
                                        <TableCell>{label(lap.driverNumber)}</TableCell>
                                        <TableCell align="right">{lap.lapNumber}</TableCell>
                                        <TableCell
                                            align="right"
                                            sx={{ fontVariantNumeric: 'tabular-nums' }}
                                        >
                                            {formatLapTime(lap.lapDuration, true)}
                                        </TableCell>
                                        <TableCell>{lap.compound ?? '—'}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </Box>
            )}
        </Paper>
    );
};

export default LapTimeChart;
