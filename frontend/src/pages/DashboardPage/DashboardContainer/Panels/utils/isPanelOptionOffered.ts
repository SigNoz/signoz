import type { PanelOption } from '../registry';
import type { PanelKind } from '../types/panelKind';

/** A retired kind is offered only to the panel already of it, so it can stay put. */
export function isPanelOptionOffered(
	option: PanelOption,
	currentKind: PanelKind,
): boolean {
	return !option.isRetired || option.kind === currentKind;
}
