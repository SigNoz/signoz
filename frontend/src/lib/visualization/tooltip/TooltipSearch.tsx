import { type ChangeEvent, useCallback } from 'react';
import { Search } from '@signozhq/icons';
import { Input } from '@signozhq/ui/input';

import Styles from './ChartTooltip.module.scss';

interface TooltipSearchProps {
	value: string;
	onChange: (value: string) => void;
	placeholder: string;
}

/** A borderless field in its own strip. */
export default function TooltipSearch({
	value,
	onChange,
	placeholder,
}: TooltipSearchProps): JSX.Element {
	const handleChange = useCallback(
		(event: ChangeEvent<HTMLInputElement>): void => onChange(event.target.value),
		[onChange],
	);

	return (
		<div className={Styles.search}>
			<div className={Styles.searchInner}>
				<Input
					variant="unstyled"
					size="sm"
					prefix={<Search size={14} />}
					placeholder={placeholder}
					aria-label={placeholder}
					value={value}
					onChange={handleChange}
					testId="chart-tooltip-search"
				/>
			</div>
		</div>
	);
}
