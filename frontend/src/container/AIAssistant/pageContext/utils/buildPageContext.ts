import type {
	ActivePathDTO,
	ContextNodeDTO,
	ContextStateDTO,
	ContextTargetRefDTO,
	DataViewDTO,
	NamedValueDTO,
	PageContextDTO,
} from '@signozhq/noz-client';
import { isNil, omitBy } from 'lodash-es';

import {
	MAX_DATA_VIEWS,
	MAX_PATH_NODES,
	MAX_PATHS,
	MAX_SELECTIONS,
	MAX_SETTING_TEXT,
	MAX_SETTINGS,
	MAX_VALUE_LIST,
	MAX_VARIABLE_TEXT,
	MAX_VARIABLES,
	MAX_VIEW_PATH,
} from '../constants';
import type { AssistantPartState, RegisteredPart } from '../types';

interface BuildPageContextInput {
	surface: string;
	activeViewPath: string[];
	parts: RegisteredPart[];
	focusedId: string | null;
}

function compact<T extends object>(value: T): T {
	return omitBy(value, isNil) as T;
}

/** `uniqBy`, but the last item per key wins; it keeps the first one's position. */
function uniqByLast<T>(items: T[], keyOf: (item: T) => string): T[] {
	return [...new Map(items.map((item) => [keyOf(item), item])).values()];
}

/** Owners that share a view key each add fields to that one view; a later owner wins a field. */
function mergeViews(views: DataViewDTO[]): DataViewDTO[] {
	const byKey = new Map<string, DataViewDTO>();
	views.forEach((view) => {
		byKey.set(view.key, { ...byKey.get(view.key), ...compact(view) });
	});
	return [...byKey.values()];
}

function cleanNamedValues(
	values: NamedValueDTO[],
	maxCount: number,
	maxText: number,
): NamedValueDTO[] {
	const clip = <V>(value: V): V =>
		(typeof value === 'string' ? value.slice(0, maxText) : value) as V;
	return uniqByLast(values, (v) => v.name)
		.slice(0, maxCount)
		.map(({ name, value }) => ({
			name,
			value: Array.isArray(value)
				? value.slice(0, MAX_VALUE_LIST).map(clip)
				: clip(value),
		}));
}

function cleanViews(
	views: DataViewDTO[],
	allowSelections: boolean,
	dropTime: boolean,
): DataViewDTO[] {
	let hasFocus = false;
	return mergeViews(views)
		.slice(0, MAX_DATA_VIEWS)
		.map(({ focused, selections, time, ...view }) => {
			const isFocused = focused === true && !hasFocus;
			hasFocus ||= isFocused;
			const keptSelections =
				isFocused && allowSelections && selections?.length
					? selections.slice(0, MAX_SELECTIONS)
					: undefined;
			return compact({
				...view,
				time: dropTime ? undefined : time,
				focused: isFocused || undefined,
				selections: keptSelections,
			});
		});
}

function cleanState(
	state: ContextStateDTO | null | undefined,
	allowSelections: boolean,
): ContextStateDTO | undefined {
	if (!state) {
		return undefined;
	}
	const { activeViewPath, variableValues, settings, dataViews, ...rest } = state;
	// A live stream has no window, so any time on it or its views cuts the page.
	const isStreaming = Boolean(rest.stream);
	const cleaned = compact({
		...rest,
		time: isStreaming ? undefined : rest.time,
		activeViewPath: activeViewPath?.length
			? activeViewPath.slice(0, MAX_VIEW_PATH)
			: undefined,
		variableValues: variableValues?.length
			? cleanNamedValues(variableValues, MAX_VARIABLES, MAX_VARIABLE_TEXT)
			: undefined,
		settings: settings?.length
			? cleanNamedValues(settings, MAX_SETTINGS, MAX_SETTING_TEXT)
			: undefined,
		dataViews: dataViews?.length
			? cleanViews(dataViews, allowSelections, isStreaming)
			: undefined,
	});
	return Object.keys(cleaned).length ? cleaned : undefined;
}

function mergeStates(
	states: (AssistantPartState | undefined)[],
	activeViewPath: string[],
): ContextStateDTO {
	return states.reduce<ContextStateDTO>(
		(merged, state) => {
			if (!state) {
				return merged;
			}
			return {
				...merged,
				...compact(state),
				activeViewPath,
				variableValues: [
					...(merged.variableValues ?? []),
					...(state.variableValues ?? []),
				],
				settings: [...(merged.settings ?? []), ...(state.settings ?? [])],
				dataViews: [...(merged.dataViews ?? []), ...(state.dataViews ?? [])],
			};
		},
		{ activeViewPath },
	);
}

function pathKey(nodes: ContextNodeDTO[]): string {
	return JSON.stringify(
		nodes.map(({ target }) => [target.kind, target.resourceId ?? null]),
	);
}

function buildPaths(
	parts: RegisteredPart[],
	focusedId: string | null,
): ActivePathDTO[] {
	const candidates = parts.flatMap(({ id, part }) =>
		part.path?.length && part.path.length <= MAX_PATH_NODES
			? [{ focused: id === focusedId, nodes: part.path }]
			: [],
	);
	const seen = new Set<string>();
	return [
		...candidates.filter((path) => path.focused),
		...candidates.filter((path) => !path.focused),
	]
		.filter(({ nodes }) => {
			const key = pathKey(nodes);
			const isNew = !seen.has(key);
			seen.add(key);
			return isNew;
		})
		.slice(0, MAX_PATHS)
		.map(({ focused, nodes }) =>
			compact({
				focused: focused || undefined,
				nodes: nodes.map((node) =>
					compact({
						target: compact(node.target),
						state: cleanState(node.state, focused),
					}),
				),
			}),
		);
}

/** The latest owner with a root wins. */
export function pickRoot(
	parts: RegisteredPart[],
): ContextTargetRefDTO | undefined {
	const rootOwner = [...parts].reverse().find(({ part }) => part.root);
	return rootOwner?.part.root ? compact(rootOwner.part.root) : undefined;
}

/** Merges every owner's part into one page, within the backend's list limits. */
export function buildPageContext({
	surface,
	activeViewPath,
	parts,
	focusedId,
}: BuildPageContextInput): PageContextDTO {
	const root = pickRoot(parts);
	const state = cleanState(
		mergeStates(
			parts.map(({ part }) => part.state),
			activeViewPath,
		),
		true,
	);
	const paths = buildPaths(parts, focusedId);
	return compact({
		surface,
		root,
		state,
		activePaths: paths.length ? paths : undefined,
	});
}
