import { useMemo } from 'react';
import type { TelemetrytypesSignalDTO } from 'api/generated/services/sigNoz.schemas';
import type { EQueryType } from 'types/common/dashboard';

import { PANEL_OPTIONS } from '../../../Panels/registry';
import type { PanelKind } from '../../../Panels/types/panelKind';
import { isPanelOptionOffered } from '../../../Panels/utils/isPanelOptionOffered';
import type { ConfigSelectItem } from '../controls/ConfigSelect/ConfigSelect';

import { getPanelTypeDisabledReason } from './utils';

interface UsePanelTypeSelectItemsArgs {
	/** The panel's kind — the only one a retired kind is still offered to. */
	panelKind: PanelKind;
	/** Active query type — a kind that can't be authored in it is disabled. */
	queryType: EQueryType;
	/** Current datasource — also gates the disabled rule (List needs logs/traces, not metrics). */
	signal?: TelemetrytypesSignalDTO;
}

/**
 * Visualization-kind options for a `ConfigSelect`, each disabled (with a reason
 * tooltip) when the active query type or signal is incompatible — resolved through
 * the capabilities guard, the same rule the editor's `PanelTypeSwitcher` applies.
 */
export function usePanelTypeSelectItems({
	panelKind,
	queryType,
	signal,
}: UsePanelTypeSelectItemsArgs): ConfigSelectItem<PanelKind>[] {
	return useMemo(
		() =>
			PANEL_OPTIONS.filter((option) =>
				isPanelOptionOffered(option, panelKind),
			).map(({ kind, displayName, icon: Icon }) => {
				// One reason drives both the disabled flag and the tooltip, so they can't disagree.
				const disabledReason = getPanelTypeDisabledReason({
					kind,
					queryType,
					signal,
					label: displayName,
				});
				return {
					value: kind,
					label: displayName,
					icon: <Icon size={14} />,
					disabled: !!disabledReason,
					tooltip: disabledReason,
				};
			}),
		[panelKind, queryType, signal],
	);
}
