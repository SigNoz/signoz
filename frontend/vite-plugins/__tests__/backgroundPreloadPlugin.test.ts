import { backgroundPreloadPlugin } from '../backgroundPreloadPlugin';

const HELPER_ID = '\0vite/preload-helper.js';
// The parts of Vite's preload helper that the plugin rewrites.
const HELPER_CODE = `
let promise;
promise = allSettled(deps.map((depString) => {
	const link = { href: depString };
	link.rel = isCss ? "stylesheet" : scriptRel;
	links.push(link);
	if (isCss) return new Promise((res) => res());
}).filter((p) => p !== void 0));
return promise;`;

interface HelperLink {
	href: string;
	rel: string;
	fetchPriority?: string;
}

function transform(code: string, id: string): string | undefined {
	const { handler } = backgroundPreloadPlugin().transform as {
		handler: (code: string, id: string) => string | undefined;
	};
	return handler(code, id);
}

function runHelper(isCss: boolean): { links: HelperLink[]; awaited: number } {
	const links: HelperLink[] = [];
	const run = new Function(
		...['deps', 'links', 'isCss', 'scriptRel', 'allSettled'],
		transform(HELPER_CODE, HELPER_ID) ?? '',
	);
	const awaited: number = run(
		['a.js', 'b.js'],
		links,
		isCss,
		'modulepreload',
		(promises: unknown[]) => promises.length,
	);
	return { links, awaited };
}

describe('backgroundPreloadPlugin', () => {
	afterEach(() => {
		window.deferPreload = undefined;
	});

	it('downloads background scripts at low priority and waits for them', () => {
		window.deferPreload = async (download): Promise<void> => download();

		expect(runHelper(false)).toStrictEqual({
			links: [
				{ href: 'a.js', rel: 'preload', fetchPriority: 'low' },
				{ href: 'b.js', rel: 'preload', fetchPriority: 'low' },
			],
			awaited: 2,
		});
	});

	it('requests nothing until its turn comes', () => {
		window.deferPreload = (): Promise<void> => new Promise(() => undefined);

		expect(runHelper(false)).toStrictEqual({ links: [], awaited: 2 });
	});

	it('leaves the files of a page someone opens as Vite loads them', () => {
		expect(runHelper(false)).toStrictEqual({
			links: [
				{ href: 'a.js', rel: 'modulepreload' },
				{ href: 'b.js', rel: 'modulepreload' },
			],
			awaited: 0,
		});
	});

	it('keeps styles applied during a background preload', () => {
		window.deferPreload = async (download): Promise<void> => download();

		expect(runHelper(true).links.map(({ rel }) => rel)).toStrictEqual([
			'stylesheet',
			'stylesheet',
		]);
	});

	it('fails the build when Vite changes its preload helper', () => {
		expect(() => transform('link.rel = scriptRel;', HELPER_ID)).toThrow(
			/preload helper no longer contains/,
		);
	});

	it('leaves other modules alone', () => {
		expect(transform(HELPER_CODE, '/src/index.tsx')).toBeUndefined();
	});
});
