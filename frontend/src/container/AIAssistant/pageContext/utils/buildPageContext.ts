import type {
	ActivePathDTO,
	ContextNodeDTO,
	ContextStateDTO,
	DataViewDTO,
	PageContextDTO,
} from '@signozhq/noz-client';
import { isNil, omitBy } from 'lodash-es';

import {
	MAX_DATA_VIEWS,
	MAX_PATH_NODES,
	MAX_PATHS,
	MAX_SELECTIONS,
	MAX_SETTINGS,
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

function cleanViews(
	views: DataViewDTO[],
	allowSelections: boolean,
	dropTime: boolean,
): DataViewDTO[] {
	let hasFocus = false;
	return uniqByLast(views, (view) => view.key)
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
			? uniqByLast(variableValues, (v) => v.name).slice(0, MAX_VARIABLES)
			: undefined,
		settings: settings?.length
			? uniqByLast(settings, (s) => s.name).slice(0, MAX_SETTINGS)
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

/** Merges every owner's part into one page, within the backend's list limits. */
export function buildPageContext({
	surface,
	activeViewPath,
	parts,
	focusedId,
}: BuildPageContextInput): PageContextDTO {
	const rootOwner = [...parts].reverse().find(({ part }) => part.root);
	const root = rootOwner?.part.root ? compact(rootOwner.part.root) : undefined;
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
