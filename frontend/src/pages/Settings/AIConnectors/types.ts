import type { TOOL_POLICY_FILTERS } from './constants';
import type { AIConnectorUpdateAction } from './events';

export type ToolPolicyFilter = (typeof TOOL_POLICY_FILTERS)[number];

export interface ConnectionUpdateAnalytics {
	action: AIConnectorUpdateAction;
	attributes?: Record<string, string>;
}
