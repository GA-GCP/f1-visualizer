/**
 * Original fictional circuit layout — NOT based on any real track.
 * A stylised rounded shape with two chicane S-curves on the long straights.
 */
export const CIRCUIT_PATH =
    'M 150,60 ' +
    'L 400,60 ' +
    'Q 520,60 520,140 ' +
    'L 520,170 ' +
    'Q 520,210 480,220 ' +
    'L 460,210 L 440,230 ' +
    'L 380,240 ' +
    'Q 340,240 340,210 ' +
    'L 340,180 ' +
    'Q 340,150 300,150 ' +
    'L 220,150 ' +
    'Q 180,150 180,180 ' +
    'L 170,210 L 150,200 L 130,220 ' +
    'L 100,240 ' +
    'Q 60,240 60,200 ' +
    'L 60,140 ' +
    'Q 60,60 150,60 Z';

/** The box it is drawn in. */
export const CIRCUIT_BOX = { width: 580, height: 300 } as const;
