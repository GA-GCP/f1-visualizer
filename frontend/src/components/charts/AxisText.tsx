import React from 'react';
import { FONT_SIZE, TEXT_SECONDARY } from '../../theme/tokens';

/**
 * A tick or a title in an SVG chart. The chart must be drawn at its size on the
 * screen: text in a drawing that is scaled to fit is scaled with it, and falls
 * below the smallest size the app sets.
 */
const AxisText: React.FC<React.SVGProps<SVGTextElement>> = (props) => (
    <text fill={TEXT_SECONDARY} fontSize={FONT_SIZE.xs} {...props} />
);

export default AxisText;
