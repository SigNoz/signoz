import type { SelectItemType } from '@signozhq/ui/select';
import type { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';

import { SIGNAL_LABEL } from '../../constants';

export const SIGNAL_ITEMS: SelectItemType[] = (
	Object.entries(SIGNAL_LABEL) as [RuletypesAlertTypeDTO, string][]
).map(([value, label]) => ({ type: 'item', value, label }));

export const MANAGED_TOOLTIP = 'Managed by SigNoz';
export const SIGNAL_LOCKED_TOOLTIP =
	"A template's signal can't change after it's created";
export const DEFAULT_LOCKED_TOOLTIP =
	'Make another template the default to change this';
