/** The height of the tabs along the bottom of a narrow screen, in pixels. */
export const TAB_BAR_HEIGHT = 56;

/**
 * What the tabs cover at the bottom of the screen: their height below `md`, and
 * nothing above it. Whatever else is held to the bottom sits on top of this.
 * LayoutMain, which draws the tabs, sets the variable.
 */
export const TAB_BAR_INSET = 'var(--f1v-tab-bar, 0px)';
