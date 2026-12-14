import { ToggleGroup } from '@signozhq/ui/toggle-group';
import {
	ConnectorToolPolicyDTO,
	type ConnectorToolSummaryResponseDTO,
} from '@signozhq/noz-client';

import { useConnectionUpdateLock } from 'pages/Settings/AIConnectors/hooks/useConnectionUpdateLock';
import { useIsConnectorUpdating } from 'pages/Settings/AIConnectors/hooks/useIsConnectorUpdating';

interface ToolPolicyToggleProps {
	tool: ConnectorToolSummaryResponseDTO;
	connectionId: string;
	onUpdateSinglePolicy: (
		toolName: string,
		policy: ConnectorToolPolicyDTO,
	) => void;
}

// Reads the update state itself: the table skips re-rendering rows whose data is unchanged.
export default function ToolPolicyToggle({
	tool,
	connectionId,
	onUpdateSinglePolicy,
}: ToolPolicyToggleProps): JSX.Element {
	const isUpdating = useIsConnectorUpdating();
	const updateLock = useConnectionUpdateLock(connectionId);

	return (
		<ToggleGroup
			type="single"
			variant="outlined"
			color="secondary"
			size="sm"
			value={tool.effectivePolicy}
			disabled={updateLock.disabled || isUpdating}
			disabledTooltip={
				updateLock.disabled ? updateLock.disabledTooltip : 'Updating tool policy'
			}
			testId={`tool-policy-group-${tool.toolName}`}
			items={[
				{
					value: ConnectorToolPolicyDTO.auto,
					label: 'Auto',
					testId: `tool-policy-${tool.toolName}-auto`,
				},
				{
					value: ConnectorToolPolicyDTO.ask,
					label: 'Ask',
					testId: `tool-policy-${tool.toolName}-ask`,
				},
				{
					value: ConnectorToolPolicyDTO.off,
					label: 'Off',
					testId: `tool-policy-${tool.toolName}-off`,
				},
			]}
			onChange={(next): void => {
				if (next && next !== tool.effectivePolicy) {
					onUpdateSinglePolicy(tool.toolName, next as ConnectorToolPolicyDTO);
				}
			}}
		/>
	);
}
