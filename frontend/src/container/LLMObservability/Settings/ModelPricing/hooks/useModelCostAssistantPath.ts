import { EditorModeDTO } from '@signozhq/noz-client';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';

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
				target: { kind: 'model_pricing_rule', resourceId: ruleId ?? undefined },
				state: canManage
					? {
							editor: {
								mode: ruleId ? EditorModeDTO.edit : EditorModeDTO.create,
								dirty: !ruleId || isDirty,
							},
						}
					: undefined,
			},
		],
		focused: true,
	});
}
