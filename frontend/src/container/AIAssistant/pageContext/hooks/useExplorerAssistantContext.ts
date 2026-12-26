import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { useActiveSavedView } from 'container/SavedViews/hooks/useActiveSavedView';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { usePreferenceContext } from 'providers/preferences/context/PreferenceContextProvider';
import { isPreferenceSourcePage } from 'providers/preferences/utils';

import { EXPLORER_VIEWS } from '../utils/explorerViews/constants';
import { toExplorerDataView } from '../utils/explorerViews/toExplorerDataView';
import { toExplorerVisibleFields } from '../utils/explorerViews/visibleFields';
import { useAssistantContext } from './useAssistantContext';
import { useExplorerUrlParams } from './useExplorerUrlParams';

interface UseExplorerAssistantContextOptions {
	/** Off while another view, such as live logs, replaces the explorer. */
	enabled?: boolean;
	/** Off while the panel splits the query into charts that each run apart. */
	sendQuery?: boolean;
}

/** Adds the explorer's view: the query that ran, the columns shown and the applied saved view. */
export function useExplorerAssistantContext(
	source: SavedviewtypesSourceDTO,
	{ enabled = true, sendQuery = true }: UseExplorerAssistantContextOptions = {},
): void {
	const { stagedQuery, panelType } = useQueryBuilder();
	const { view, hasUnsavedChanges } = useActiveSavedView(source);
	const preferences = usePreferenceContext();
	const columns = isPreferenceSourcePage(source)
		? (preferences[source].preferences?.columns ?? [])
		: [];
	const explorerView = EXPLORER_VIEWS[source];
	const viewPanelType = explorerView?.panelType ?? panelType ?? PANEL_TYPES.LIST;
	const urlParams = useExplorerUrlParams();

	useAssistantContext({
		state: () => {
			if (!explorerView || !enabled) {
				return null;
			}
			const showsColumns = !!explorerView.columnPanels?.includes(viewPanelType);
			return {
				dataViews: [
					toExplorerDataView({
						view: explorerView,
						panelType: viewPanelType,
						stagedQuery: sendQuery ? stagedQuery : null,
						list: { ...urlParams, columns },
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
