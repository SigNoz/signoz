import { RefObject, useLayoutEffect, useState } from 'react';

import { GRID_ESTIMATED_ROW_HEIGHT } from './constants';

interface GridMetrics {
	columns: number;
	rowGap: number;
	rowHeight: number;
}

function readMetrics(grid: HTMLElement): Omit<GridMetrics, 'rowHeight'> & {
	rowHeight: number | null;
} {
	const { gridTemplateColumns, rowGap } = getComputedStyle(grid);
	const item = grid.firstElementChild as HTMLElement | null;
	return {
		// The used value: one width per column.
		columns: Math.max(1, gridTemplateColumns.split(' ').filter(Boolean).length),
		rowGap: parseFloat(rowGap) || 0,
		rowHeight:
			item && (parseFloat(getComputedStyle(item).height) || item.offsetHeight),
	};
}

export function useGridMetrics(
	gridRef: RefObject<HTMLElement | null>,
	hasItems: boolean,
): GridMetrics {
	const [metrics, setMetrics] = useState<GridMetrics>({
		columns: 1,
		rowGap: 0,
		rowHeight: GRID_ESTIMATED_ROW_HEIGHT,
	});

	useLayoutEffect(() => {
		const grid = gridRef.current;
		if (!grid) {
			return undefined;
		}
		const update = (): void => {
			const next = readMetrics(grid);
			setMetrics((previous) => {
				const rowHeight = next.rowHeight || previous.rowHeight;
				return previous.columns === next.columns &&
					previous.rowGap === next.rowGap &&
					previous.rowHeight === rowHeight
					? previous
					: { ...next, rowHeight };
			});
		};
		update();
		const observer = new ResizeObserver(update);
		observer.observe(grid);
		return (): void => observer.disconnect();
	}, [gridRef, hasItems]);

	return metrics;
}
