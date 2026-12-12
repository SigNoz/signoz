import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { useActiveSavedView } from 'container/SavedViews/hooks/useActiveSavedView';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { usePreferenceContext } from 'providers/preferences/context/PreferenceContextProvider';
import { isPreferenceSourcePage } from 'providers/preferences/utils';

import {
	EXPLORER_VIEWS,
	toExplorerDataView,
	toExplorerVisibleFields,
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
	const preferences = usePreferenceContext();
	const columns = isPreferenceSourcePage(source)
		? (preferences[source].preferences?.columns ?? [])
		: [];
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
							? toExplorerVisibleFields(explorerView, viewPanelType, columns)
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
