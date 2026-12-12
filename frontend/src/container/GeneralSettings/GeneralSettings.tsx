import CustomDomainSettings from 'container/CustomDomainSettings';
import { useGetTenantLicense } from 'hooks/useGetTenantLicense';
import { AuthZGuardContent } from 'lib/authz/components/AuthZGuard/AuthZGuardContent';
import { buildLicenseReadPermission } from 'lib/authz/hooks/useAuthZ/permissions/license.permissions';
import { useAppContext } from 'providers/App/App';
import { USER_ROLES } from 'types/roles';

import EmailUsCard from './EmailUsCard/EmailUsCard';
import LicenseKeyRow from './LicenseKeyRow/LicenseKeyRow';
import LicenseRowDismissibleCallout from './LicenseKeyRow/LicenseRowDismissibleCallout/LicenseRowDismissibleCallout';
import RetentionControls from './RetentionControls/RetentionControls';

import './GeneralSettings.styles.scss';

function GeneralSettings(): JSX.Element {
	const { user, activeLicense } = useAppContext();
	const { isCloudUser } = useGetTenantLicense();

	const isAdmin = user.role === USER_ROLES.ADMIN;
	const showCustomDomainSettings = isCloudUser && isAdmin;

	return (
		<div className="general-settings-page">
			<div className="general-settings-header">
				<span className="general-settings-title">Workspace</span>
				<span className="general-settings-subtitle">
					Manage your workspace settings.
				</span>
			</div>

			{(showCustomDomainSettings || activeLicense) && (
				<div className="custom-domain-card">
					{showCustomDomainSettings && <CustomDomainSettings />}
					{showCustomDomainSettings && activeLicense && (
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
