import type { ContextNodeDTO } from '@signozhq/noz-client';
import { snapshot } from 'container/AIAssistant/pageContext/store/__tests__/pageContextTestUtils';
import { renderHook } from 'tests/test-utils';

import { useModelCostAssistantPath } from '../useModelCostAssistantPath';

function openNodes(): ContextNodeDTO[] | undefined {
	return snapshot().activePaths?.[0].nodes;
}

describe('useModelCostAssistantPath', () => {
	it('sends a new model cost without an id, as unsaved', () => {
		renderHook(() =>
			useModelCostAssistantPath({
				ruleId: null,
				isDirty: false,
				canManage: true,
			}),
		);

		expect(openNodes()).toStrictEqual([
			{
				target: { kind: 'model_pricing_rule' },
				state: { editor: { mode: 'create', dirty: true } },
			},
		]);
	});

	it('sends no editor for a user who can only read the model cost', () => {
		renderHook(() =>
			useModelCostAssistantPath({
				ruleId: 'rule-openai',
				isDirty: false,
				canManage: false,
			}),
		);

		expect(openNodes()).toStrictEqual([
			{ target: { kind: 'model_pricing_rule', resourceId: 'rule-openai' } },
		]);
	});
});
