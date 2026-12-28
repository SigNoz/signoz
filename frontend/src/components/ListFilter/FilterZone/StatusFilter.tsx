import { useCallback } from 'react';

import { reflectedValues, withValues } from '../dsl/filterQuery';
import MultiSelectFilter, {
	type MultiSelectFilterOption,
} from './MultiSelectFilter';

interface Props {
	draft: string;
	disabled: boolean;
	onApplyDraft: (next: string) => void;
	setDraft: (newDraft: string) => void;
	statusKey: string;
	options: MultiSelectFilterOption[];
	testId: string;
}

// Picks splice into the draft and run when the dropdown closes; a tag's × or
// Clear runs at once. A status term the box holds with another operator shows
// as nothing picked.
function StatusFilter({
	draft,
	disabled,
	onApplyDraft,
	setDraft,
	statusKey,
	options,
	testId,
}: Props): JSX.Element {
	const handleChange = useCallback(
		(statuses: string[]): void =>
			setDraft(withValues(draft, statusKey, statuses)),
		[draft, statusKey, setDraft],
	);

	const handleCommit = useCallback(
		(statuses: string[]): void =>
			onApplyDraft(withValues(draft, statusKey, statuses)),
		[draft, statusKey, onApplyDraft],
	);

	const handleDropdownVisibleChange = useCallback(
		(isOpen: boolean): void => {
			if (!isOpen) {
				onApplyDraft(draft);
			}
		},
		[draft, onApplyDraft],
	);

	return (
		<MultiSelectFilter
			value={reflectedValues(draft, statusKey)}
			options={options}
			placeholder="Status"
			testId={testId}
			disabled={disabled}
			onChange={handleChange}
			onCommit={handleCommit}
			onDropdownVisibleChange={handleDropdownVisibleChange}
		/>
	);
}

export default StatusFilter;
