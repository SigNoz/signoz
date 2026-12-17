import type { ContextTargetRefDTO, PageContextDTO } from '@signozhq/noz-client';
import * as Sentry from '@sentry/react';
import { create } from 'zustand';

import { buildPageContext } from '../utils/buildPageContext';
import { isValidKey } from '../utils/cleanFields';
import type {
	AssistantContextGetter,
	AssistantPageInput,
	RegisteredPart,
} from '../types';

interface AssistantContextState {
	/** The mounted owners' getters, in the order they registered; read only on Send. */
	getters: Map<string, AssistantContextGetter>;
	/** The owner whose path the user is working in. */
	focusedId: string | null;
	/** Each owner's root, kept live for the composer's page pill. */
	roots: Map<string, ContextTargetRefDTO>;
}

export const usePageContextStore = create<AssistantContextState>()(() => ({
	getters: new Map(),
	focusedId: null,
	roots: new Map(),
}));

/** Keeps the owner's place, so a name that loads later doesn't reorder the roots. */
export function setAssistantRoot(id: string, root: ContextTargetRefDTO): void {
	usePageContextStore.setState((state) => ({
		roots: new Map(state.roots).set(id, root),
	}));
}

export function clearAssistantRoot(id: string): void {
	usePageContextStore.setState((state) => {
		if (!state.roots.has(id)) {
			return state;
		}
		const roots = new Map(state.roots);
		roots.delete(id);
		return { roots };
	});
}

/** The root the page pill shows, picked as Send picks it: the focused owner's, else the last to register. */
export function selectAssistantRoot({
	getters,
	roots,
	focusedId,
}: AssistantContextState): ContextTargetRefDTO | null {
	const owners = [...getters.keys()].filter((id) => {
		const root = roots.get(id);
		return root && isValidKey(root.kind);
	});
	const owner = owners.find((id) => id === focusedId) ?? owners.at(-1);
	return owner === undefined ? null : (roots.get(owner) ?? null);
}

/** Returns the cleanup; it removes only this getter and its root, never a later one under the same id. */
export function registerAssistantContext(
	id: string,
	getter: AssistantContextGetter,
): () => void {
	usePageContextStore.setState((state) => ({
		getters: new Map(state.getters).set(id, getter),
	}));
	return (): void => {
		usePageContextStore.setState((state) => {
			if (state.getters.get(id) !== getter) {
				return state;
			}
			const getters = new Map(state.getters);
			getters.delete(id);
			const roots = new Map(state.roots);
			roots.delete(id);
			return {
				getters,
				roots,
				focusedId: state.focusedId === id ? null : state.focusedId,
			};
		});
	};
}

/** Marks the path `id` adds as the one the user is working in; the cleanup clears it only while `id` holds it. */
export function focusAssistantContext(id: string): () => void {
	usePageContextStore.setState({ focusedId: id });
	return (): void => {
		usePageContextStore.setState((state) =>
			state.focusedId === id ? { focusedId: null } : state,
		);
	};
}

/** The page Send carries: every registered getter, read now. A part that fails is reported and left out. */
export function snapshotAssistantContext({
	surface,
	activeViewPath,
}: AssistantPageInput): PageContextDTO | null {
	if (!surface) {
		return null;
	}
	const { getters, focusedId } = usePageContextStore.getState();
	const build = (parts: RegisteredPart[]): PageContextDTO =>
		buildPageContext({ surface, activeViewPath, parts, focusedId });
	const parts: RegisteredPart[] = [];
	getters.forEach((getter, id) => {
		try {
			const part = getter();
			if (part) {
				// Built alone first, so one broken part can't fail the whole page.
				build([{ id, part }]);
				parts.push({ id, part });
			}
		} catch (error) {
			Sentry.captureException(error);
		}
	});
	return build(parts);
}
