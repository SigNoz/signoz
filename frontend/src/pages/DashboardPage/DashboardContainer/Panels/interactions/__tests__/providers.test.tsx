import { TelemetrytypesSignalDTO } from 'api/generated/services/sigNoz.schemas';
import logEvent from 'api/common/logEvent';
import { initialQueriesMap, PANEL_TYPES } from 'constants/queryBuilder';
import { DashboardDetailEvents } from 'pages/DashboardPage/constants/events';
import {
	emptyVariableFormModel,
	type VariableFormModel,
} from 'pages/DashboardPage/DashboardContainer/DashboardSettings/Variables/variableFormModel';
import { render, screen } from 'tests/test-utils';
import { DataTypes } from 'types/api/queryBuilder/queryAutocompleteResponse';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

import {
	appliesTo,
	collectActions,
	hasActions,
	resolveDrilldownSources,
} from '../providers';
import { breakoutProvider } from '../providers/breakout';
import { DEFAULT_DRILLDOWN_SOURCES } from '../providers/constants';
import { exploreProvider } from '../providers/explore';
import { filterProvider } from '../providers/filter';
import { buildContextVariables, linksProvider } from '../providers/links';
import type { ActionScope, ActionSource } from '../providers/types';
import { variablesProvider } from '../providers/variables';
import type { Action, ActionEnvironment, InteractionContext } from '../types';

jest.mock('api/common/logEvent', () => ({
	__esModule: true,
	default: jest.fn(),
}));

const BUILDER_SCOPE: ActionScope = {
	kind: 'signoz/TimeSeriesPanel',
	hasBuilderQuery: true,
};

const tracesQuery = initialQueriesMap.traces;
const query: Query = {
	...tracesQuery,
	builder: {
		...tracesQuery.builder,
		queryData: [
			{
				...tracesQuery.builder.queryData[0],
				queryName: 'A',
				groupBy: [{ key: 'service.name', dataType: DataTypes.String, type: 'tag' }],
				aggregations: [{ expression: 'count()' }],
			},
		],
		queryFormulas: [],
	},
};

const context = (
	overrides: Partial<InteractionContext> = {},
): InteractionContext => ({
	panelId: 'p1',
	queryName: 'A',
	signal: TelemetrytypesSignalDTO.traces,
	filters: [
		{ filterKey: 'service.name', filterValue: 'frontend', operator: '=' },
	],
	timeRange: { startTime: 100, endTime: 200 },
	label: 'frontend',
	...overrides,
});

function fakeEnv(
	overrides: Partial<ActionEnvironment> = {},
): ActionEnvironment {
	return {
		dashboardId: 'd1',
		panelType: PANEL_TYPES.TIME_SERIES,
		links: [],
		query,
		resolvedQuery: query,
		isResolving: false,
		openView: jest.fn(),
		navigate: jest.fn(),
		openUrl: jest.fn(),
		timeRange: { startMs: 1_000, endMs: 2_000 },
		variables: {
			all: [],
			selection: {},
			setSelection: jest.fn(),
			create: jest.fn().mockResolvedValue(undefined),
			isEditable: true,
		},
		close: jest.fn(),
		...overrides,
	};
}

const byTestId = (actions: Action[], testId: string): Action => {
	const action = actions.find((entry) => entry.testId === testId);
	if (!action) {
		throw new Error(`no action ${testId}`);
	}
	return action;
};

describe('exploreProvider', () => {
	it('opens the explorer in a new tab on the resolved query, scoped to the click', () => {
		const env = fakeEnv();
		const actions = exploreProvider(context(), env);

		byTestId(actions, 'drilldown-view-logs').run?.();

		expect(env.navigate).toHaveBeenCalledTimes(1);
		const [url, newTab] = (env.navigate as jest.Mock).mock.calls[0];
		expect(newTab).toBe(true);
		expect(url).toMatch(/^\/logs\/logs-explorer\?/);
		expect(url).toContain('startTime=100');
		expect(url).toContain('endTime=200');
		expect(env.close).toHaveBeenCalled();
	});

	it('waits while the dashboard variables resolve', () => {
		const actions = exploreProvider(context(), fakeEnv({ isResolving: true }));
		expect(actions.map((action) => action.state)).toStrictEqual([
			'loading',
			'loading',
		]);
	});
});

