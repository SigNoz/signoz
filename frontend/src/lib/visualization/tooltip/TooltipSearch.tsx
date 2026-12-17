import { Search } from '@signozhq/icons';
import { Input } from '@signozhq/ui/input';

import Styles from './ChartTooltip.module.scss';

interface TooltipSearchProps {
	value: string;
	onChange: (value: string) => void;
}

export default function TooltipSearch({
	value,
	onChange,
}: TooltipSearchProps): JSX.Element {
	return (
		<div className={Styles.search}>
			<Input
				size="sm"
				prefix={<Search size={12} />}
				placeholder="Filter rows"
				aria-label="Filter rows"
				value={value}
				onChange={(event): void => onChange(event.target.value)}
				testId="chart-tooltip-search"
			/>
		</div>
	);
}
