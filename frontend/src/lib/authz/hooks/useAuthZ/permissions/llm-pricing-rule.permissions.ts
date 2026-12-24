import { BrandedPermission } from '../types';
import { buildPermission } from '../utils';

export const LLMPricingRuleListPermission = buildPermission(
	'list',
	'llm-pricing-rule:*',
);

// The backend has no create verb: a new rule is an update on the wildcard.
export const LLMPricingRuleCreatePermission = buildPermission(
	'update',
	'llm-pricing-rule:*',
);

export const buildLLMPricingRuleUpdatePermission = (
	ruleId: string,
): BrandedPermission => buildPermission('update', `llm-pricing-rule:${ruleId}`);

export const buildLLMPricingRuleDeletePermission = (
	ruleId: string,
): BrandedPermission => buildPermission('delete', `llm-pricing-rule:${ruleId}`);