describe('breakoutProvider', () => {
	it('regroups the clicked query by the picked attribute and opens it in the View modal', () => {
		const env = fakeEnv();
		const [action] = breakoutProvider(context(), env);

		action.breakout?.onPick({
			key: 'host.name',
			dataType: DataTypes.String,
			type: 'tag',
		});

		expect(env.openView).toHaveBeenCalledTimes(1);
		const [panelId, refined, panelType] = (env.openView as jest.Mock).mock
			.calls[0];
		expect(panelId).toBe('p1');
		expect(panelType).toBe(PANEL_TYPES.TIME_SERIES);
		expect(refined.builder.queryData[0].groupBy).toStrictEqual([
			{ key: 'host.name', dataType: DataTypes.String, type: 'tag' },
		]);
		expect(env.close).toHaveBeenCalled();
	});

	it('opens a scatter or geo map breakout as a table, and a value as a table', () => {
		const pick = (panelType: PANEL_TYPES): PANEL_TYPES => {
			const env = fakeEnv({ panelType });
			breakoutProvider(context(), env)[0].breakout?.onPick({
				key: 'host.name',
				dataType: DataTypes.String,
				type: 'tag',
			});
			return (env.openView as jest.Mock).mock.calls[0][2];
		};
		expect(pick(PANEL_TYPES.SCATTER)).toBe(PANEL_TYPES.TABLE);
		expect(pick(PANEL_TYPES.GEO_MAP)).toBe(PANEL_TYPES.TABLE);
		expect(pick(PANEL_TYPES.VALUE)).toBe(PANEL_TYPES.TABLE);
		expect(pick(PANEL_TYPES.PIE)).toBe(PANEL_TYPES.PIE);
	});

	it('offers nothing when the clicked query is not in the panel', () => {
		expect(
			breakoutProvider(context({ queryName: 'Z' }), fakeEnv()),
		).toStrictEqual([]);
	});
});

describe('filterProvider', () => {
	const cell = context({
		cell: { kind: 'group', key: 'service.name', value: 'frontend' },
	});

	it('offers an operator per action and opens the refined query in the View modal', () => {
		const env = fakeEnv({ panelType: PANEL_TYPES.TABLE });
		const actions = filterProvider(cell, env);
		expect(actions.length).toBeGreaterThan(1);

		actions[0].run?.();

		const [, refined, panelType] = (env.openView as jest.Mock).mock.calls[0];
		expect(panelType).toBe(PANEL_TYPES.TABLE);
		expect(refined.builder.queryData[0].filters.items).toHaveLength(1);
		expect(refined.builder.queryData[0].filters.items[0]).toMatchObject({
			value: 'frontend',
		});
		expect(env.close).toHaveBeenCalled();
	});

	it('offers nothing outside a group cell, and is the only provider inside one', () => {
		expect(filterProvider(context(), fakeEnv())).toStrictEqual([]);
		const inside = collectActions(
			DEFAULT_DRILLDOWN_SOURCES,
			cell,
			fakeEnv(),
			BUILDER_SCOPE,
		);
		expect(inside.every((action) => action.id.startsWith('filter:'))).toBe(true);
		expect(
			inside.every(
				(action) => action.testId === `drilldown-${action.id.replace(':', '-')}`,
			),
		).toBe(true);
	});
});

describe('filterProvider on a boolean cell', () => {
	it('keeps the value a boolean in the expression', () => {
		const env = fakeEnv();
		const [action] = filterProvider(
			context({ cell: { kind: 'group', key: 'service.name', value: false } }),
			env,
		);
		action.run?.();

		const [, refined] = jest.mocked(env.openView).mock.lastCall ?? [];
		expect(refined?.builder.queryData[0].filter?.expression).toMatch(
			/^service\.name \S+ false$/,
		);
	});
});

