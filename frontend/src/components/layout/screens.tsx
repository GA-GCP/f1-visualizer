import CompareArrowsIcon from '@mui/icons-material/CompareArrows';
import SpeedIcon from '@mui/icons-material/Speed';
import StorageIcon from '@mui/icons-material/Storage';
import type { ReactNode } from 'react';

export interface Screen {
    path: string;
    label: string;
    icon: ReactNode;
    /** Whether it shows the session in `?session=` (see useSelectedSession). */
    hasSession: boolean;
}

/** The screens the app has, in the order the navigation gives them. */
export const SCREENS: readonly Screen[] = [
    { path: '/dashboard', label: 'Live console', icon: <SpeedIcon />, hasSession: true },
    { path: '/historical', label: 'Data vault', icon: <StorageIcon />, hasSession: true },
    { path: '/versus', label: 'Head-to-head', icon: <CompareArrowsIcon />, hasSession: false },
];
