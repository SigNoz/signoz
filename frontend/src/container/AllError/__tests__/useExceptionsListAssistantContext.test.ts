import { firstDataView } from 'container/AIAssistant/pageContext/store/__tests__/pageContextTestUtils';
import { renderHook } from 'tests/test-utils';
import { DataTypes } from 'types/api/queryBuilder/queryAutocompleteResponse';

import { useExceptionsListAssistantContext } from '../useExceptionsListAssistantContext';

describe('useExceptionsListAssistantContext', () => {
	it('sends the filter, column searches, sort and page the list ran with', () => {
		renderHook(() =>
			useExceptionsListAssistantContext({
				filters: {
					op: 'AND',
					items: [
						{
							id: 'environment',
							key: {
								key: 'deployment.environment',
								dataType: DataTypes.String,
								type: 'resource',
							},
							op: '=',
							value: 'prod',
						},
					],
				},
				exceptionType: 'Timeout',
				serviceName: 'checkout',
				orderBy: 'lastSeen',
				order: 'descending',
				offset: 20,
				pageSize: 10,
			}),
		);

		expect(firstDataView()).toStrictEqual({
			key: 'exception_list',
			shape: 'table',
			signal: 'traces',
			filter: { expression: "deployment.environment = 'prod'" },
			sort: [{ field: { name: 'lastSeen' }, direction: 'desc' }],
			pagination: { page: 3, pageSize: 10 },
			settings: [
				{ name: 'exception_type_contains', value: 'Timeout' },
				{ name: 'service_name_contains', value: 'checkout' },
			],
		});
	});

	it('sends only the sort and page while nothing is filtered or searched', () => {
		renderHook(() =>
			useExceptionsListAssistantContext({
				filters: undefined,
				exceptionType: '',
				serviceName: '',
				orderBy: 'serviceName',
				order: 'ascending',
				offset: 0,
				pageSize: 10,
			}),
		);

		expect(firstDataView()).toStrictEqual({
			key: 'exception_list',
			shape: 'table',
			signal: 'traces',
			sort: [{ field: { name: 'serviceName' }, direction: 'asc' }],
			pagination: { page: 1, pageSize: 10 },
		});
	});
});
