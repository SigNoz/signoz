/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { CloudintegrationtypesGCPConnectionMethodDTO } from 'api/generated/services/sigNoz.schemas';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import {
	canConnect,
	canDelete,
	canUpdate,
	clickWhenEnabled,
	type CloudIntegrationArgs,
	connectAwsAccount,
	connectAzureAccount,
	connectGcpAccount,
	expectToast,
	generateGcpAgentCommand,
	offersAccountActions,
	openConnectFlow,
	openEditAccount,
	openGcpAgentSetup,
	showsServices,
	untilLoaded,
	updateAwsAccount,
	updateGcpProjects,
	updateTaggedAccount,
} from '../CloudIntegration.stories.mocks';

interface PlayContext {
	canvasElement: HTMLElement;
	args: CloudIntegrationArgs;
}

const blurActiveElement = (): void => {
	if (document.activeElement instanceof HTMLElement) {
		document.activeElement.blur();
	}
};

export const openDataCollected = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!showsServices(args)) {
		return;
	}
	const canvas = within(canvasElement);

	await userEvent.click(
		await canvas.findByText(/^data collected$/i, undefined, untilLoaded),
	);
	await canvas.findByRole(
		'tab',
		{ name: 'Data Collected', selected: true },
		untilLoaded,
	);
};

export const openAwsConnectForm = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!canConnect(args)) {
		return;
	}
	await openConnectFlow(canvasElement);
	if (args.provider !== 'aws') {
		return;
	}
	await screen.findByText(
		'Which regions do you want to monitor?',
		undefined,
		untilLoaded,
	);
};

export const openConnectDialog = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!canConnect(args)) {
		return;
	}
	await openConnectFlow(canvasElement);
	await screen.findByRole('dialog', undefined, untilLoaded);
};

export const openGcpConnectTooltips = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!canConnect(args)) {
		return;
	}
	await openConnectFlow(canvasElement);
	if (args.provider !== 'gcp') {
		return;
	}
	await screen.findByTestId('gcp-ingestion-key-input', undefined, untilLoaded);
};

export const openGcpRegionDropdown = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!canConnect(args)) {
		return;
	}
	await openConnectFlow(canvasElement);
	if (args.provider !== 'gcp') {
		return;
	}
	await userEvent.click(
		await screen.findByTestId(
			'gcp-deployment-region-select',
			undefined,
			untilLoaded,
		),
	);
	await screen.findByRole('listbox');
};

export const openAccountSelect = async ({
	args,
}: PlayContext): Promise<void> => {
	if (!offersAccountActions(args)) {
		return;
	}
	await userEvent.click(
		await screen.findByRole('combobox', { name: 'Cloud account' }, untilLoaded),
	);
	await screen.findByRole('listbox');
};

export const openAccountSettings = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!offersAccountActions(args)) {
		return;
	}
	await openEditAccount(canvasElement);
	blurActiveElement();
};

export const openDisconnectConfirm = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!offersAccountActions(args) || !canDelete(args)) {
		return;
	}
	await openEditAccount(canvasElement);
	await clickWhenEnabled(
		await screen.findByTestId(
			'cloud-disconnect-account-btn',
			undefined,
			untilLoaded,
		),
	);
	await screen.findByTestId(
		'cloud-remove-account-confirm',
		undefined,
		untilLoaded,
	);
	blurActiveElement();
};

export const openGcpAgentAccountSettings = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!offersAccountActions(args)) {
		return;
	}
	await openEditAccount(canvasElement);
	if (
		args.provider !== 'gcp' ||
		args.gcpConnectionMethod !== CloudintegrationtypesGCPConnectionMethodDTO.agent
	) {
		return;
	}
	await screen.findByTestId(
		'gcp-agent-monitored-projects',
		undefined,
		untilLoaded,
	);
};

export const openGcpAgentDisconnect = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!offersAccountActions(args) || !canDelete(args)) {
		return;
	}
	await openEditAccount(canvasElement);
	await clickWhenEnabled(
		await screen.findByTestId(
			'cloud-disconnect-account-btn',
			undefined,
			untilLoaded,
		),
	);
	if (
		args.provider !== 'gcp' ||
		args.gcpConnectionMethod !== CloudintegrationtypesGCPConnectionMethodDTO.agent
	) {
		return;
	}
	await screen.findByText(
		/signoz-integration-bootstrap Infrastructure/i,
		undefined,
		untilLoaded,
	);
};

export const connectAwsAndExpectToast = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!canConnect(args) || args.provider !== 'aws') {
		return;
	}
	await connectAwsAccount(canvasElement);
	if (args.accountCreate === 'success') {
		await expectToast(/aws account connected successfully/i);
	}
	if (args.accountCreate === 'error') {
		await expectToast(/failed to create account connection/i);
	}
};

export const connectAzureAndExpectToast = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!canConnect(args) || args.provider !== 'azure') {
		return;
	}
	await connectAzureAccount(canvasElement);
	if (args.accountCreate === 'success') {
		await expectToast(/azure account connected successfully/i);
	}
	if (args.accountCreate === 'error') {
		await expectToast(/failed to create account connection/i);
	}
};

export const connectGcpAndExpectToast = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!canConnect(args) || args.provider !== 'gcp') {
		return;
	}
	await connectGcpAccount(canvasElement);
	if (args.accountCreate === 'success') {
		await expectToast(/gcp account connected successfully/i);
	}
};

/**
 * After Generate the drawer shows what the poll answered: the setup command
 * while it waits, Check Again once it fails.
 */
