import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import { PANEL_TYPES } from 'constants/queryBuilder';
import useOptionsMenu from 'container/OptionsMenu/useOptionsMenu';
import { useActiveSavedView } from 'container/SavedViews/hooks/useActiveSavedView';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { isPreferenceSourcePage } from 'providers/preferences/utils';

import {
	EXPLORER_VIEWS,
	toExplorerDataView,
	toVisibleFields,
} from '../utils/explorerViews';
import { useAssistantContext } from './useAssistantContext';

interface UseExplorerAssistantContextOptions {
	/** Off while another view, such as live logs, replaces the explorer. */
	enabled?: boolean;
}

/** Adds the explorer's view: the query that ran, the columns shown and the applied saved view. */
export function useExplorerAssistantContext(
	source: SavedviewtypesSourceDTO,
	{ enabled = true }: UseExplorerAssistantContextOptions = {},
): void {
	const { stagedQuery, panelType } = useQueryBuilder();
	const { view, hasUnsavedChanges } = useActiveSavedView(source);
	const hasColumns = isPreferenceSourcePage(source);
	const { options } = useOptionsMenu({
		sourcePage: hasColumns ? source : SavedviewtypesSourceDTO.logs,
	});
	const viewPanelType = panelType ?? PANEL_TYPES.LIST;

	useAssistantContext({
		state: () => {
			const explorerView = EXPLORER_VIEWS[source];
			if (!explorerView || !enabled) {
				return null;
			}
			const showsColumns = !!explorerView.columnPanels?.includes(viewPanelType);
			return {
				dataViews: [
					toExplorerDataView({
						view: explorerView,
						panelType: viewPanelType,
						stagedQuery,
						visibleFields: showsColumns
							? toVisibleFields(options.selectColumns)
							: undefined,
						savedView: view
							? {
									id: view.id,
									name: view.spec.displayName,
									dirty: hasUnsavedChanges,
								}
							: undefined,
					}),
				],
			};
		},
	});
}
