import { IntegrationType } from 'container/Integrations/types';
import { AuthZGuardContent } from 'lib/authz/components/AuthZGuard/AuthZGuardContent';
import { CloudIntegrationListPermission } from 'lib/authz/hooks/useAuthZ/permissions/cloud-integration.permissions';

import GuardLoading from './GuardLoading/GuardLoading';
import Header from './Header/Header';
import ServicesTabs from './ServiceTabs/ServicesTabs';

import './CloudIntegration.styles.scss';

const CloudIntegration = ({ type }: { type: IntegrationType }): JSX.Element => {
	return (
		<div className="cloud-integration-container">
			<Header type={type} />
			<AuthZGuardContent
				checks={[CloudIntegrationListPermission]}
				fallbackOnLoading={
					<GuardLoading testId="cloud-integration-guard-loading" />
				}
			>
				<ServicesTabs type={type} />
			</AuthZGuardContent>
		</div>
	);
};

export default CloudIntegration;
