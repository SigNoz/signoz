import { IntegrationType } from 'container/Integrations/types';
import useUrlQuery from 'hooks/useUrlQuery';
import { AuthZGuardContent } from 'lib/authz/components/AuthZGuard/AuthZGuardContent';
import { buildCloudIntegrationReadPermission } from 'lib/authz/hooks/useAuthZ/permissions/cloud-integration.permissions';

import HeroSection from '../../HeroSection/HeroSection';
import ServiceDetails from '../AmazonWebServices/ServiceDetails/ServiceDetails';
import GuardLoading from '../GuardLoading/GuardLoading';
import ServicesList from '../ServicesList';

import './ServicesTabs.style.scss';

function ServicesTabs({ type }: { type: IntegrationType }): JSX.Element {
	const urlQuery = useUrlQuery();
	const cloudAccountId = urlQuery.get('cloudAccountId') || '';

	return (
		<div className="services-tabs">
			<HeroSection type={type} />

			{/* Without an account both panes read the open catalog, so there is nothing to check. */}
			<AuthZGuardContent
				checks={
					cloudAccountId ? [buildCloudIntegrationReadPermission(cloudAccountId)] : []
				}
				fallbackOnLoading={<GuardLoading testId="cloud-services-guard-loading" />}
			>
				<div className="services-section">
					<div className="services-section__sidebar">
						<ServicesList cloudAccountId={cloudAccountId} type={type} />
					</div>
					<div className="services-section__content">
						<ServiceDetails type={type} />
					</div>
				</div>
			</AuthZGuardContent>
		</div>
	);
}

export default ServicesTabs;
