import { Box, Typography } from '@mui/material';
import React from 'react';
import { BRAND_RED_LIGHT } from '../../theme/tokens';

interface PageHeaderProps {
    /** Document title prefix; ` · F1 Visualizer` is appended. */
    documentTitle: string;
    title: string;
    subtitle?: string;
    /** A decorative icon, rendered aria-hidden. */
    icon?: React.ReactNode;
    /** Controls or status shown at the header's end; wraps under the title on narrow screens. */
    actions?: React.ReactNode;
}

/**
 * The one header every page uses.
 *
 * Each page used to build its own: an emoji and a left-aligned h4 on the
 * console, the same with a subtitle in a nested Container on the Data Vault,
 * and a centred h3 with a top margin on Head-to-Head. The title moved and
 * changed size on every tab switch, which is what the eye tracks across a route
 * transition, so even a clean cross-fade read as a jump.
 */
const PageHeader: React.FC<PageHeaderProps> = ({
    documentTitle,
    title,
    subtitle,
    icon,
    actions,
}) => (
    <Box
        component="header"
        sx={{
            mb: { xs: 3, md: 4 },
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: { xs: 'flex-start', sm: 'center' },
            flexWrap: 'wrap',
            gap: 2,
        }}
    >
        {/* React 19 hoists this into <head>, so each route has its own tab and
            history title. */}
        <title>{`${documentTitle} · F1 Visualizer`}</title>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
            {icon && (
                <Box
                    aria-hidden="true"
                    sx={{
                        display: 'grid',
                        placeItems: 'center',
                        width: 44,
                        height: 44,
                        flexShrink: 0,
                        borderRadius: 1.5,
                        color: BRAND_RED_LIGHT,
                        bgcolor: 'rgba(225,6,0,0.12)',
                        border: '1px solid rgba(225,6,0,0.35)',
                        '& svg': { fontSize: 26 },
                    }}
                >
                    {icon}
                </Box>
            )}
            <Box sx={{ minWidth: 0 }}>
                <Typography
                    variant="h4"
                    component="h1"
                    sx={{
                        fontWeight: 800,
                        letterSpacing: 1,
                        lineHeight: 1.15,
                        color: 'common.white',
                        fontSize: { xs: '1.5rem', sm: '2rem' },
                    }}
                >
                    {title}
                </Typography>
                {subtitle && (
                    // A subtitle, not a section heading: subtitle1 would render
                    // an h6 and break the heading order.
                    <Typography variant="body2" component="p" color="text.secondary">
                        {subtitle}
                    </Typography>
                )}
            </Box>
        </Box>
        {actions && (
            <Box sx={{ width: { xs: '100%', sm: 'auto' }, display: 'flex', gap: 1 }}>{actions}</Box>
        )}
    </Box>
);

export default PageHeader;
