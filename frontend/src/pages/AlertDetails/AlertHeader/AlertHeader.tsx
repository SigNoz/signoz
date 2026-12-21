import { useEffect } from 'react';
import type {
	RuletypesAlertStateDTO,
	RuletypesRuleDTO,
} from 'api/generated/services/sigNoz.schemas';
import ROUTES from 'constants/routes';
import CreateAlertHeader from 'container/CreateAlert/CreateAlertHeader';
import { useIsNotificationTemplateEnabled } from 'hooks/alerts/useIsNotificationTemplateEnabled';
import { useAppLocation } from 'lib/router/useAppLocation';
import { useAlertRule } from 'providers/Alert';
import { PostableAlertRuleV2 } from 'types/api/alerts/alertTypes';

import AlertActionButtons from './ActionButtons/ActionButtons';
import AlertCurrentState from './AlertCurrentState/AlertCurrentState';
import { HISTORY_TAB_LOCK_TOOLTIP } from './constants';

import './AlertHeader.styles.scss';

export type AlertHeaderProps = {
	alertDetails: RuletypesRuleDTO | PostableAlertRuleV2;
	currentState: RuletypesAlertStateDTO;
};
function AlertHeader({
	alertDetails,
	currentState,
}: AlertHeaderProps): JSX.Element {
	const { alert: alertName } = alertDetails;
	const isNotificationTemplateEnabled = useIsNotificationTemplateEnabled();
	const { pathname } = useAppLocation();
	const { alertRuleName, setAlertRuleName } = useAlertRule();

	useEffect(() => {
		if (alertRuleName === undefined && alertName) {
			setAlertRuleName(alertName);
		}
	}, [alertRuleName, alertName, setAlertRuleName]);

	useEffect(() => (): void => setAlertRuleName(undefined), [setAlertRuleName]);

	return (
		<div className="alert-info">
			<div className="alert-info__details">
				<CreateAlertHeader
					lockedReason={
						isNotificationTemplateEnabled && pathname === ROUTES.ALERT_HISTORY
							? HISTORY_TAB_LOCK_TOOLTIP
							: undefined
					}
				/>
				{isNotificationTemplateEnabled && alertDetails.id && (
					<AlertCurrentState ruleId={alertDetails.id} state={currentState} />
				)}
			</div>
			<div className="alert-info__action-buttons">
				<AlertActionButtons
					alertDetails={alertDetails}
					ruleId={alertDetails?.id || ''}
				/>
			</div>
		</div>
	);
}

export default AlertHeader;
