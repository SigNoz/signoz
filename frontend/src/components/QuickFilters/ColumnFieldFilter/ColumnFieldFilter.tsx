import { useMemo } from 'react';
import useActiveQueryIndex from 'components/QuickFilters/hooks/useActiveQueryIndex';
import { useSignalFieldApis } from 'components/QuickFilters/hooks/useSignalFieldApis';
import {
	QuickFilterCheckboxUseFieldApis,
	QuickFiltersSource,
} from 'components/QuickFilters/types';
import { getFilterConfig } from 'components/QuickFilters/utils';
import ColumnHeaderFilter from 'components/TanStackTableView/ColumnHeaderFilter';
import { TelemetryFieldKey } from 'types/api/v5/queryRange';

import CheckboxFilterV2 from '../FilterRenderers/Checkbox/v2/CheckboxFilterV2';
import useIsFieldFiltered from '../FilterRenderers/Checkbox/useIsFieldFiltered';

type ColumnFieldFilterProps = {
	field: TelemetryFieldKey;
	/** The column's header text. */
	label: string;
	quickFilterSource: QuickFiltersSource;
	/** Defaults to the signal-wide values over the global time range. */
	useFieldApis?: QuickFilterCheckboxUseFieldApis;
};

/**
 * A column's header filter: the sidebar's checkbox filter for the column's
 * field, in a popover. Both read and write the same query.
 */
function ColumnFieldFilter({
	field,
	label,
	quickFilterSource,
	useFieldApis,
}: ColumnFieldFilterProps): JSX.Element {
	const signalFieldApis = useSignalFieldApis();
	const [filter] = useMemo(() => getFilterConfig([field]), [field]);
	const activeQueryIndex = useActiveQueryIndex(quickFilterSource);
	const isActive = useIsFieldFiltered({
		fieldKey: field.name,
		activeQueryIndex,
	});

	return (
		<ColumnHeaderFilter
			label={label}
			isActive={isActive}
			testId={`column-filter-${field.name}`}
		>
			<CheckboxFilterV2
				filter={filter}
				quickFilterSource={quickFilterSource}
				useFieldApis={useFieldApis ?? signalFieldApis}
				collapsible={false}
			/>
		</ColumnHeaderFilter>
	);
}

export default ColumnFieldFilter;
