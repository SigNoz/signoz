import { readUrl } from 'lib/urlParams/url';
import {
	act,
	AllTheProviders,
	renderHook,
	type RenderHookResult,
} from 'tests/test-utils';
import { safeNavigateMock } from '__tests__/safeNavigateMock';

import { defaultOptionsQuery, URL_OPTIONS } from '../constants';
import type { OptionsQuery } from '../types';
import { useOptionsParam } from '../useOptionsParam';

const OPTIONS: OptionsQuery = { ...defaultOptionsQuery, maxLines: 7 };
const RAW = encodeURIComponent(JSON.stringify(OPTIONS));

function renderOptions(
	initialRoute: string,
): RenderHookResult<ReturnType<typeof useOptionsParam>, unknown> {
	return renderHook(() => useOptionsParam(), {
		wrapper: ({ children }) => (
			<AllTheProviders initialRoute={initialRoute}>{children}</AllTheProviders>
		),
	});
}

describe('useOptionsParam', () => {
	it.each([
		['a new link', `/logs#options=${RAW}`, true],
		['an older link', `/logs?options=${RAW}`, true],
		['no options', '/logs?a=1#b=2', false],
	])('reads %s', (_name, route, expected) => {
		expect(renderOptions(route).result.current.hasOptions).toBe(expected);
	});

	it('moves the options of an older link to the fragment', () => {
		const { result } = renderOptions(`/logs?a=1&options=old#b=2`);

		act(() => result.current.setOptions(OPTIONS));

		const [target] = safeNavigateMock.mock.calls[0];
		const url = new URL(String(target), 'http://localhost');
		const { query, fragment } = readUrl(url);
		expect(url.search).toBe('?a=1');
		expect(query.has(URL_OPTIONS)).toBe(false);
		expect(JSON.parse(fragment.get(URL_OPTIONS) ?? '')).toStrictEqual(OPTIONS);
		expect(fragment.get('b')).toBe('2');
	});
});
