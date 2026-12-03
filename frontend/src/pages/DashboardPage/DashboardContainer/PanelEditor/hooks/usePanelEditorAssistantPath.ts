import { EditorModeDTO } from '@signozhq/noz-client';
import type { DashboardtypesPanelSpecDTO } from 'api/generated/services/sigNoz.schemas';
import { usePanelAssistantPath } from 'pages/DashboardPage/DashboardContainer/hooks/usePanelAssistantPath';
import type { PanelViewInput } from 'pages/DashboardPage/DashboardContainer/utils/panelAssistantNode';

interface PanelEditorAssistantPathInput {
	panelId: string;
	isNew: boolean;
	isDirty: boolean;
	/** The draft; its queries are the ones the preview ran. */
	spec: DashboardtypesPanelSpecDTO;
	/** Absent for a text panel, which has no preview query. */
	view?: PanelViewInput;
}

/** Adds the panel being edited; a new panel has no id yet and always counts as unsaved. */
export function usePanelEditorAssistantPath({
	panelId,
	isNew,
	isDirty,
	spec,
	view,
}: PanelEditorAssistantPathInput): void {
	usePanelAssistantPath({
		panelId: isNew ? undefined : panelId,
		spec,
		view,
		editor: {
			mode: isNew ? EditorModeDTO.create : EditorModeDTO.edit,
			dirty: isNew || isDirty,
		},
	});
}
