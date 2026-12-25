import { useCallback, useEffect, useMemo } from 'react';
import { Tabs } from '@signozhq/ui/tabs';
import logEvent from 'api/common/logEvent';
import { RuletypesRuleTypeDTO } from 'api/generated/services/sigNoz.schemas';
import ConfigureIcon from 'assets/AlertHistory/ConfigureIcon';
import AlertBreadcrumb from 'components/AlertBreadcrumb';
import HeaderRightSection from 'components/HeaderRightSection/HeaderRightSection';
import { QueryParams } from 'constants/query';
import ROUTES from 'constants/routes';
import CreateAlert from 'container/CreateAlert';
import { getInitialAlertTypeFromURL } from 'container/CreateAlert/context/utils';
import DateTimeSelector from 'container/TopNav/DateTimeSelectionV2';
import { useGetCompositeQueryParam } from 'hooks/queryBuilder/useGetCompositeQueryParam';
import { useSafeNavigate } from 'hooks/useSafeNavigate';
import useUrlQuery from 'hooks/useUrlQuery';
import { AlertListTabs } from 'pages/AlertList/types';
import { GalleryVerticalEnd, Pyramid } from '@signozhq/icons';
import { AlertTypes } from 'types/api/alerts/alertTypes';

import { ALERT_TYPE_BREADCRUMB_TITLE } from './defaults';
import SelectAlertType from './SelectAlertType';

import './CreateAlertRule.styles.scss';

function CreateRules(): JSX.Element {
	const compositeQuery = useGetCompositeQueryParam();
	const queryParams = useUrlQuery();
	const { safeNavigate } = useSafeNavigate();

	const ruleTypeFromURL = queryParams.get(QueryParams.ruleType);
	const alertTypeFromURL = queryParams.get(QueryParams.alertType);

	const isTypeSelectionMode =
		!alertTypeFromURL && !ruleTypeFromURL && !compositeQuery;

	useEffect(() => {
		if (isTypeSelectionMode) {
			void logEvent('Alert: New alert data source selection page visited', {});
		}
	}, [isTypeSelectionMode]);

	const alertType = useMemo(
		() => getInitialAlertTypeFromURL(queryParams, compositeQuery),
		[queryParams, compositeQuery],
	);

	const handleTabChange = useCallback(
		(tab: string): void => {
			queryParams.set('tab', tab);
			queryParams.delete('subTab');
			queryParams.delete('search');
			safeNavigate(`${ROUTES.LIST_ALL_ALERT}?${queryParams.toString()}`);
		},
		[safeNavigate, queryParams],
	);

	const handleSelectType = useCallback(
		(type: AlertTypes, newTab?: boolean): void => {
			if (type === AlertTypes.ANOMALY_BASED_ALERT) {
				queryParams.set(QueryParams.ruleType, RuletypesRuleTypeDTO.anomaly_rule);
				queryParams.set(QueryParams.alertType, AlertTypes.METRICS_BASED_ALERT);
			} else {
				queryParams.set(QueryParams.ruleType, RuletypesRuleTypeDTO.threshold_rule);
				queryParams.set(QueryParams.alertType, type);
			}

			safeNavigate(`${ROUTES.ALERTS_NEW}?${queryParams.toString()}`, { newTab });
		},
		[queryParams, safeNavigate],
	);

	const alertContent = useMemo(() => {
		if (isTypeSelectionMode) {
			return <SelectAlertType onSelect={handleSelectType} />;
		}
		return <CreateAlert alertType={alertType} />;
	}, [isTypeSelectionMode, handleSelectType, alertType]);

	const items = [
		{
			label: 'Triggered Alerts',
			prefixIcon: <GalleryVerticalEnd size={14} />,
			key: AlertListTabs.TRIGGERED_ALERTS,
		},
		{
			label: 'Alert Rules',
			prefixIcon: <Pyramid size={14} />,
			key: AlertListTabs.ALERT_RULES,
		},
		{
			label: 'Configuration',
			prefixIcon: <ConfigureIcon width={14} height={14} />,
			key: AlertListTabs.CONFIGURATION,
		},
	];

	return (
		<div className="alerts-container create-alert-tabs">
			<div className="create-alert-tabs__bar">
				<Tabs
					variant="primary"
					orientation="horizontal"
					alignment="start"
					value={AlertListTabs.ALERT_RULES}
					items={items.map((item) => ({
						...item,
						render: (
							<button
								type="button"
								onClick={(): void => {
									if (item.key !== AlertListTabs.ALERT_RULES) {
										handleTabChange(item.key);
									}
								}}
							/>
						),
					}))}
					tabBarEndContent={
						<div className="create-alert-tabs__extra">
							<DateTimeSelector showAutoRefresh />
							<HeaderRightSection
								enableAnnouncements={false}
								enableShare
								enableFeedback
							/>
						</div>
					}
				/>
			</div>
			<div role="tabpanel">
				<div className="create-alert-wrapper">
					<AlertBreadcrumb
						className="create-alert__breadcrumb"
						items={
							isTypeSelectionMode
								? [
										{
											title: 'Alert Rules',
											route: `${ROUTES.LIST_ALL_ALERT}?tab=${AlertListTabs.ALERT_RULES}`,
										},
										{ title: 'Select Alert Type', isLast: true },
									]
								: [
										{
											title: 'Alert Rules',
											route: `${ROUTES.LIST_ALL_ALERT}?tab=${AlertListTabs.ALERT_RULES}`,
										},
										{ title: 'Select Alert Type', route: ROUTES.ALERTS_NEW },
										{
											title: ALERT_TYPE_BREADCRUMB_TITLE[alertType],
											isLast: true,
										},
									]
						}
					/>
					{alertContent}
				</div>
			</div>
		</div>
	);
}

export default CreateRules;
