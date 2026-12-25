import { Skeleton } from '@mui/material';
import React from 'react';
import Placeholder from '../ui/Placeholder';

/** Stands in for a DriverSelector until there are drivers to choose from. */
const DriverFieldPlaceholder: React.FC = () => (
    <Placeholder label="Loading drivers">
        <Skeleton variant="rounded" height={56} />
    </Placeholder>
);

export default DriverFieldPlaceholder;
