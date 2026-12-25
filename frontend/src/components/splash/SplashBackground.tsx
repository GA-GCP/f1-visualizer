import { Box } from '@mui/material';
import { m, useReducedMotion } from 'framer-motion';
import React from 'react';
import { DUR, LOOP } from '../../theme/motion';
import { APP_BG, BACKDROP_GLOW, SWEEP_GRADIENT } from '../../theme/tokens';

const GRID_SVG = encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40">' +
        '<line x1="0" y1="0" x2="40" y2="0" stroke="white" stroke-width="0.5"/>' +
        '<line x1="0" y1="0" x2="0" y2="40" stroke="white" stroke-width="0.5"/>' +
        '</svg>',
);

const SplashBackground: React.FC = () => {
    const reduceMotion = useReducedMotion();

    return (
        <Box sx={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
            {/* Base */}
            <m.div
                style={{
                    position: 'absolute',
                    inset: 0,
                    background: APP_BG,
                }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: DUR.base }}
            />

            {/* Diagonal gradient sweep.

                Driven by `x`/`y` on an oversized child rather than by
                `backgroundPosition`, which is not compositor-accelerated: framer
                had to write the inline style from JS every frame, re-rasterising
                a viewport-sized gradient at 60 fps for as long as the page was
                open — on the Landing page, indefinitely. */}
            <Box sx={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
                <m.div
                    style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '200%',
                        height: '200%',
                        background: SWEEP_GRADIENT,
                        willChange: reduceMotion ? undefined : 'transform',
                    }}
                    animate={reduceMotion ? undefined : { x: ['0%', '-50%'], y: ['0%', '-50%'] }}
                    transition={{
                        duration: LOOP.sweep,
                        ease: 'easeInOut',
                        repeat: Infinity,
                        repeatType: 'reverse',
                    }}
                />
            </Box>

            {/* Telemetry grid */}
            <Box
                sx={{
                    position: 'absolute',
                    inset: 0,
                    opacity: 0.04,
                    backgroundImage: `url("data:image/svg+xml,${GRID_SVG}")`,
                    backgroundRepeat: 'repeat',
                }}
            />

            {/* Pulsing radial glow — opacity only, so it stays on the compositor,
                but it is still an infinite loop and is dropped under
                prefers-reduced-motion. */}
            <m.div
                style={{
                    position: 'absolute',
                    inset: 0,
                    background: BACKDROP_GLOW,
                    opacity: reduceMotion ? 0.5 : undefined,
                }}
                animate={reduceMotion ? undefined : { opacity: [0.3, 0.7, 0.3] }}
                transition={{ duration: LOOP.glow, repeat: Infinity, ease: 'easeInOut' }}
            />
        </Box>
    );
};

export default SplashBackground;