const expectAgentOutcome = async (
	provider: 'aws' | 'azure' | 'gcp',
	args: CloudIntegrationArgs,
): Promise<void> => {
	if (args.accountCreate !== 'success') {
		return;
	}
	if (args.newAccountCheckIn === 'pending') {
		await screen.findByTestId(
			`${provider}-agent-command`,
			undefined,
			untilLoaded,
		);
	}
	if (args.newAccountCheckIn === 'error') {
		await screen.findByTestId(
			provider === 'gcp'
				? 'gcp-agent-connection-error'
				: `${provider}-check-connection-btn`,
			undefined,
			untilLoaded,
		);
	}
	if (args.newAccountCheckIn === 'checked-in' && provider === 'gcp') {
		await expectToast(/gcp account connected successfully/i);
	}
};

export const generateAwsAgentCommand = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!canConnect(args) || args.provider !== 'aws') {
		return;
	}
	await connectAwsAccount(canvasElement);
	await expectAgentOutcome('aws', args);
};

export const generateAzureAgentCommand = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!canConnect(args) || args.provider !== 'azure') {
		return;
	}
	await connectAzureAccount(canvasElement);
	await expectAgentOutcome('azure', args);
};

export const generateGcpAgentSetupCommand = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!canConnect(args) || args.provider !== 'gcp') {
		return;
	}
	await generateGcpAgentCommand(canvasElement);
	await expectAgentOutcome('gcp', args);
};

export const openGcpAgentConnection = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!canConnect(args) || args.provider !== 'gcp') {
		return;
	}
	await openGcpAgentSetup(canvasElement);
};

export const copyGcpIngestionKey = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!canConnect(args) || args.provider !== 'gcp') {
		return;
	}
	await openConnectFlow(canvasElement);
	await userEvent.click(
		await screen.findByRole(
			'button',
			{ name: /copy ingestion key/i },
			untilLoaded,
		),
	);
	await expectToast(/ingestion key copied to clipboard/i);
};

const expectAccountUpdateToast = async (
	args: CloudIntegrationArgs,
): Promise<void> => {
	if (args.accountUpdate === 'success') {
		await expectToast(/account settings updated successfully/i);
	}
	if (args.accountUpdate === 'error') {
		await expectToast(/failed to update account settings/i);
	}
};

export const updateAwsRegions = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (
		!offersAccountActions(args) ||
		!canUpdate(args) ||
		args.provider !== 'aws'
	) {
		return;
	}
	await updateAwsAccount(canvasElement);
	await expectAccountUpdateToast(args);
};

export const updateAzureResourceGroups = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (
		!offersAccountActions(args) ||
		!canUpdate(args) ||
		args.provider !== 'azure'
	) {
		return;
	}
	await updateTaggedAccount(canvasElement, 'extra-rg');
	await expectAccountUpdateToast(args);
};

export const updateGcpProjectIds = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (
		!offersAccountActions(args) ||
		!canUpdate(args) ||
		args.provider !== 'gcp' ||
		args.gcpConnectionMethod === CloudintegrationtypesGCPConnectionMethodDTO.agent
	) {
		return;
	}
	await updateGcpProjects(canvasElement, 'extra-project');
	await expectAccountUpdateToast(args);
};

export const saveServiceConfig = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (
		!offersAccountActions(args) ||
		!showsServices(args) ||
		!canUpdate(args) ||
		args.enabledServices === 0
	) {
		return;
	}
	const canvas = within(canvasElement);
	const [firstSwitch] = await canvas.findAllByRole(
		'switch',
		undefined,
		untilLoaded,
	);

	await userEvent.click(firstSwitch);
	await clickWhenEnabled(
		await canvas.findByRole('button', { name: /^save$/i }, untilLoaded),
	);
	if (args.serviceUpdate === 'error') {
		await expectToast(/failed to update service config/i);
	}
};

/**
 * Cancel closes the drawer outright until the setup command exists, so the play
 * waits for the command before it asks to leave.
 */
const confirmClosingPendingSetup = async (
	provider: 'aws' | 'azure' | 'gcp',
	args: CloudIntegrationArgs,
): Promise<void> => {
	if (
		args.accountCreate !== 'success' ||
		args.newAccountCheckIn === 'checked-in'
	) {
		return;
	}
	const command = await screen.findByTestId(
		`${provider}-agent-command`,
		undefined,
		untilLoaded,
	);

	await userEvent.keyboard('{Escape}');
	await userEvent.click(
		await screen.findByTestId(
			`${provider}-continue-setup-btn`,
			undefined,
			untilLoaded,
		),
	);
	await waitFor(() =>
		expect(
			screen.queryByTestId(`${provider}-continue-setup-btn`),
		).not.toBeInTheDocument(),
	);
	await expect(command).toBeInTheDocument();

	await userEvent.click(
		await screen.findByTestId(`${provider}-cancel-btn`, undefined, untilLoaded),
	);
	await screen.findByTestId(
		`${provider}-close-setup-btn`,
		undefined,
		untilLoaded,
	);
};

export const closePendingAwsSetup = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!canConnect(args) || args.provider !== 'aws') {
		return;
	}
	await connectAwsAccount(canvasElement);
	await confirmClosingPendingSetup('aws', args);
};

export const closePendingAzureSetup = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!canConnect(args) || args.provider !== 'azure') {
		return;
	}
	await connectAzureAccount(canvasElement);
	await confirmClosingPendingSetup('azure', args);
};

export const closePendingGcpSetup = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!canConnect(args) || args.provider !== 'gcp') {
		return;
	}
	await generateGcpAgentCommand(canvasElement);
	await confirmClosingPendingSetup('gcp', args);
};
