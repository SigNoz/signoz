import { addBaseTag, removeBaseTags } from 'tests/baseTag';

type LocationModule = typeof import('lib/urlParams/location');

// The install prefix is read once, when the module loads.
function loadModule(basePath: string): LocationModule {
	addBaseTag(basePath);

	let mod!: LocationModule;
	jest.isolateModules(() => {
		// oxlint-disable-next-line typescript-eslint/no-require-imports, typescript-eslint/no-var-requires
		mod = require('lib/urlParams/location');
	});
	return mod;
}

describe('getWindowLocation', () => {
	afterEach(() => {
		removeBaseTags();
		window.history.replaceState(null, '', '/');
	});

	it.each([
		['/', '/logs?a=1#b=2'],
		['/signoz/', '/signoz/logs?a=1#b=2'],
	])('returns the app location under %s', (basePath, url) => {
		window.history.replaceState(null, '', url);

		expect(loadModule(basePath).getWindowLocation()).toStrictEqual({
			pathname: '/logs',
			search: '?a=1',
			hash: '#b=2',
		});
	});
});
