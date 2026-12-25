import {
	ComboboxItemKind,
	type ComboboxOptionItemType,
} from '@signozhq/ui/combobox';
import { ExportDashboard } from 'hooks/dashboard/useExportDashboards';

export const getSelectOptions = (
	data: ExportDashboard[],
): ComboboxOptionItemType[] =>
	data.map(({ id, title }) => ({
		type: ComboboxItemKind.Item,
		label: title,
		value: id,
	}));
