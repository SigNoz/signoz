import { useMemo } from 'react';
import { Ellipsis } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { type LlmpricingruletypesLLMPricingRuleDTO } from 'api/generated/services/sigNoz.schemas';
import AuthZDropdown from 'lib/authz/components/AuthZDropdown/AuthZDropdown';
import type { AuthZDropdownItemType } from 'lib/authz/components/AuthZDropdown/types';
import {
	buildLLMPricingRuleDeletePermission,
	buildLLMPricingRuleUpdatePermission,
} from 'lib/authz/hooks/useAuthZ/permissions/llm-pricing-rule.permissions';

interface ModelCostActionsMenuProps {
	rule: LlmpricingruletypesLLMPricingRuleDTO;
	onEdit: (rule: LlmpricingruletypesLLMPricingRuleDTO) => void;
	onDelete: (rule: LlmpricingruletypesLLMPricingRuleDTO) => void;
}

// Per-row kebab menu for the model-costs table: Edit + Delete.
function ModelCostActionsMenu({
	rule,
	onEdit,
	onDelete,
}: ModelCostActionsMenuProps): JSX.Element {
	const menuItems = useMemo<AuthZDropdownItemType[]>(
		() => [
			{
				type: 'item',
				value: 'edit',
				label: 'Edit',
				checks: [buildLLMPricingRuleUpdatePermission(rule.id)],
				onClick: (): void => onEdit(rule),
			},
			{
				type: 'item',
				value: 'delete',
				label: 'Delete',
				danger: true,
				checks: [buildLLMPricingRuleDeletePermission(rule.id)],
				onClick: (): void => onDelete(rule),
			},
		],
		[onEdit, onDelete, rule],
	);

	return (
		<AuthZDropdown items={menuItems} nativeButton align="end" side="bottom">
			<Button
				variant="ghost"
				color="secondary"
				size="sm"
				icon
				aria-label="Model cost actions"
				testId={`model-cost-actions-${rule.id}`}
			>
				<Ellipsis size={16} />
			</Button>
		</AuthZDropdown>
	);
}

export default ModelCostActionsMenu;
