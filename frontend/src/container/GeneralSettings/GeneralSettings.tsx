import Spinner from 'components/Spinner';
import CustomDomainSettings from 'container/CustomDomainSettings';
import { useGetTenantLicense } from 'hooks/useGetTenantLicense';
import { AuthZGuardContent } from 'lib/authz/components/AuthZGuard/AuthZGuardContent';
import { DeploymentHostListPermission } from 'lib/authz/hooks/useAuthZ/permissions/deployment-host.permissions';
import { buildLicenseReadPermission } from 'lib/authz/hooks/useAuthZ/permissions/license.permissions';
import { useAppContext } from 'providers/App/App';

import EmailUsCard from './EmailUsCard/EmailUsCard';
import LicenseKeyRow from './LicenseKeyRow/LicenseKeyRow';
import LicenseRowDismissibleCallout from './LicenseKeyRow/LicenseRowDismissibleCallout/LicenseRowDismissibleCallout';
import RetentionControls from './RetentionControls/RetentionControls';

import './GeneralSettings.styles.scss';

function GeneralSettings(): JSX.Element {
	const { activeLicense } = useAppContext();
	const { isCloudUser } = useGetTenantLicense();

	return (
		<div className="general-settings-page">
			<div className="general-settings-header">
				<span className="general-settings-title">Workspace</span>
				<span className="general-settings-subtitle">
					Manage your workspace settings.
				</span>
			</div>

			{(isCloudUser || activeLicense) && (
				<div className="custom-domain-card">
					{isCloudUser && (
						<AuthZGuardContent
							fallbackOnLoading={<Spinner height="96px" />}
							checks={[DeploymentHostListPermission]}
						>
							<CustomDomainSettings />
						</AuthZGuardContent>
					)}
					{isCloudUser && activeLicense && (
						<div className="custom-domain-card-divider" />
					)}
					{activeLicense && (
						<AuthZGuardContent
							checks={[buildLicenseReadPermission(activeLicense.id)]}
						>
							<>
								<LicenseKeyRow />
								<LicenseRowDismissibleCallout />
							</>
						</AuthZGuardContent>
					)}
				</div>
			)}

			<RetentionControls />

			{isCloudUser && <EmailUsCard />}
		</div>
	);
}

export default GeneralSettings;
