import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import { toEditorState } from 'container/AIAssistant/pageContext/utils/editorState';

interface UseModelCostAssistantPathArgs {
	/** `null` for a model cost that is not created yet. */
	ruleId: string | null;
	isDirty: boolean;
	/** The drawer is read-only for a user who can't manage pricing. */
	canManage: boolean;
}

/** Adds the model cost a drawer shows as the focused path, with its editor state; no prices or patterns. */
export function useModelCostAssistantPath({
	ruleId,
	isDirty,
	canManage,
}: UseModelCostAssistantPathArgs): void {
	useAssistantContext({
		path: () => [
			{
				target: { kind: 'model_pricing_rule', resourceId: ruleId },
				state: canManage
					? { editor: toEditorState({ isNew: !ruleId, isDirty }) }
					: undefined,
			},
		],
		focused: true,
	});
}
