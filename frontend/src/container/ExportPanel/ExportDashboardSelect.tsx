import { useMemo } from 'react';
import { Combobox } from '@signozhq/ui/combobox';
import { ExportDashboard } from 'hooks/dashboard/useExportDashboards';

import { getSelectOptions } from './utils';

interface ExportDashboardSelectProps {
	dashboards: ExportDashboard[];
	value: string | null;
	/** The picked dashboard, pinned as an option so its label survives a later search. */
	selectedDashboard: ExportDashboard | null;
	loading?: boolean;
	disabled?: boolean;
	onChange: (dashboardId: string) => void;
	onSearch: (search: string) => void;
}

/**
 * Dashboard picker for the "Add to dashboard" dialog. Server-side search (`filterOption`
 * off, typing via `onSearch`); the selected dashboard is pinned as an option so its label
 * survives a narrowing search.
 */
function ExportDashboardSelect({
	dashboards,
	value,
	selectedDashboard,
	loading,
	disabled,
	onChange,
	onSearch,
}: ExportDashboardSelectProps): JSX.Element {
	const options = useMemo(() => {
		const base = getSelectOptions(dashboards);
		if (
			selectedDashboard &&
			!base.some((option) => option.value === selectedDashboard.id)
		) {
			return [...getSelectOptions([selectedDashboard]), ...base];
		}
		return base;
	}, [dashboards, selectedDashboard]);

	return (
		<Combobox
			width="100%"
			placeholder="Select a dashboard"
			searchInputProps={{
				placeholder: 'Search dashboards',
				filter: false,
				loading,
				onChange: onSearch,
			}}
			disabled={disabled}
			disabledTooltip={undefined}
			value={value ?? undefined}
			onChange={(dashboardId: string | undefined): void => {
				if (dashboardId) {
					onChange(dashboardId);
				}
			}}
			testId="export-dashboard-select"
			items={options}
		/>
	);
}

ExportDashboardSelect.defaultProps = {
	loading: false,
	disabled: false,
};

export default ExportDashboardSelect;
