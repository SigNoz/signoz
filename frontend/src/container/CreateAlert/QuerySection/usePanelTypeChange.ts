import { useCallback } from 'react';
import { isScalarPanelType } from 'components/QueryBuilderV2/QueryV2/panelTypes';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { AlertTypes } from 'types/api/alerts/alertTypes';

import { useCreateAlertState } from '../context';

export function usePanelTypeChange(): (panelType: PANEL_TYPES) => void {
	const { alertType, setAlertType, setAlertState } = useCreateAlertState();

	return useCallback(
		(panelType: PANEL_TYPES): void => {
			setAlertState({ type: 'SET_PANEL_TYPE', payload: panelType });
			// anomaly detection reads series, which a table or a number does not give it
			if (
				isScalarPanelType(panelType) &&
				alertType === AlertTypes.ANOMALY_BASED_ALERT
			) {
				setAlertType(AlertTypes.METRICS_BASED_ALERT);
			}
		},
		[alertType, setAlertState, setAlertType],
	);
}
