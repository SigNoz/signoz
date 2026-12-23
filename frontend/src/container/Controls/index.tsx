import { memo, useMemo } from 'react';
import { ChevronLeft, ChevronRight } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Select, SelectItemKind } from '@signozhq/ui/select';
import { DEFAULT_PER_PAGE_OPTIONS, Pagination } from 'hooks/queryPagination';

import styles from './Controls.module.scss';

function Controls({
	offset = 0,
	perPageOptions = DEFAULT_PER_PAGE_OPTIONS,
	isLoading,
	totalCount,
	countPerPage,
	handleNavigatePrevious,
	handleNavigateNext,
	handleCountItemsPerPageChange,
	isLogPanel = false,
	showSizeChanger = true,
}: ControlsProps): JSX.Element | null {
	const isNextAndPreviousDisabled = useMemo(
		() => isLoading || countPerPage < 0 || totalCount === 0,
		[isLoading, countPerPage, totalCount],
	);
	const isPreviousDisabled = useMemo(
		() => (isLogPanel ? false : offset <= 0 || isNextAndPreviousDisabled),
		[isLogPanel, isNextAndPreviousDisabled, offset],
	);
	const isNextDisabled = useMemo(
		() =>
			isLogPanel ? false : totalCount < countPerPage || isNextAndPreviousDisabled,
		[countPerPage, isLogPanel, isNextAndPreviousDisabled, totalCount],
	);

	const getDisabledReason = (edgeReason: string): string => {
		if (isLoading) {
			return 'Wait for the results to load';
		}
		if (totalCount === 0) {
			return 'There are no results';
		}
		return edgeReason;
	};

	return (
		<div className={styles.container}>
			<Button
				disabledTooltip={getDisabledReason('You are on the first page')}
				color="primary"
				variant="link"
				size="md"
				disabled={isPreviousDisabled}
				prefix={<ChevronLeft size={16} />}
				onClick={handleNavigatePrevious}
			>
				Previous
			</Button>
			<Button
				disabledTooltip={getDisabledReason('You are on the last page')}
				color="primary"
				variant="link"
				size="md"
				disabled={isNextDisabled}
				suffix={<ChevronRight size={16} />}
				onClick={handleNavigateNext}
			>
				Next
			</Button>

			{showSizeChanger && (
				<div className={styles.pageSize} data-testid="controls-page-size">
					<Select
						aria-label="Items per page"
						placeholder="Page size"
						loading={isLoading}
						width="100%"
						value={String(countPerPage)}
						onChange={(value): void => handleCountItemsPerPageChange(Number(value))}
						items={perPageOptions.map((count) => ({
							type: SelectItemKind.Item,
							value: String(count),
							label: `${count} / page`,
						}))}
					/>
				</div>
			)}
		</div>
	);
}

Controls.defaultProps = {
	offset: 0,
	perPageOptions: DEFAULT_PER_PAGE_OPTIONS,
	isLogPanel: false,
	showSizeChanger: true,
};

export interface ControlsProps {
	offset?: Pagination['offset'];
	perPageOptions?: number[];
	totalCount: number;
	countPerPage: Pagination['limit'];
	isLoading: boolean;
	handleNavigatePrevious: () => void;
	handleNavigateNext: () => void;
	handleCountItemsPerPageChange: (value: Pagination['limit']) => void;
	isLogPanel?: boolean;
	showSizeChanger?: boolean;
}

export default memo(Controls);
