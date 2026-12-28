import type { PanelKind } from '../../types/panelKind';
import type { ActionProvider } from '../types';

/** What the panel offers its actions. */
export interface ActionScope {
	kind: PanelKind;
	/** The panel has a builder query that runs. */
	hasBuilderQuery: boolean;
}

/** Which click a source answers: a value, or a table's group cell. */
export type ActionTarget = 'aggregate' | 'group';

/** A provider and the panels it applies to. */
export interface ActionSource {
	/** Unique in the list; how a host finds a built-in one to drop or move. */
	id: string;
	provide: ActionProvider;
	/**
	 * Refines the builder query, so the panel needs one that runs and the click
	 * must be on it, not on a formula. Scatter and Geo Map resolve no click on a
	 * formula, whatever this says.
	 */
	needsBuilderQuery: boolean;
	/** Every kind with actions when absent. */
	kinds?: PanelKind[];
	/** `aggregate` when absent. A group cell offers only its own sources. */
	target?: ActionTarget;
}

/**
 * A host's drilldown actions: sources in place of the built-in ones, or a
 * function of them, which also picks up built-in sources added later.
 */
export type DrilldownActionsInput =
	| readonly ActionSource[]
	| ((defaults: readonly ActionSource[]) => readonly ActionSource[]);
