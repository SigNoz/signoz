import React, { useEffect, useMemo } from 'react';
import {
	KnownContextTargetKindDTO,
	KnownNavigationKeyDTO,
} from '@signozhq/noz-client';
import { Divider } from '@signozhq/ui/divider';
import logEvent from 'api/common/logEvent';
import AlertBreadcrumb from 'components/AlertBreadcrumb';
import { Filters } from 'components/AlertDetailsFilters/Filters';
import RouteTab from 'components/RouteTab';
import Spinner from 'components/Spinner';
import { QueryParams } from 'constants/query';
import ROUTES from 'constants/routes';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import { CreateAlertProvider } from 'container/CreateAlert/context';
import {
	getAlertTypeFromAlertDef,
	getCreateAlertLocalStateFromAlertDef,
} from 'container/CreateAlert/utils';
import { getRuleActionChecks } from 'container/ListAlertRules/utils';
import useUrlQuery from 'hooks/useUrlQuery';
import { withAuthZPage } from 'lib/authz/components/withAuthZ/withAuthZPage';
import { buildRuleReadPermission } from 'lib/authz/hooks/useAuthZ/permissions/rule.permissions';
import { useAppLocation } from 'lib/router/useAppLocation';
import { useAlertRule } from 'providers/Alert';
import { fromRuleDTOToPostableRuleV2 } from 'types/api/alerts/convert';

import AlertHeader from './AlertHeader/AlertHeader';
import AlertNotFound from './AlertNotFound';
import { useGetAlertRuleDetails } from './hooks';
import { useRouteTabUtils } from './useRouteTabUtils';

import './AlertDetails.styles.scss';

function AlertDetails(): JSX.Element {
	const { pathname } = useAppLocation();
	const { routes } = useRouteTabUtils();
	const params = useUrlQuery();
	const { alertRuleName } = useAlertRule();

	const { isLoading, isError, ruleId, isValidRuleId, alertDetailsResponse } =
		useGetAlertRuleDetails();

	useAssistantContext({
		root:
			ruleId && !isError
				? {
						kind: KnownContextTargetKindDTO.alert,
						resourceId: ruleId,
						resourceName: alertDetailsResponse?.data?.alert,
					}
				: null,
		tab:
			pathname === ROUTES.ALERT_HISTORY
				? KnownNavigationKeyDTO.history
				: KnownNavigationKeyDTO.overview,
	});

	const isTestAlert = useMemo(() => {
		return params.get(QueryParams.isTestAlert) === 'true';
	}, [params]);

	const getDocumentTitle = useMemo(() => {
		const alertTitle = alertRuleName ?? alertDetailsResponse?.data?.alert;
		if (alertTitle) {
			return alertTitle;
		}
		if (isTestAlert) {
			return 'Test Alert';
		}
		if (isLoading) {
			return document.title;
		}
		return 'Alert Not Found';
	}, [alertRuleName, alertDetailsResponse?.data?.alert, isTestAlert, isLoading]);

	useEffect(() => {
		document.title = getDocumentTitle;
	}, [getDocumentTitle]);

	const alertRuleDetails = useMemo(
		() =>
			alertDetailsResponse?.data
				? fromRuleDTOToPostableRuleV2(alertDetailsResponse.data)
				: undefined,
		[alertDetailsResponse],
	);

	const initialAlertState = useMemo(
		() => getCreateAlertLocalStateFromAlertDef(alertRuleDetails),
		[alertRuleDetails],
	);

	if (isError || !isValidRuleId || (!isLoading && !alertRuleDetails)) {
		return <AlertNotFound isTestAlert={isTestAlert} />;
	}

	const handleTabChange = (route: string): void => {
		if (route === ROUTES.ALERT_HISTORY) {
			void logEvent('Alert History tab: Visited', { ruleId });
		}
	};

	// Show spinner until we have alert data loaded
	if (isLoading && !alertRuleDetails) {
		return <Spinner />;
	}

	return (
		<CreateAlertProvider
			ruleId={ruleId || ''}
			isEditMode
			initialAlertType={getAlertTypeFromAlertDef(alertRuleDetails)}
			initialAlertState={initialAlertState}
		>
			<div
				className="alert-details alert-details-v2"
				data-testid="alert-details-root"
				data-schema-version={alertRuleDetails?.schemaVersion}
			>
				<AlertBreadcrumb
					className="alert-details__breadcrumb"
					items={[
						{ title: 'Alert Rules', route: ROUTES.LIST_ALL_ALERT },
						{ title: ruleId, isLast: true },
					]}
				/>

				{alertRuleDetails && <AlertHeader alertDetails={alertRuleDetails} />}
				<div className="alert-details__divider">
					<Divider />
				</div>
				<div className="tabs-and-filters">
					<RouteTab
						routes={routes}
						activeKey={pathname}
						onChangeHandler={handleTabChange}
						tabBarExtraContent={<Filters />}
					/>
				</div>
			</div>
		</CreateAlertProvider>
	);
}

/**
 * Gates on `read`. The header's actions are warmed in the same request, so they
 * do not flip from loading once the page shows.
 */
export default withAuthZPage(AlertDetails, {
	checks: (_props, router) => {
		const ruleId = router.searchParams.get(QueryParams.ruleId);
		return ruleId ? [buildRuleReadPermission(ruleId)] : [];
	},
	preloadChecks: (_props, router) => {
		const ruleId = router.searchParams.get(QueryParams.ruleId);
		return ruleId
			? [...new Set(Object.values(getRuleActionChecks(ruleId)).flat())]
			: [];
	},
	fallbackOnLoading: <Spinner />,
});
