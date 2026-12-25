import { Infinity as InfinityIcon, Minus } from '@signozhq/icons';
import type { GatewaytypesLimitDTO } from 'api/generated/services/sigNoz.schemas';
import { getYAxisFormattedValue } from 'components/Graph/yAxisConfig';
import { isNil } from 'lodash-es';

import type { LimitWindow } from '../types';
import { countToUnit } from '../utils';

const formatCount = (count: number): string => {
	const { value, unit } = countToUnit(count);
	return `${value.toFixed(2)} ${unit}`;
};

const formatSize = (size: number): string =>
	getYAxisFormattedValue(size.toString(), 'bytes');

interface LimitUsageProps {
	label: string;
	window: LimitWindow;
	usesCount: boolean;
	limit?: GatewaytypesLimitDTO;
}

/** What a signal ingested in the window, against its limit. */
function LimitUsage({
	label,
	window,
	usesCount,
	limit,
}: LimitUsageProps): JSX.Element {
	const field = usesCount ? 'count' : 'size';
	const format = usesCount ? formatCount : formatSize;
	const max = limit?.config?.[window]?.[field];
	const used = limit?.metric?.[window]?.[field] ?? 0;

	return (
		<>
			<div className="limit-type">
				{label} <Minus size={16} />
			</div>
			<div className="limit-value">
				{isNil(max) ? (
					<>
						<InfinityIcon size={16} /> NO LIMIT
					</>
				) : (
					`${format(used)} / ${format(max)}`
				)}
			</div>
		</>
	);
}

export default LimitUsage;
