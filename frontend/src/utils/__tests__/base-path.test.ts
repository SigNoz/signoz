/**
 * basePath is memoized at module init, so each describe block isolates the
 * module with a fresh DOM state using jest.isolateModules + require.
 */

import { addBaseTag, removeBaseTags } from 'tests/baseTag';

type BasePath = typeof import('../basePath');

function loadModule(href?: string): BasePath {
	if (href !== undefined) {
		addBaseTag(href);
	}

	let mod!: BasePath;
	jest.isolateModules(() => {
		// oxlint-disable-next-line typescript-eslint/no-require-imports, typescript-eslint/no-var-requires
		mod = require('../basePath');
	});
	return mod;
}

afterEach(() => {
	removeBaseTags();
});

describe('at basePath="/"', () => {
	let m: BasePath;
	beforeEach(() => {
		m = loadModule('/');
	});

	it('getBasePath returns "/"', () => {
		expect(m.getBasePath()).toBe('/');
	});

	it('withBasePath is a no-op for any internal path', () => {
		expect(m.withBasePath('/logs')).toBe('/logs');
		expect(m.withBasePath('/logs/explorer')).toBe('/logs/explorer');
	});

	it('withBasePath passes through external URLs', () => {
		expect(m.withBasePath('https://example.com/foo')).toBe(
			'https://example.com/foo',
		);
	});

	it('getAbsoluteUrl returns origin + path', () => {
		expect(m.getAbsoluteUrl('/logs')).toBe(`${window.location.origin}/logs`);
	});

	it('stripBasePath is a no-op for any internal path', () => {
		expect(m.stripBasePath('/logs')).toBe('/logs');
		expect(m.stripBasePath('/logs/explorer')).toBe('/logs/explorer');
		expect(m.stripBasePath('/')).toBe('/');
	});

	it('getBaseUrl returns bare origin', () => {
		expect(m.getBaseUrl()).toBe(window.location.origin);
	});
});

describe('at basePath="/signoz/"', () => {
	let m: BasePath;
	beforeEach(() => {
		m = loadModule('/signoz/');
	});

	it('getBasePath returns "/signoz/"', () => {
		expect(m.getBasePath()).toBe('/signoz/');
	});

	it('withBasePath prepends the prefix', () => {
		expect(m.withBasePath('/logs')).toBe('/signoz/logs');
		expect(m.withBasePath('/logs/explorer')).toBe('/signoz/logs/explorer');
	});

	it('withBasePath is idempotent — safe to call twice', () => {
		expect(m.withBasePath('/signoz/logs')).toBe('/signoz/logs');
	});

	it('withBasePath is idempotent when path equals the prefix without trailing slash', () => {
		expect(m.withBasePath('/signoz')).toBe('/signoz');
	});

	it('withBasePath is idempotent for query, hash, and mixed-case prefixed paths', () => {
		expect(m.withBasePath('/signoz?tab=logs')).toBe('/signoz?tab=logs');
		expect(m.withBasePath('/signoz#top')).toBe('/signoz#top');
		expect(m.withBasePath('/SigNoz/logs')).toBe('/SigNoz/logs');
		expect(m.withBasePath('/signozzz/logs')).toBe('/signoz/signozzz/logs');
	});

	it('withBasePath passes through external and protocol-relative URLs', () => {
		expect(m.withBasePath('https://example.com/foo')).toBe(
			'https://example.com/foo',
		);
		expect(m.withBasePath('//example.com/foo')).toBe('//example.com/foo');
	});

	it('stripBasePath removes the prefix', () => {
		expect(m.stripBasePath('/signoz/logs')).toBe('/logs');
		expect(m.stripBasePath('/signoz/logs/explorer')).toBe('/logs/explorer');
	});

	it('stripBasePath maps the prefix itself to "/"', () => {
		expect(m.stripBasePath('/signoz/')).toBe('/');
		expect(m.stripBasePath('/signoz')).toBe('/');
	});

	it('stripBasePath preserves query and hash when stripping bare base path', () => {
		expect(m.stripBasePath('/signoz?tab=logs')).toBe('/?tab=logs');
		expect(m.stripBasePath('/signoz#top')).toBe('/#top');
		expect(m.stripBasePath('/SigNoz?tab=logs')).toBe('/?tab=logs');
	});

	it('stripBasePath is idempotent, so safe to call twice', () => {
		expect(m.stripBasePath(m.stripBasePath('/signoz/logs'))).toBe('/logs');
	});

	it('stripBasePath leaves a path that only looks like the prefix alone', () => {
		expect(m.stripBasePath('/signozzz/logs')).toBe('/signozzz/logs');
	});

	it('stripBasePath matches the prefix case-insensitively, as the router does', () => {
		expect(m.stripBasePath('/SigNoz/logs')).toBe('/logs');
		expect(m.stripBasePath('/SIGNOZ')).toBe('/');
	});

	it('stripBasePath passes through external and protocol-relative URLs', () => {
		expect(m.stripBasePath('https://example.com/signoz/foo')).toBe(
			'https://example.com/signoz/foo',
		);
		expect(m.stripBasePath('//example.com/signoz/foo')).toBe(
			'//example.com/signoz/foo',
		);
	});

	it('stripBasePath round-trips withBasePath', () => {
		expect(m.stripBasePath(m.withBasePath('/logs?a=1'))).toBe('/logs?a=1');
	});

	it('getAbsoluteUrl returns origin + prefixed path', () => {
		expect(m.getAbsoluteUrl('/logs')).toBe(
			`${window.location.origin}/signoz/logs`,
		);
	});

	it('getBaseUrl returns origin + prefix without trailing slash', () => {
		expect(m.getBaseUrl()).toBe(`${window.location.origin}/signoz`);
	});
});

describe('no <base> tag', () => {
	it('getBasePath falls back to "/"', () => {
		const m = loadModule();
		expect(m.getBasePath()).toBe('/');
	});
});

describe('href without trailing slash', () => {
	it('normalises to trailing slash', () => {
		const m = loadModule('/signoz');
		expect(m.getBasePath()).toBe('/signoz/');
		expect(m.withBasePath('/logs')).toBe('/signoz/logs');
	});
});

describe('nested prefix "/a/b/prefix/"', () => {
	it('withBasePath handles arbitrary depth', () => {
		const m = loadModule('/a/b/prefix/');
		expect(m.withBasePath('/logs')).toBe('/a/b/prefix/logs');
		expect(m.withBasePath('/a/b/prefix/logs')).toBe('/a/b/prefix/logs');
	});
});
