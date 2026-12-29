import ROUTES from 'constants/routes';
import { snapshot } from 'container/AIAssistant/pageContext/store/__tests__/pageContextTestUtils';
import { useAssistantPageStore } from 'container/AIAssistant/pageContext/store/useAssistantPageStore';
import { render } from 'tests/test-utils';

import { useAlertDetailsAssistantContext } from '../useAlertDetailsAssistantContext';

const RULE_ID = 'rule-1';

function AlertDetailsContext({ isError }: { isError: boolean }): null {
	useAlertDetailsAssistantContext({
		ruleId: RULE_ID,
		ruleName: 'Saved name',
		isError,
	});
	return null;
}

function renderAt(route: string, isError = false): void {
	render(<AlertDetailsContext isError={isError} />, undefined, {
		initialRoute: `${route}?ruleId=${RULE_ID}`,
	});
}

describe('useAlertDetailsAssistantContext', () => {
	it.each([
		[ROUTES.ALERT_OVERVIEW, 'overview'],
		[ROUTES.ALERT_HISTORY, 'history'],
	])('sends the rule as root on %s, with %s as the tab', (route, tab) => {
		renderAt(route);

		expect(snapshot().root).toStrictEqual({
			kind: 'alert',
			resourceId: RULE_ID,
			resourceName: 'Saved name',
		});
		expect(useAssistantPageStore.getState().activeViewPath).toStrictEqual([tab]);
	});

	it('sends no root when the rule fails to load', () => {
		renderAt(ROUTES.ALERT_HISTORY, true);

		expect(snapshot().root).toBeUndefined();
	});
});
