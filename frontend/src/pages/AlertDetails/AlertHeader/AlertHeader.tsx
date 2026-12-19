import { useEffect } from 'react';
import type {
	RuletypesAlertStateDTO,
	RuletypesRuleDTO,
} from 'api/generated/services/sigNoz.schemas';
import CreateAlertHeader from 'container/CreateAlert/CreateAlertHeader';
import { useIsNotificationTemplateEnabled } from 'hooks/useIsNotificationTemplateEnabled';
import { useAlertRule } from 'providers/Alert';
import { PostableAlertRuleV2 } from 'types/api/alerts/alertTypes';

import AlertActionButtons from './ActionButtons/ActionButtons';
import AlertCurrentState from './AlertCurrentState/AlertCurrentState';

import './AlertHeader.styles.scss';

export type AlertHeaderProps = {
	alertDetails: RuletypesRuleDTO | PostableAlertRuleV2;
	currentState?: RuletypesAlertStateDTO;
};
function AlertHeader({
	alertDetails,
	currentState,
}: AlertHeaderProps): JSX.Element {
	const { alert: alertName } = alertDetails;
	const shouldShowCurrentState = useIsNotificationTemplateEnabled();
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
				<CreateAlertHeader />
				{shouldShowCurrentState && alertDetails.id && (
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
