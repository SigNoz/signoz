import { forwardRef, useMemo, useState } from 'react';

import RowContext, { type RowContextState } from './RowContext';
import type { RowProps } from './types';
import useLastDefined from './useLastDefined';
import useScreens from './useScreens';
import {
	ALL_SCREENS,
	getRowClassName,
	getRowStyle,
	isResponsiveGutter,
	isResponsiveValue,
	resolveGutters,
	resolveResponsive,
} from './utils';

/** A row of the 24-column grid. Its gutter is shared with the `Col`s inside. */
const Row = forwardRef<HTMLDivElement, RowProps>(function Row(
	{ className, style, gutter = 0, align, justify, wrap, children, ...rest },
	ref,
) {
	// Only a gutter responsive on mount follows the viewport; one
	// made responsive later resolves as if every breakpoint matched.
	const [tracksGutter] = useState(() => isResponsiveGutter(gutter));
	const screens = useScreens(
		tracksGutter || isResponsiveValue(align) || isResponsiveValue(justify),
	);
	const [gutterH, gutterV] = resolveGutters(
		gutter,
		tracksGutter ? screens : ALL_SCREENS,
	);
	const mergedAlign = useLastDefined(resolveResponsive(align, screens));
	const mergedJustify = useLastDefined(resolveResponsive(justify, screens));

	// The type leaves out that Col can get unresolved (`undefined`) gutter entries.
	const rowContext = useMemo(
		(): RowContextState => ({
			gutter: [gutterH, gutterV] as RowContextState['gutter'],
			wrap,
		}),
		[gutterH, gutterV, wrap],
	);

	return (
		<RowContext.Provider value={rowContext}>
			<div
				{...rest}
				className={getRowClassName({
					className,
					wrap,
					align: mergedAlign,
					justify: mergedJustify,
				})}
				style={getRowStyle([gutterH, gutterV], style)}
				ref={ref}
			>
				{children}
			</div>
		</RowContext.Provider>
	);
});

export default Row;