describe('variablesProvider', () => {
	const dynamic = (
		name: string,
		attribute: string,
		multiSelect = true,
	): VariableFormModel => ({
		...emptyVariableFormModel(),
		name,
		dynamicAttribute: attribute,
		multiSelect,
	});

	const children = (env: ActionEnvironment, click = context()): Action[] => {
		const [{ children: entries }] = variablesProvider(click, env);
		return entries ?? [];
	};

	it('sets a boolean field as the text its options list', () => {
		const env = fakeEnv({
			variables: { ...fakeEnv().variables, all: [dynamic('err', 'has_error')] },
		});
		const filters = [
			{ filterKey: 'has_error', filterValue: false, operator: '=' },
		];
		children(env, context({ filters }))[0].run?.();

		expect(env.variables.setSelection).toHaveBeenCalledWith('err', {
			value: ['false'],
			allSelected: false,
		});
	});

	it('offers nothing when the click has no group-by fields', () => {
		expect(variablesProvider(context({ filters: [] }), fakeEnv())).toStrictEqual(
			[],
		);
	});

	it('sets a matching dynamic variable, as an array for a multi-select one', () => {
		const env = fakeEnv({
			variables: {
				...fakeEnv().variables,
				all: [dynamic('svc', 'service.name')],
			},
		});
		const [set] = children(env);
		expect(set.testId).toBe('drilldown-var-set-service.name');

		set.run?.();

		expect(env.variables.setSelection).toHaveBeenCalledWith('svc', {
			value: ['frontend'],
			allSelected: false,
		});
		expect(env.close).toHaveBeenCalled();
	});

	it('reports the dashboard with every variable action', () => {
		const matching = {
			...fakeEnv().variables,
			all: [dynamic('svc', 'service.name')],
		};
		children(fakeEnv())[0].run?.();
		children(fakeEnv({ variables: matching }))[0].run?.();

		expect(logEvent).toHaveBeenCalledWith(DashboardDetailEvents.DrilldownAction, {
			action: 'createVariable',
			dashboardId: 'd1',
		});
		expect(logEvent).toHaveBeenCalledWith(DashboardDetailEvents.DrilldownAction, {
			action: 'setVariable',
			dashboardId: 'd1',
		});
	});

	it('writes a scalar for a single-select variable', () => {
		const env = fakeEnv({
			variables: {
				...fakeEnv().variables,
				all: [dynamic('svc', 'service.name', false)],
			},
		});
		children(env)[0].run?.();
		expect(env.variables.setSelection).toHaveBeenCalledWith('svc', {
			value: 'frontend',
			allSelected: false,
		});
	});

	it('offers Unset when the variable already holds the clicked value', () => {
		const env = fakeEnv({
			variables: {
				...fakeEnv().variables,
				all: [dynamic('svc', 'service.name')],
				selection: { svc: { value: ['frontend'], allSelected: false } },
			},
		});
		const [unset] = children(env);
		expect(unset.testId).toBe('drilldown-var-unset-service.name');

		unset.run?.();

		expect(env.variables.setSelection).toHaveBeenCalledWith('svc', {
			value: [],
			allSelected: false,
		});
	});

	it('creates a dynamic variable when none matches, seeded with the clicked value', async () => {
		const env = fakeEnv({
			variables: {
				...fakeEnv().variables,
				all: [{ ...dynamic('other', 'service.name'), type: 'QUERY' }],
			},
		});
		const [create] = children(env);
		expect(create.testId).toBe('drilldown-var-create-service.name');
		expect(create.state).toBe('ready');

		create.run?.();
		await Promise.resolve();

		expect(env.variables.create).toHaveBeenCalledWith(
			expect.objectContaining({
				name: 'service.name',
				type: 'DYNAMIC',
				multiSelect: true,
				dynamicAttribute: 'service.name',
				dynamicSignal: 'traces',
			}),
			{ value: ['frontend'], allSelected: false },
		);
	});

	it('disables Create with the reason on a dashboard the viewer cannot edit, but still offers Set', () => {
		const readOnly = {
			...fakeEnv().variables,
			isEditable: false,
			editDisabledTooltip: 'no edit access',
		};
		const [create] = children(fakeEnv({ variables: readOnly }));
		expect(create.state).toBe('disabled');
		expect(create.disabledReason).toBe('no edit access');

		const [set] = children(
			fakeEnv({
				variables: { ...readOnly, all: [dynamic('svc', 'service.name')] },
			}),
		);
		expect(set.state).toBeUndefined();
	});

	it('renders each entry with the field and value', () => {
		const env = fakeEnv({
			variables: {
				...fakeEnv().variables,
				all: [dynamic('svc', 'service.name')],
			},
		});
		render(<>{children(env)[0].label}</>);
		expect(screen.getByText('$service.name')).toBeInTheDocument();
		expect(screen.getByText('frontend')).toBeInTheDocument();
	});
});

describe('linksProvider', () => {
	it('resolves the panel links against the selections, the window and the clicked fields', () => {
		const env = fakeEnv({
			links: [
				{
					name: 'Runbook for {{_service.name}}',
					url: 'https://wiki/{{env}}/{{_service.name}}?from={{timestamp_start}}',
				},
			],
			variables: {
				...fakeEnv().variables,
				selection: { env: { value: ['prod', 'eu'], allSelected: false } },
			},
		});
		expect(buildContextVariables(context(), env)).toStrictEqual({
			env: 'prod, eu',
			timestamp_start: '1000',
			timestamp_end: '2000',
			'_service.name': 'frontend',
		});

		const [link] = linksProvider(context(), env);
		expect(link.testId).toBe('drilldown-context-link-0');
		render(<>{link.label}</>);
		expect(screen.getByText('Runbook for frontend')).toBeInTheDocument();

		link.run?.();
		expect(env.openUrl).toHaveBeenCalledWith(
			'https://wiki/prod, eu/frontend?from=1000',
			true,
		);
		expect(env.close).toHaveBeenCalled();
	});

	it('adds the trace link a trace id implies, ahead of the panel links', () => {
		const env = fakeEnv({
			links: [{ name: 'Runbook', url: 'https://wiki/runbook' }],
		});
		const actions = linksProvider(
			context({
				filters: [{ filterKey: 'trace_id', filterValue: 'abc', operator: '=' }],
			}),
			env,
		);
		expect(actions.map((action) => action.testId)).toStrictEqual([
			'drilldown-data-link',
			'drilldown-context-link-0',
		]);

		actions[0].run?.();
		expect(env.openUrl).toHaveBeenCalledWith(
			expect.stringContaining('/trace/abc'),
			true,
		);
	});
});

