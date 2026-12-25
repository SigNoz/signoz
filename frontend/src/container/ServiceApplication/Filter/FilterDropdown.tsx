import { Button } from '@signozhq/ui/button';
import { Input } from '@signozhq/ui/input';
import Space from 'periscope/components/Space/Space';
import type { ColumnFilterDropdownProps } from 'components/ResizeTable';

import { SEARCH_PLACEHOLDER } from '../Columns/ColumnContants';
import { Search, X } from '@signozhq/icons';

export const filterDropdown = ({
	setSelectedKeys,
	selectedKeys,
	confirm,
}: ColumnFilterDropdownProps): JSX.Element => {
	const handleSearch = (): void => {
		confirm();
	};

	const selectedKeysHandler = (e: React.ChangeEvent<HTMLInputElement>): void => {
		setSelectedKeys(e.target.value ? [e.target.value] : []);
	};

	return (
		<Space align="start" direction="vertical">
			<Input
				placeholder={SEARCH_PLACEHOLDER}
				value={String(selectedKeys[0] ?? '')}
				onChange={selectedKeysHandler}
				onKeyDown={(e): void => {
					if (e.key === 'Enter') {
						handleSearch();
					}
				}}
				suffix={
					selectedKeys[0] ? (
						<Button
							variant="ghost"
							color="secondary"
							size="sm"
							icon
							aria-label="Clear"
							onClick={(): void => setSelectedKeys([])}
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
				onClick={handleSearch}
				prefix={<Search size="md" />}
			>
				Search
			</Button>
		</Space>
	);
};
