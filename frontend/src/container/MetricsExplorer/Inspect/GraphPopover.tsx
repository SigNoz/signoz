import { useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@signozhq/ui/button';
import { Typography } from '@signozhq/ui/typography';
import { ArrowRight } from '@signozhq/icons';

import { GraphPopoverProps } from './types';
import { formatTimestampToFullDateTime } from './utils';

function GraphPopover({
	options,
	popoverRef,
	openInExpandedView,
}: GraphPopoverProps): JSX.Element | null {
	const { x, y, value, timestamp, timeSeries } = options || {
		x: 0,
		y: 0,
		value: 0,
		timestamp: 0,
		timeSeries: null,
	};

	const closestTimestamp = useMemo(() => {
		if (!timeSeries) {
			return timestamp;
		}
		return timeSeries?.values.reduce((prev, curr) => {
			const prevDiff = Math.abs(prev.timestamp - timestamp);
			const currDiff = Math.abs(curr.timestamp - timestamp);
			return prevDiff < currDiff ? prev : curr;
		}).timestamp;
	}, [timeSeries, timestamp]);

	const closestValue = useMemo(() => {
		if (!timeSeries) {
			return value;
		}
		const index = timeSeries.values.findIndex(
			(value) => value.timestamp === closestTimestamp,
		);
		return index !== undefined && index >= 0
			? timeSeries?.values[index].value
			: null;
	}, [timeSeries, closestTimestamp, value]);

	return createPortal(
		<div
			style={{
				top: y + 10,
				left: x + 10,
			}}
			ref={popoverRef}
			className="inspect-graph-popover"
		>
			<div className="inspect-graph-popover-content">
				<div className="inspect-graph-popover-row">
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="secondary"
						as="span"
						textOverflow="wrap"
					>
						{formatTimestampToFullDateTime(closestTimestamp)}
					</Typography>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="inherit"
						as="span"
						textOverflow="wrap"
					>
						{Number(closestValue).toFixed(2)}
					</Typography>
				</div>
				<div className="inspect-graph-popover-button-row">
					<Button
						variant="solid"
						color="primary"
						size="sm"
						suffix={<ArrowRight size={10} />}
						onClick={openInExpandedView}
					>
						<Typography
							variant="paragraph"
							size="base"
							weight="regular"
							color="inherit"
							as="span"
							textOverflow="wrap"
						>
							View details
						</Typography>
					</Button>
				</div>
			</div>
		</div>,
		document.body,
	);
}

export default GraphPopover;
