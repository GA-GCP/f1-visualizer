import { Box, Skeleton, type SkeletonProps } from '@mui/material';
import { visuallyHidden } from '@mui/utils';
import React from 'react';

interface PlaceholderProps {
    /** The one line said for it, such as "Loading lap times". */
    label: string;
    children: React.ReactNode;
}

/**
 * What stands on the screen until its data comes: the same panels in the same
 * places, so nothing moves when it does. Drawn for the eye only; a screen reader
 * is given the label instead.
 */
const Placeholder: React.FC<PlaceholderProps> = ({ label, children }) => (
    <>
        <Box role="status" sx={visuallyHidden}>
            {label}
        </Box>
        <Box aria-hidden="true" sx={{ display: 'contents' }}>
            {children}
        </Box>
    </>
);

/**
 * A line of text that is still to come. Its words are never seen: they give the
 * bar the length, and on a narrow screen the lines, that the real ones will have.
 */
export const PlaceholderText: React.FC<Pick<SkeletonProps, 'sx'> & { children: string }> = ({
    children,
    sx,
}) => (
    <Skeleton variant="text" component="span" sx={sx}>
        <span>{children}</span>
    </Skeleton>
);

export default Placeholder;
