import { Search } from '@signozhq/icons';
import { Input } from '@signozhq/ui/input';

import Styles from './ChartTooltip.module.scss';

interface TooltipSearchProps {
	value: string;
	onChange: (value: string) => void;
	placeholder: string;
}

/** A borderless field in its own strip, as the docked prototype draws it. */
export default function TooltipSearch({
	value,
	onChange,
	placeholder,
}: TooltipSearchProps): JSX.Element {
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
					onChange={(event): void => onChange(event.target.value)}
					testId="chart-tooltip-search"
				/>
			</div>
		</div>
	);
}
