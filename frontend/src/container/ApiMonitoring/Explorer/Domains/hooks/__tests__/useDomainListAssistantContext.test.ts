import { firstDataView } from 'container/AIAssistant/pageContext/store/__tests__/pageContextTestUtils';
import { renderHook } from 'tests/test-utils';

import { useDomainListAssistantContext } from '../useDomainListAssistantContext';

describe('useDomainListAssistantContext', () => {
	it("sends the list's filter inside the endpoint's scope and whether it shows IP addresses", () => {
		renderHook(() =>
			useDomainListAssistantContext({
				filterExpression: "kind_string = 'Client' service.name = 'checkout'",
				isShowingIP: false,
			}),
		);

		expect(firstDataView()).toStrictEqual({
			key: 'domain_list',
			shape: 'table',
			signal: 'traces',
			filter: {
				expression:
					"(http_url EXISTS AND kind_string = 'Client') AND (kind_string = 'Client' service.name = 'checkout')",
			},
			settings: [{ name: 'show_ip', value: false }],
		});
	});
});
