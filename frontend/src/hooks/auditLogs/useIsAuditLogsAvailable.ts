import { useGetTenantLicense } from 'hooks/useGetTenantLicense';

export const useIsAuditLogsAvailable = (): boolean => {
	const { isCloudUser, isEnterpriseSelfHostedUser } = useGetTenantLicense();
	return isCloudUser || isEnterpriseSelfHostedUser;
};
