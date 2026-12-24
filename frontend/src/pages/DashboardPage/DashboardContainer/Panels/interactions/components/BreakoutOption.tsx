import { useCallback } from 'react';
import type { BreakoutAttributeType } from 'container/QueryTable/Drilldown/types';

import ActionRow from './ActionRow';

interface BreakoutOptionProps {
	option: BreakoutAttributeType;
	onPick: (groupBy: BreakoutAttributeType) => void;
}

/** One attribute the query can be grouped by. */
export default function BreakoutOption({
	option,
	onPick,
}: BreakoutOptionProps): JSX.Element {
	const handleClick = useCallback((): void => onPick(option), [onPick, option]);
	return (
		<ActionRow
			label={option.key}
			onClick={handleClick}
			testId={`drilldown-breakout-option-${option.key}`}
		/>
	);
}
