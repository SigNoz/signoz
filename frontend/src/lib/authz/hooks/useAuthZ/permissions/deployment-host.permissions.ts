import { buildPermission } from '../utils';

export const DeploymentHostListPermission = buildPermission(
	'list',
	'deployment-host:*',
);
export const DeploymentHostUpdatePermission = buildPermission(
	'update',
	'deployment-host:*',
);
