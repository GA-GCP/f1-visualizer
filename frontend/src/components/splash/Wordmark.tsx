import { Box } from '@mui/material';
import { m } from 'framer-motion';
import React, { useState } from 'react';
import { wordmark, wordmarkLetter, type WordmarkTiming } from '../../theme/motion';
import {
    FONT_FAMILY,
    FONT_SIZE,
    FONT_WEIGHT,
    LETTER_SPACING,
    wordmarkLetterColour,
} from '../../theme/tokens';

const LETTERS = 'F1 VISUALIZER'.split('');

interface WordmarkProps {
    timing: WordmarkTiming;
    /** Makes it the page's h1. Without it the letters are decoration only. */
    heading?: boolean;
}

/**
 * The name, revealed letter by letter: the intro's title and the landing page's.
 *
 * The letters are hidden from assistive technology, which would spell them out
 * one at a time; as a heading the container carries the name and the level.
 */
const Wordmark: React.FC<WordmarkProps> = ({ timing, heading }) => {
    // Flipped once the reveal has finished. The finished variant leaves
    // `filter: blur(0px)`, which shows nothing but keeps a filter region alive
    // for each letter, so it is cleared. framer sets and clears `will-change` by
    // itself; written here it would keep thirteen layers for the page's life.
    const [revealed, setRevealed] = useState(false);

    return (
        <Box sx={{ fontSize: { xs: FONT_SIZE.xxl, sm: FONT_SIZE.display }, lineHeight: 1.2 }}>
            <m.div
                {...(heading
                    ? { role: 'heading', 'aria-level': 1, 'aria-label': 'F1 Visualizer' }
                    : null)}
                variants={wordmark(timing)}
                initial="hidden"
                animate="visible"
                onAnimationComplete={() => setRevealed(true)}
                style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap' }}
            >
                {LETTERS.map((letter, i) => (
                    <m.span
                        key={i}
                        aria-hidden
                        variants={wordmarkLetter}
                        style={{
                            display: 'inline-block',
                            fontFamily: FONT_FAMILY,
                            fontWeight: FONT_WEIGHT.strong,
                            fontStyle: 'italic',
                            letterSpacing: LETTER_SPACING.tight,
                            color: wordmarkLetterColour(i, LETTERS.length),
                            minWidth: letter === ' ' ? '0.3em' : undefined,
                            ...(revealed ? { filter: 'none', willChange: 'auto' } : null),
                        }}
                    >
                        {letter}
                    </m.span>
                ))}
            </m.div>
        </Box>
    );
};

export default Wordmark;
