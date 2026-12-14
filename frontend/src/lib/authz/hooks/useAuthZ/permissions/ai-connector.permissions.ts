import { BrandedPermission } from '../types';
import { buildPermission } from '../utils';

export const AIConnectorListPermission = buildPermission(
	'list',
	'ai-connector:*',
);

export const AIConnectorCreatePermission = buildPermission(
	'create',
	'ai-connector:*',
);

export const buildAIConnectorReadPermission = (
	connectionId: string,
): BrandedPermission => buildPermission('read', `ai-connector:${connectionId}`);

export const buildAIConnectorUpdatePermission = (
	connectionId: string,
): BrandedPermission =>
	buildPermission('update', `ai-connector:${connectionId}`);

export const buildAIConnectorDeletePermission = (
	connectionId: string,
): BrandedPermission =>
	buildPermission('delete', `ai-connector:${connectionId}`);
