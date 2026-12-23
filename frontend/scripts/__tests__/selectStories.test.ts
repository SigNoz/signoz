import { spawnSync } from 'child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join, resolve } from 'path';

const SCRIPT = resolve(__dirname, '../select-stories.mjs');

const IMPORTERS: Record<string, string[]> = {
	'./src/Button.stories.tsx': ['/virtual:/storybook-stories.js'],
	'./src/Card.stories.tsx': ['/virtual:/storybook-stories.js'],
	'./src/Home.stories.tsx': ['/virtual:/storybook-stories.js'],
	'./src/Tree.stories.ts': ['/virtual:/storybook-stories.js'],
	'/virtual:/storybook-stories.js': ['./.storybook/preview.tsx'],

	'./src/Button.tsx': ['./src/Button.stories.tsx', './src/Card.tsx'],
	'./src/Card.tsx': ['./src/Card.stories.tsx'],
	'./src/unused.ts': [],

	'./src/tree/Node.tsx': ['./src/tree/Branch.tsx', './src/Tree.stories.ts'],
	'./src/tree/Branch.tsx': ['./src/tree/Node.tsx'],

	'./src/AppLayout.tsx': ['./.storybook/preview.tsx'],
	'./src/AppRoutes/routes.ts': ['./src/AppLayout.tsx'],
	'./src/AppRoutes/pageComponents.ts': ['./src/AppRoutes/routes.ts'],
	'./src/Home.tsx': [
		'./src/AppRoutes/pageComponents.ts',
		'./src/Home.stories.tsx',
	],

	'./../pkg/overview.json': ['./src/Home.stories.tsx'],
};

const EVERY_STORY = [
	'src/Button.stories.tsx',
	'src/Card.stories.tsx',
	'src/Home.stories.tsx',
	'src/Tree.stories.ts',
];

describe('select-stories', () => {
	let dir: string;
	let statsPath: string;

	const run = (args: string[], changedFiles: string[] = []) =>
		spawnSync(process.execPath, [SCRIPT, ...args], {
			input: changedFiles.map((file) => `${file}\n`).join(''),
			encoding: 'utf8',
			// An endless walk would block Jest's own timeout.
			timeout: 3_000,
		});

	const select = (...changedFiles: string[]): string[] => {
		const { status, stdout } = run([statsPath], changedFiles);
		expect(status).toBe(0);
		return stdout.split('\n').filter(Boolean);
	};

	beforeAll(() => {
		dir = mkdtempSync(join(tmpdir(), 'select-stories-'));
		statsPath = join(dir, 'preview-stats.json');
		const modules = Object.entries(IMPORTERS).map(([id, importers]) => ({
			id,
			reasons: importers.map((moduleName) => ({ moduleName })),
		}));
		writeFileSync(statsPath, JSON.stringify({ modules }));
	});

	afterAll(() => {
		rmSync(dir, { recursive: true, force: true });
	});

	it('selects a changed story alone', () => {
		expect(select('frontend/src/Button.stories.tsx')).toStrictEqual([
			'src/Button.stories.tsx',
		]);
	});

	it('selects the stories that import a file directly or through other modules', () => {
		expect(select('frontend/src/Button.tsx')).toStrictEqual([
			'src/Button.stories.tsx',
			'src/Card.stories.tsx',
		]);
	});

	it('lists a story once when several changed files reach it', () => {
		expect(
			select('frontend/src/Card.tsx', 'frontend/src/Button.tsx'),
		).toStrictEqual(['src/Button.stories.tsx', 'src/Card.stories.tsx']);
	});

	it('follows an import cycle to its story', () => {
		expect(select('frontend/src/tree/Branch.tsx')).toStrictEqual([
			'src/Tree.stories.ts',
		]);
	});

	it('selects the story that imports a file outside frontend/', () => {
		expect(select('pkg/overview.json')).toStrictEqual(['src/Home.stories.tsx']);
	});

	it('selects every story when the preview imports the file', () => {
		expect(select('frontend/src/AppRoutes/routes.ts')).toStrictEqual(EVERY_STORY);
	});

	it('does not reach the preview through the lazy page imports', () => {
		expect(select('frontend/src/Home.tsx')).toStrictEqual([
			'src/Home.stories.tsx',
		]);
	});

	it.each([
		'.github/workflows/jsci.yaml',
		'frontend/.storybook/main.ts',
		'frontend/public/locales/en/common.json',
		'frontend/package.json',
		'frontend/vite.config.ts',
		'frontend/vite-plugins/vendorChunkName.ts',
		'frontend/plugins/rules/shared/asset-patterns.mjs',
		'frontend/scripts/select-stories.mjs',
		'frontend/src/styles/_mixins.scss',
		'frontend/src/layout.worker.ts',
	])('selects every story when %s changes', (file) => {
		expect(select(file)).toStrictEqual(EVERY_STORY);
	});

	it.each([
		'frontend/README.md',
		'frontend/src/unused.ts',
		'frontend/src/__tests__/Button.test.tsx',
		'pkg/query-service/main.go',
		'docs/styles.css',
	])('selects nothing when only %s changes', (file) => {
		expect(select(file)).toStrictEqual([]);
	});

	it('selects nothing when no file changed', () => {
		expect(select()).toStrictEqual([]);
	});

	it('selects every story with --all', () => {
		expect(run(['--all', statsPath]).stdout.split('\n')).toStrictEqual([
			...EVERY_STORY,
			'',
		]);
	});

	it('fails without a stats file, so CI does not read it as no stories', () => {
		expect(run([]).status).toBe(2);
		expect(run([join(dir, 'missing.json')]).status).not.toBe(0);
	});
});