describe('collectActions', () => {
	it('lists the variables, the explorers, the breakout and the links in that order', () => {
		const ids = collectActions(
			DEFAULT_DRILLDOWN_SOURCES,
			context(),
			fakeEnv(),
			BUILDER_SCOPE,
		).map((action) => action.id);
		expect(ids).toStrictEqual([
			'dashboard-variables',
			'view-logs',
			'view-traces',
			'breakout',
		]);
	});

	it('offers nothing on a panel without a builder query that runs', () => {
		const scope = { ...BUILDER_SCOPE, hasBuilderQuery: false };
		expect(
			collectActions(DEFAULT_DRILLDOWN_SOURCES, context(), fakeEnv(), scope),
		).toStrictEqual([]);
		expect(hasActions(DEFAULT_DRILLDOWN_SOURCES, scope)).toBe(false);
		expect(hasActions(DEFAULT_DRILLDOWN_SOURCES, BUILDER_SCOPE)).toBe(true);
	});
});

describe('host action sources', () => {
	const usage: ActionSource = {
		id: 'usage',
		needsBuilderQuery: false,
		provide: (ctx): Action[] => [{ id: `usage:${ctx.label}`, label: 'Usage' }],
	};
	const ids = (sources: readonly ActionSource[], ctx = context()): string[] =>
		collectActions(sources, ctx, fakeEnv(), BUILDER_SCOPE).map(
			(action) => action.id,
		);

	it('offers the built-in sources when the host passes none', () => {
		expect(resolveDrilldownSources(null)).toBe(DEFAULT_DRILLDOWN_SOURCES);
	});

	it('replaces the built-in sources with a list', () => {
		expect(ids(resolveDrilldownSources([usage]))).toStrictEqual([
			'usage:frontend',
		]);
	});

	it('edits the built-in sources with a function, keeping their order', () => {
		const sources = resolveDrilldownSources((defaults) => [
			...defaults.filter((source) => source.id === 'variables'),
			usage,
		]);
		expect(ids(sources)).toStrictEqual(['dashboard-variables', 'usage:frontend']);
	});

	it('offers a group cell only the sources that target it', () => {
		const cell = context({
			cell: { kind: 'group', key: 'service.name', value: 'frontend' },
		});
		const groupUsage: ActionSource = { ...usage, target: 'group' };
		expect(ids([usage], cell)).toStrictEqual([]);
		expect(ids([groupUsage], cell)).toStrictEqual(['usage:frontend']);
		expect(ids([groupUsage])).toStrictEqual([]);
	});

	it('offers a formula only the sources that need no builder query', () => {
		expect(
			ids([...DEFAULT_DRILLDOWN_SOURCES, usage], context({ queryName: 'F1' })),
		).toStrictEqual(['usage:frontend']);
	});

	it('arms a panel without a builder query for a source that needs none', () => {
		const noBuilder = { ...BUILDER_SCOPE, hasBuilderQuery: false };
		expect(hasActions([usage], noBuilder)).toBe(true);
	});
});

describe('appliesTo', () => {
	const source = (overrides: Partial<ActionSource>): ActionSource => ({
		id: 'test',
		provide: (): Action[] => [],
		needsBuilderQuery: false,
		...overrides,
	});

	it('scopes a source to its kinds, and to panels with a builder query when it needs one', () => {
		const noBuilder = { ...BUILDER_SCOPE, hasBuilderQuery: false };
		expect(appliesTo(source({}), noBuilder)).toBe(true);
		expect(appliesTo(source({ needsBuilderQuery: true }), noBuilder)).toBe(false);
		expect(
			appliesTo(source({ kinds: ['signoz/TablePanel'] }), BUILDER_SCOPE),
		).toBe(false);
		expect(
			appliesTo(source({ kinds: ['signoz/TimeSeriesPanel'] }), BUILDER_SCOPE),
		).toBe(true);
	});
});
