import type {
	ActivePathDTO,
	ContextNodeDTO,
	ContextStateDTO,
	ContextTargetRefDTO,
	DataViewDTO,
	KnownAssistantSurfaceDTO,
	PageContextDTO,
} from '@signozhq/noz-client';

import {
	MAX_DATA_VIEWS,
	MAX_PATH_NODES,
	MAX_PATHS,
	MAX_SELECTIONS,
	MAX_VIEW_PATH,
} from '../constants';
import type { AssistantPartState, RegisteredPart } from '../types';
import {
	cleanNamedValues,
	cleanSettings,
	cleanViewFields,
	compact,
	isValidKey,
} from './cleanFields';

interface BuildPageContextInput {
	surface: KnownAssistantSurfaceDTO;
	activeViewPath: string[];
	parts: RegisteredPart[];
	focusedId: string | null;
}

/** Owners that share a view key each add fields to that one view; a later owner wins a field. */
function mergeViews(views: DataViewDTO[]): DataViewDTO[] {
	const byKey = new Map<string, DataViewDTO>();
	views.forEach((view) => {
		byKey.set(view.key, { ...byKey.get(view.key), ...compact(view) });
	});
	return [...byKey.values()];
}

function cleanViews(
	views: DataViewDTO[],
	allowSelections: boolean,
	dropTime: boolean,
): DataViewDTO[] {
	const merged = mergeViews(views).filter(({ key }) => isValidKey(key));
	const firstFocused = merged.find(({ focused }) => focused === true);
	const ordered = firstFocused
		? [firstFocused, ...merged.filter((view) => view !== firstFocused)]
		: merged;
	let hasFocus = false;
	return ordered
		.slice(0, MAX_DATA_VIEWS)
		.map(cleanViewFields)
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
			? cleanNamedValues(variableValues)
			: undefined,
		settings: settings?.length ? cleanSettings(settings) : undefined,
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
		part.path?.length &&
		part.path.length <= MAX_PATH_NODES &&
		part.path.every(({ target }) => isValidKey(target.kind))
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

/** The focused owner with a root wins, else the latest one. */
export function pickRoot(
	parts: RegisteredPart[],
	focusedId: string | null,
): ContextTargetRefDTO | undefined {
	const rootOwners = parts.filter(
		({ part }) => part.root && isValidKey(part.root.kind),
	);
	const rootOwner =
		rootOwners.find(({ id }) => id === focusedId) ?? rootOwners.at(-1);
	return rootOwner?.part.root ? compact(rootOwner.part.root) : undefined;
}

/** Merges every owner's part into one page, within the backend's list limits. */
export function buildPageContext({
	surface,
	activeViewPath,
	parts,
	focusedId,
}: BuildPageContextInput): PageContextDTO {
	const root = pickRoot(parts, focusedId);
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
