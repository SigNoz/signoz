import { Search } from '@signozhq/icons';

import Styles from './TooltipSearch.module.scss';

interface TooltipSearchProps {
	value: string;
	placeholder: string;
	onChange: (value: string) => void;
}

/** The docked tooltip's filter over its rows. */
export default function TooltipSearch({
	value,
	placeholder,
	onChange,
}: TooltipSearchProps): JSX.Element {
	return (
		<label className={Styles.search}>
			<Search size={14} className={Styles.icon} aria-hidden="true" />
			<input
				type="text"
				className={Styles.input}
				value={value}
				placeholder={placeholder}
				aria-label={placeholder}
				onChange={(event): void => onChange(event.target.value)}
				data-testid="uplot-tooltip-search"
			/>
		</label>
	);
}
