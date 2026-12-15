import { EditorModeDTO, KnownDataViewKeyDTO } from '@signozhq/noz-client';
import type {
	DashboardtypesPanelDTO,
	Querybuildertypesv5QueryRangeRequestDTO,
} from 'api/generated/services/sigNoz.schemas';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import {
	toPanelNode,
	toPreferenceTimeRange,
} from 'pages/DashboardPage/DashboardContainer/utils/panelAssistantNode';

interface UsePanelEditorAssistantPathArgs {
	panelId: string;
	isNew: boolean;
	isDirty: boolean;
	/** Its queries are the ones the preview ran. */
	draft: DashboardtypesPanelDTO;
	/** Absent for a text panel, which has no preview query. */
	hasQueryPreview?: boolean;
	/** The request the preview ran. */
	previewRequest?: Querybuildertypesv5QueryRangeRequestDTO;
}

/** Adds the panel being edited; a new panel has no id yet and always counts as unsaved. */
export function usePanelEditorAssistantPath({
	panelId,
	isNew,
	isDirty,
	draft,
	hasQueryPreview,
	previewRequest,
}: UsePanelEditorAssistantPathArgs): void {
	useAssistantContext({
		path: () => [
			toPanelNode({
				panelId: isNew ? undefined : panelId,
				spec: draft.spec,
				view: hasQueryPreview
					? {
							key: KnownDataViewKeyDTO.panel_preview,
							sendQuery: true,
							time: toPreferenceTimeRange(draft, previewRequest),
						}
					: undefined,
				editor: {
					mode: isNew ? EditorModeDTO.create : EditorModeDTO.edit,
					dirty: isNew || isDirty,
				},
			}),
		],
		focused: true,
	});
}
