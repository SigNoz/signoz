import { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';

import { SIGNAL_LABEL } from './constants';

export const DEFAULT_BADGE_TOOLTIP = (
	alertType: RuletypesAlertTypeDTO,
): string =>
	`Fills the notification body of new ${SIGNAL_LABEL[alertType]} alert rules.`;

export const MANAGED_BADGE_TOOLTIP =
	"Provided by SigNoz. It can't be edited or deleted, only made the default.";
