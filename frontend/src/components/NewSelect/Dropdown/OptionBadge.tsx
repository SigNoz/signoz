import { capitalize } from 'lodash-es';

import type { OptionData } from '../types';

interface OptionBadgeProps {
	type: OptionData['type'];
}

/** Marks a row that adds the typed text instead of a listed option. */
function OptionBadge({ type }: OptionBadgeProps): JSX.Element | null {
	if (type !== 'custom' && type !== 'regex') {
		return null;
	}

	return (
		<div className="option-badge" data-testid="option-badge">
			{capitalize(type)}
		</div>
	);
}

export default OptionBadge;
