import { BrandedPermission } from '../types';
import { buildPermission } from '../utils';

export const CloudIntegrationListPermission = buildPermission(
	'list',
	'cloud-integration:*',
);

export const CloudIntegrationCreatePermission = buildPermission(
	'create',
	'cloud-integration:*',
);

export const buildCloudIntegrationReadPermission = (
	accountId: string,
): BrandedPermission =>
	buildPermission('read', `cloud-integration:${accountId}`);

export const buildCloudIntegrationUpdatePermission = (
	accountId: string,
): BrandedPermission =>
	buildPermission('update', `cloud-integration:${accountId}`);

export const buildCloudIntegrationDeletePermission = (
	accountId: string,
): BrandedPermission =>
	buildPermission('delete', `cloud-integration:${accountId}`);
