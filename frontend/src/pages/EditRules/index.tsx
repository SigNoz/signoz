import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { KnownContextTargetKindDTO } from '@signozhq/noz-client';
import { Button, Card } from 'antd';
import { convertToApiError } from 'api/ErrorResponseHandlerForGeneratedAPIs';
import { useGetRuleByID } from 'api/generated/services/rules';
import type {
	RenderErrorResponseDTO,
	RuletypesRuleDTO,
} from 'api/generated/services/sigNoz.schemas';
import { AxiosError } from 'axios';
import Spinner from 'components/Spinner';
import { QueryParams } from 'constants/query';
import ROUTES from 'constants/routes';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import EditAlert from 'container/EditAlert';
import { withAuthZPage } from 'lib/authz/components/withAuthZ/withAuthZPage';
import {
	buildRuleReadPermission,
	buildRuleUpdatePermission,
} from 'lib/authz/hooks/useAuthZ/permissions/rule.permissions';
import { useNotifications } from 'hooks/useNotifications';
import { useSafeNavigate } from 'hooks/useSafeNavigate';
import useUrlQuery from 'hooks/useUrlQuery';
import { clearSerializedParams } from 'lib/compositeQuery/serializer';
import { useAppLocation } from 'lib/router/useAppLocation';
import { navigate } from 'lib/router/navigation';
import { fromRuleDTOToPostableRuleV2 } from 'types/api/alerts/convert';

import './EditRules.styles.scss';

function EditRules(): JSX.Element {
	const { safeNavigate } = useSafeNavigate();
	const params = useUrlQuery();
	const ruleId = params.get(QueryParams.ruleId);
	const { t } = useTranslation('common');

	const isValidRuleId = ruleId !== null && String(ruleId).length !== 0;

	const { isLoading, data, isRefetching, isError, error } = useGetRuleByID(
		{ id: ruleId || '' },
		{
			query: {
				enabled: isValidRuleId,
				refetchOnMount: false,
				refetchOnWindowFocus: false,
			},
		},
	);

	const { notifications } = useNotifications();

	const clickHandler = (): void => {
		clearSerializedParams(params);
		params.delete(QueryParams.panelTypes);
		params.delete(QueryParams.ruleId);
		params.delete(QueryParams.relativeTime);
		navigate(`${ROUTES.LIST_ALL_ALERT}?${params.toString()}`);
	};

	useEffect(() => {
		if (!isValidRuleId) {
			notifications.error({
				message: 'Rule Id is required',
			});
			safeNavigate(ROUTES.LIST_ALL_ALERT);
		}
	}, [isValidRuleId, ruleId, notifications, safeNavigate]);

	const ruleData: RuletypesRuleDTO | undefined = data?.data;
	const { pathname } = useAppLocation();
	// AlertDetails owns the root when this editor is its Overview tab.
	useAssistantContext({
		root:
			pathname === ROUTES.EDIT_ALERTS &&
			ruleData &&
			ruleData.id === ruleId &&
			!isError
				? {
						kind: KnownContextTargetKindDTO.alert,
						resourceId: ruleData.id,
						resourceName: ruleData.alert,
					}
				: null,
	});

	const apiError = useMemo(
		() => convertToApiError(error as AxiosError<RenderErrorResponseDTO> | null),
		[error],
	);

	if (
		(isError && !isValidRuleId) ||
		ruleId == null ||
		(ruleData === undefined && !isLoading)
	) {
		const errorMsg = apiError?.getErrorMessage() || '';
		return (
			<div className="edit-rules-container edit-rules-container--error">
				<Card size="small" className="edit-rules-card">
					<p className="content">{errorMsg || t('something_went_wrong')}</p>
					<div className="btn-container">
						<Button
							type="default"
							size="large"
							data-testid="edit-rules-return-button"
							onClick={clickHandler}
						>
							Return to Alerts Page
						</Button>
					</div>
				</Card>
			</div>
		);
	}

	if (isLoading || isRefetching || !ruleData) {
		return <Spinner tip="Loading Rules..." />;
	}

	const initialAlert = fromRuleDTOToPostableRuleV2(ruleData);

	return (
		<div className="edit-rules-container">
			<EditAlert initialAlert={initialAlert} alertType={initialAlert.alertType} />
		</div>
	);
}

/** Gates on `read`; `update` only decides Save, so it is warmed for the footer. */
export default withAuthZPage<Record<string, unknown>>(EditRules, {
	checks: (_props, router) => {
		const ruleId = router.searchParams.get(QueryParams.ruleId);
		return ruleId ? [buildRuleReadPermission(ruleId)] : [];
	},
	preloadChecks: (_props, router) => {
		const ruleId = router.searchParams.get(QueryParams.ruleId);
		return ruleId ? [buildRuleUpdatePermission(ruleId)] : [];
	},
	fallbackOnLoading: <Spinner tip="Loading Rules..." />,
});
