import { EditorModeDTO, type EditorStateDTO } from '@signozhq/noz-client';

interface ToEditorStateArgs {
	isNew: boolean;
	isDirty: boolean;
}

/** An editor's mode and whether it has unsaved edits; a new record always counts as unsaved. */
export function toEditorState({
	isNew,
	isDirty,
}: ToEditorStateArgs): EditorStateDTO {
	return {
		mode: isNew ? EditorModeDTO.create : EditorModeDTO.edit,
		dirty: isNew || isDirty,
	};
}
