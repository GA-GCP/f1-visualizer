import { Box } from '@mui/material';
import { m, useMotionValue, animate, useMotionValueEvent, useReducedMotion } from 'framer-motion';
import React, { useRef, useState, useEffect } from 'react';
import { type CircuitTiming, DUR, EASE, LOOP } from '../../theme/motion';
import { BRAND_RED, BRAND_TINT_STRONG, TEXT_PRIMARY, WASH } from '../../theme/tokens';
import { CIRCUIT_BOX, CIRCUIT_PATH } from './circuitPath';

interface SplashCircuitProps {
    timing: CircuitTiming;
    /**
     * The tallest the drawing may be, as a CSS length (`100dvh - 400px`, say).
     * Its height follows its width, so the cap narrows it. Without one it is
     * 60% of its container's width, up to 500px wide, whatever the height.
     */
    maxHeight?: string;
}

/** The drawing's width over its height. */
const ASPECT = CIRCUIT_BOX.width / CIRCUIT_BOX.height;

const SplashCircuit: React.FC<SplashCircuitProps> = ({ timing, maxHeight }) => {
    const measureRef = useRef<SVGPathElement>(null);
    const pathRef = useRef<SVGPathElement>(null);
    const [pathLength, setPathLength] = useState(0);
    const dotX = useMotionValue(0);
    const dotY = useMotionValue(0);
    const dotProgress = useMotionValue(0);
    const prefersReducedMotion = useReducedMotion();

    // Measure SVG path length on mount via the hidden measurement element.
    // The animated <m.path> is only rendered once pathLength > 0 so
    // Framer Motion receives the correct strokeDasharray/offset from the
    // start — avoiding the 1px-dash fallback that caused scattered dots.
    useEffect(() => {
        if (measureRef.current) {
            setPathLength(measureRef.current.getTotalLength());
        }
    }, []);

    // The dot sets off as the drawing ends: its last tenth eases to a stop.
    const dotDelay = timing.delay + timing.draw * 0.9;
    useEffect(() => {
        if (pathLength === 0) return;
        // A dot that orbits forever is precisely the kind of motion the
        // preference exists to stop, and this one runs for the life of the
        // landing page. It stays visible, parked at the start of the lap.
        if (prefersReducedMotion) return;

        let controls: ReturnType<typeof animate> | null = null;

        const timer = setTimeout(() => {
            controls = animate(dotProgress, 1, {
                duration: LOOP.lap,
                repeat: Infinity,
                ease: 'linear',
            });
        }, dotDelay * 1000);

        return () => {
            clearTimeout(timer);
            controls?.stop();
        };
    }, [dotDelay, pathLength, dotProgress, prefersReducedMotion]);

    // Without this the dot sits at (0,0) until the first progress change, which
    // under reduced motion — where there is no progress change — is forever.
    useEffect(() => {
        if (!pathRef.current || pathLength === 0) return;
        const start = pathRef.current.getPointAtLength(dotProgress.get() * pathLength);
        dotX.set(start.x);
        dotY.set(start.y);
    }, [pathLength, dotProgress, dotX, dotY]);

    // Track dot position along the path
    useMotionValueEvent(dotProgress, 'change', (v) => {
        if (pathRef.current && pathLength > 0) {
            const point = pathRef.current.getPointAtLength(v * pathLength);
            dotX.set(point.x);
            dotY.set(point.y);
        }
    });

    return (
        <Box
            sx={{
                position: 'relative',
                width: '60%',
                maxWidth: maxHeight ? `min(500px, calc((${maxHeight}) * ${ASPECT}))` : 500,
                mx: 'auto',
            }}
        >
            <svg
                viewBox={`0 0 ${CIRCUIT_BOX.width} ${CIRCUIT_BOX.height}`}
                width="100%"
                style={{ display: 'block', overflow: 'visible' }}
            >
                <defs>
                    {/* Replaces the drop-shadow filters that used to sit on the
                        orbiting dot. A gradient is rasterised once; a filter on
                        a moving element is re-rendered every frame. */}
                    <radialGradient id="f1v-dot-glow">
                        <stop offset="0%" stopColor={BRAND_RED} stopOpacity="0.55" />
                        <stop offset="45%" stopColor={BRAND_RED} stopOpacity="0.25" />
                        <stop offset="100%" stopColor={BRAND_RED} stopOpacity="0" />
                    </radialGradient>
                </defs>
                {/* Hidden path solely for getTotalLength() measurement.
                    Rendered unconditionally so the useEffect can measure on
                    mount, but invisible (no stroke, no fill). */}
                <path ref={measureRef} d={CIRCUIT_PATH} fill="none" stroke="none" />

                {/* Faint track "shadow" outline always visible once measured */}
                {pathLength > 0 && (
                    <path
                        d={CIRCUIT_PATH}
                        fill="none"
                        stroke={WASH}
                        strokeWidth={8}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                )}

                {/* Animated circuit draw — only rendered once pathLength is
                    known so strokeDasharray receives the real value, not the
                    fallback of 1 which caused a 1px-dash/1px-gap pattern
                    (scattered dots along the entire path). */}
                {pathLength > 0 && (
                    <m.path
                        ref={pathRef}
                        d={CIRCUIT_PATH}
                        fill="none"
                        stroke={BRAND_RED}
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeDasharray={pathLength}
                        initial={{ strokeDashoffset: pathLength }}
                        animate={{ strokeDashoffset: 0 }}
                        transition={{
                            duration: timing.draw,
                            delay: timing.delay,
                            ease: EASE.inOut,
                        }}
                        style={{ filter: `drop-shadow(0 0 4px ${BRAND_TINT_STRONG})` }}
                    />
                )}

                {/* Orbiting racing dot */}
                {pathLength > 0 && (
                    <m.g
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: DUR.base, delay: dotDelay }}
                    >
                        {/* The glow was two chained drop-shadow filters on the
                            moving dot, so the browser recomputed a filter
                            region on every frame of a perpetual animation. A
                            pre-blurred radial gradient is a single paint and
                            costs nothing extra as the dot moves. */}
                        <m.circle cx={dotX} cy={dotY} r={13} fill="url(#f1v-dot-glow)" />
                        <m.circle cx={dotX} cy={dotY} r={5} fill={TEXT_PRIMARY} />
                    </m.g>
                )}
            </svg>
        </Box>
    );
};

export default SplashCircuit;
