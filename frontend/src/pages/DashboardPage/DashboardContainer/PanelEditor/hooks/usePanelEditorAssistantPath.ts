import { EditorModeDTO, KnownDataViewKeyDTO } from '@signozhq/noz-client';
import type { DashboardtypesPanelSpecDTO } from 'api/generated/services/sigNoz.schemas';
import { usePanelAssistantPath } from 'pages/DashboardPage/DashboardContainer/hooks/usePanelAssistantPath';

interface PanelEditorAssistantPathInput {
	panelId: string;
	isNew: boolean;
	isDirty: boolean;
	/** The draft; its queries are the ones the preview ran. */
	spec: DashboardtypesPanelSpecDTO;
	/** A text panel has no preview query. */
	hasPreview: boolean;
}

/** Adds the panel being edited; a new panel has no id yet and always counts as unsaved. */
export function usePanelEditorAssistantPath({
	panelId,
	isNew,
	isDirty,
	spec,
	hasPreview,
}: PanelEditorAssistantPathInput): void {
	usePanelAssistantPath({
		panelId: isNew ? undefined : panelId,
		spec,
		view: hasPreview
			? { key: KnownDataViewKeyDTO.panel_preview, withQuery: true }
			: undefined,
		editor: {
			mode: isNew ? EditorModeDTO.create : EditorModeDTO.edit,
			dirty: isNew || isDirty,
		},
	});
}
