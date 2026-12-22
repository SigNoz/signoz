import { useEffect } from 'react';
import type { RuletypesRuleDTO } from 'api/generated/services/sigNoz.schemas';
import ROUTES from 'constants/routes';
import CreateAlertHeader from 'container/CreateAlert/CreateAlertHeader';
import { useAppLocation } from 'lib/router/useAppLocation';
import { useAlertRule } from 'providers/Alert';
import { PostableAlertRuleV2 } from 'types/api/alerts/alertTypes';

import AlertActionButtons from './ActionButtons/ActionButtons';
import AlertLastFired from './AlertLastFired/AlertLastFired';
import { HISTORY_TAB_LOCK_TOOLTIP } from './constants';

import './AlertHeader.styles.scss';

export type AlertHeaderProps = {
	alertDetails: RuletypesRuleDTO | PostableAlertRuleV2;
};
function AlertHeader({ alertDetails }: AlertHeaderProps): JSX.Element {
	const { alert: alertName } = alertDetails;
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
						pathname === ROUTES.ALERT_HISTORY ? HISTORY_TAB_LOCK_TOOLTIP : undefined
					}
				/>
				{alertDetails.id && <AlertLastFired ruleId={alertDetails.id} />}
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
