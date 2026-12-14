import { Spinner } from '@signozhq/ui/spinner';
import { IntegrationType } from 'container/Integrations/types';
import { AuthZGuardContent } from 'lib/authz/components/AuthZGuard/AuthZGuardContent';
import { CloudIntegrationListPermission } from 'lib/authz/hooks/useAuthZ/permissions/cloud-integration.permissions';

import Header from './Header/Header';
import ServicesTabs from './ServiceTabs/ServicesTabs';

import styles from './CloudIntegration.module.scss';
import './CloudIntegration.styles.scss';

const CloudIntegration = ({ type }: { type: IntegrationType }): JSX.Element => {
	return (
		<div className="cloud-integration-container">
			<Header type={type} />
			<AuthZGuardContent
				checks={[CloudIntegrationListPermission]}
				fallbackOnLoading={
					<div className={styles.guardLoading}>
						<Spinner
							size={20}
							aria-label="Checking permissions"
							testId="cloud-integration-guard-loading"
						/>
					</div>
				}
			>
				<ServicesTabs type={type} />
			</AuthZGuardContent>
		</div>
	);
};

export default CloudIntegration;
