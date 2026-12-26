import { Spinner } from '@signozhq/ui/spinner';
import { Combobox, ComboboxItemType } from '@signozhq/ui/combobox';
import { navigate } from 'lib/router/navigation';
import { useAppLocation } from 'lib/router/useAppLocation';
import { Typography } from '@signozhq/ui/typography';
import { QueryParams } from 'constants/query';
import useUrlQuery from 'hooks/useUrlQuery';

import {
	getValuesFromQueryParams,
	setQueryParamsFromOptions,
} from '../CeleryUtils';
import { useCeleryFilterOptions } from '../useCeleryFilterOptions';

import './CeleryTaskConfigOptions.styles.scss';

function CeleryTaskConfigOptions(): JSX.Element {
	const { handleSearch, isFetching, options } =
		useCeleryFilterOptions('celery.task_name');
	const location = useAppLocation();

	const urlQuery = useUrlQuery();

	return (
		<div className="celery-task-filters">
			<div className="celery-filters">
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="inherit"
					as="span"
					textOverflow="visible"
				>
					Task Name
				</Typography>
				<div className="config-select-option">
					<Combobox
						multiple
						testId="celery-task-name-select"
						aria-label="Task Name"
						placeholder="Task Name"
						searchInputProps={{
							placeholder: 'Search Task Name',
							onChange: handleSearch,
						}}
						items={options.map((option): ComboboxItemType => ({
							type: 'item',
							value: option.value,
							label: option.value,
						}))}
						loading={isFetching}
						loadingContent={
							<span>
								<Spinner size={14} role="status" aria-label="Loading" /> Loading...
							</span>
						}
						noContent={<span>No Task Name found</span>}
						maxDisplayedPills={4}
						width="100%"
						value={getValuesFromQueryParams(QueryParams.taskName, urlQuery)}
						onChange={(value): void => {
							handleSearch('');
							setQueryParamsFromOptions(
								value,
								urlQuery,
								navigate,
								location,
								QueryParams.taskName,
							);
						}}
					/>
				</div>
			</div>
		</div>
	);
}

export default CeleryTaskConfigOptions;
