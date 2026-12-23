import { useState } from 'react';
import { Search, X } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Input } from '@signozhq/ui/input';
import Space from 'periscope/components/Space/Space';

import { FilterDropdownExtendsProps } from './types';

interface ExceptionFilterDropdownProps extends Omit<
	FilterDropdownExtendsProps,
	'filterKey' | 'confirm'
> {
	defaultValue?: string;
	onSearch: () => void;
}

function ExceptionFilterDropdown({
	placeholder,
	selectedKeys,
	setSelectedKeys,
	defaultValue,
	onSearch,
}: ExceptionFilterDropdownProps): JSX.Element {
	const [isEdited, setIsEdited] = useState(false);
	const value = String(
		selectedKeys[0] ?? (isEdited ? '' : (defaultValue ?? '')),
	);

	// Need to fix this logic, when the value in empty, it's setting undefined string as value
	const handleChange = (next: string): void => {
		setIsEdited(true);
		setSelectedKeys(next ? [next] : []);
	};

	return (
		<Space align="start" direction="vertical">
			<Input
				placeholder={placeholder}
				value={value}
				onChange={(e): void => handleChange(e.target.value)}
				onKeyDown={(e): void => {
					if (e.key === 'Enter') {
						onSearch();
					}
				}}
				suffix={
					value ? (
						<Button
							variant="ghost"
							color="secondary"
							size="sm"
							icon
							aria-label="Clear"
							onClick={(): void => handleChange('')}
						>
							<X size={14} />
						</Button>
					) : undefined
				}
			/>
			<Button
				variant="solid"
				color="primary"
				size="sm"
				onClick={onSearch}
				prefix={<Search size="md" />}
			>
				Search
			</Button>
		</Space>
	);
}

ExceptionFilterDropdown.defaultProps = {
	defaultValue: undefined,
};

export default ExceptionFilterDropdown;
