import { firstDataView } from 'container/AIAssistant/pageContext/store/__tests__/pageContextTestUtils';
import { renderHook } from 'tests/test-utils';

import { useDomainListAssistantContext } from '../useDomainListAssistantContext';

describe('useDomainListAssistantContext', () => {
	it("sends the user's filter under the client span filter the list always runs with", () => {
		renderHook(() =>
			useDomainListAssistantContext({
				filterExpression: "service.name = 'checkout'",
				isShowingIP: false,
			}),
		);

		expect(firstDataView()).toStrictEqual({
			key: 'domain_list',
			shape: 'table',
			signal: 'traces',
			filter: {
				expression: "kind_string = 'Client' AND (service.name = 'checkout')",
			},
			settings: [{ name: 'show_ip', value: false }],
		});
	});
});
