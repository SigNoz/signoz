import { renderHook } from '@testing-library/react';
import { initialQueriesMap, PANEL_TYPES } from 'constants/queryBuilder';
import ROUTES from 'constants/routes';
import { Query } from 'types/api/queryBuilder/queryBuilderData';

import {
	getSpanActionKey,
	SPAN_ACTION,
	useSpanAttributeActions,
} from '../useSpanAttributeActions';

const mockRedirect = jest.fn();

jest.mock('hooks/queryBuilder/useQueryBuilder', () => ({
	useQueryBuilder: (): unknown => ({
		currentQuery: initialQueriesMap.traces,
		redirectWithQueryBuilderData: mockRedirect,
	}),
}));

const runAction = (
	value: string,
	args: { key: string; value: string },
): Query => {
	const { result } = renderHook(() => useSpanAttributeActions());
	const action = result.current.find((a) => a.value === value);
	if (!action) {
		throw new Error(`action ${value} not found`);
	}
	action.callback(args);
	expect(mockRedirect).toHaveBeenCalledTimes(1);
	return mockRedirect.mock.calls[0][0] as Query;
};

describe('useSpanAttributeActions', () => {
	beforeEach(() => {
		mockRedirect.mockClear();
	});

	it('filter for value redirects to the traces list with the key applied', () => {
		const query = runAction(SPAN_ACTION.FILTER_IN, {
			key: 'http.status_code',
			value: '500',
		});

		const queryData = query.builder.queryData[0];
		const item = queryData.filters?.items.at(-1);
		expect(item?.key?.key).toBe('http.status_code');
		expect(item?.op).toBe('=');
		expect(item?.value).toBe('500');
		expect(queryData.filter?.expression).toBe("http.status_code = '500'");
		expect(mockRedirect.mock.calls[0][1]).toStrictEqual({
			panelTypes: PANEL_TYPES.LIST,
		});
		expect(mockRedirect.mock.calls[0][2]).toBe(ROUTES.TRACES_EXPLORER);
	});

	it('filter out value negates the clause', () => {
		const query = runAction(SPAN_ACTION.FILTER_OUT, {
			key: 'service.name',
			value: 'frontend',
		});

		const queryData = query.builder.queryData[0];
		expect(queryData.filters?.items.at(-1)?.op).toBe('!=');
		expect(queryData.filter?.expression).toBe("service.name != 'frontend'");
	});

	it('group by attribute redirects to the time series view with the bare key', () => {
		const query = runAction(SPAN_ACTION.GROUP_BY, {
			key: 'service.name',
			value: 'frontend',
		});

		const groupBy = query.builder.queryData[0].groupBy.at(-1);
		expect(groupBy).toMatchObject({
			key: 'service.name',
			dataType: '',
			type: '',
		});
		expect(mockRedirect.mock.calls[0][1]).toStrictEqual({
			panelTypes: PANEL_TYPES.TIME_SERIES,
		});
		expect(mockRedirect.mock.calls[0][2]).toBe(ROUTES.TRACES_EXPLORER);
	});
});

const actionKeyCases: {
	label: string;
	fieldKeyPath: (string | number)[];
	fieldKey: string;
	expected: string;
}[] = [
	{
		label: 'keeps a normal scope name',
		fieldKeyPath: ['scope', 'name'],
		fieldKey: 'scope.name',
		expected: 'scope.name',
	},
	{
		label: 'keeps a pinned scope name',
		fieldKeyPath: ['scope.name'],
		fieldKey: 'scope.name',
		expected: 'scope.name',
	},
	{
		label: 'keeps a normal scope version',
		fieldKeyPath: ['scope', 'version'],
		fieldKey: 'scope.version',
		expected: 'scope.version',
	},
	{
		label: 'keeps a pinned scope version',
		fieldKeyPath: ['scope.version'],
		fieldKey: 'scope.version',
		expected: 'scope.version',
	},
	{
		label: 'strips the scope attributes prefix from a normal attribute',
		fieldKeyPath: ['scope', 'attributes', 'attr1'],
		fieldKey: 'scope.attributes.attr1',
		expected: 'attr1',
	},
	{
		label: 'strips the scope attributes prefix from a pinned attribute',
		fieldKeyPath: ['scope.attributes.attr1'],
		fieldKey: 'scope.attributes.attr1',
		expected: 'attr1',
	},
	{
		label: 'keeps the full key of a dotted normal scope attribute',
		fieldKeyPath: ['scope', 'attributes', 'lib.lang'],
		fieldKey: 'scope.attributes.lib.lang',
		expected: 'lib.lang',
	},
	{
		label: 'keeps the full key of a dotted pinned scope attribute',
		fieldKeyPath: ['scope.attributes.lib.lang'],
		fieldKey: 'scope.attributes.lib.lang',
		expected: 'lib.lang',
	},
	{
		label: 'does not turn a scope attribute named name into scope.name',
		fieldKeyPath: ['scope', 'attributes', 'name'],
		fieldKey: 'scope.attributes.name',
		expected: 'name',
	},
	{
		label: 'keeps the span attribute key',
		fieldKeyPath: ['attributes', 'http.method'],
		fieldKey: 'attributes.http.method',
		expected: 'http.method',
	},
	{
		label: 'keeps the span attribute key when pinned',
		fieldKeyPath: ['attributes.http.method'],
		fieldKey: 'attributes.http.method',
		expected: 'http.method',
	},
	{
		label: 'keeps the resource attribute key',
		fieldKeyPath: ['resource', 'service.name'],
		fieldKey: 'resource.service.name',
		expected: 'service.name',
	},
	{
		label: 'keeps a top-level leaf key',
		fieldKeyPath: ['name'],
		fieldKey: 'name',
		expected: 'name',
	},
];

describe('getSpanActionKey', () => {
	it.each(actionKeyCases)('$label', ({ fieldKeyPath, fieldKey, expected }) => {
		expect(getSpanActionKey(fieldKeyPath, fieldKey)).toBe(expected);
	});
});
