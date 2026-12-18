import type { Meta, StoryObj } from '@storybook/react-vite';
import { CloudintegrationtypesGCPConnectionMethodDTO } from 'api/generated/services/sigNoz.schemas';
import ROUTES from 'constants/routes';
import { renderAtRoute } from '@/storybook/renderAtRoute';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import { cloudIntegrationMocks } from './CloudIntegration.stories.mocks';
import {
	closePendingAwsSetup,
	closePendingAzureSetup,
	closePendingGcpSetup,
	connectAwsAndExpectToast,
	connectAzureAndExpectToast,
	connectGcpAndExpectToast,
	copyGcpIngestionKey,
	generateAwsAgentCommand,
	generateAzureAgentCommand,
	generateGcpAgentSetupCommand,
	openAccountSelect,
	openAccountSettings,
	openAwsConnectForm,
	openConnectDialog,
	openDataCollected,
	openDisconnectConfirm,
	openGcpAgentAccountSettings,
	openGcpAgentConnection,
	openGcpAgentDisconnect,
	openGcpConnectTooltips,
	openGcpRegionDropdown,
	saveServiceConfig,
	updateAwsRegions,
	updateAzureResourceGroups,
	updateGcpProjectIds,
} from './__story_mockdata__/cloudIntegration.play';

import IntegrationsDetailsPage from '../../index';

type CloudIntegrationArgs = PageStoryArgs<typeof cloudIntegrationMocks>;

const pageStory = storyMocks(cloudIntegrationMocks, { layout: 'app' });

/**
 * A cloud provider account: the credential flow, the services it can collect from,
 * and which of them are enabled. Gated on authz permissions.
 *
 * Route: `/integrations/:provider`.
 */
const meta = {
	title: 'Pages/Integrations/Cloud Account/Overview',
	tags: ['authz', 'play'],
	component: IntegrationsDetailsPage,
	// `aws`, `azure` and `gcp` are integration ids like any other, and the detail
	// page renders the cloud page instead of the built-in one for those three, so
	// the story runs on the detail route and its `route` picks the provider.
	render: renderAtRoute(ROUTES.INTEGRATIONS_DETAIL, IntegrationsDetailsPage),
	...pageStory,
	// The built-in-integration lookup is expected to 404 for a cloud provider.
	parameters: { ...pageStory.parameters, allowConsoleErrors: true },
} satisfies Meta<CloudIntegrationArgs>;

export default meta;

type Story = StoryObj<CloudIntegrationArgs>;

/**
 * An AWS account SigNoz collects from: the services it can watch split by
 * whether a signal is switched on, and the first enabled one open on its
 * collection switches, its dashboards and what it collects.
 */
export const Default: Story = {};

/**
 * The page before any account is connected, which is what the Integrations list
 * opens for a provider: the catalogue is browsable, the switches are not.
 */
export const NoAccountConnected: Story = {
	args: { accounts: 0 },
};

/** An account whose services are all still off. */
export const NothingEnabled: Story = {
	args: { enabledServices: 0 },
};

/** The Azure catalogue, which is the same page over a subscription. */
export const MicrosoftAzure: Story = {
	args: { provider: 'azure' },
};

/** The GCP catalogue, which is the same page over a project. */
export const GoogleCloudPlatform: Story = {
	args: { provider: 'gcp' },
};

/** The page while the account list is loading, the account picker a skeleton. */
export const Loading: Story = {
	args: { dataState: 'loading' },
};

/** The account picker open over two connected accounts. */
export const AccountSelectOpen: Story = {
	args: { accounts: 2 },
	play: openAccountSelect,
};

/** Every log attribute and metric a service collects, as the agent names them. */
export const DataCollected: Story = {
	play: openDataCollected,
};

/** The regions and buckets a new AWS account is connected over. */
export const ConnectAccount: Story = {
	args: { accounts: 0 },
	play: openAwsConnectForm,
};

/** Azure's connect dialog, which the AWS regions form does not open. */
export const AzureConnectAccount: Story = {
	args: { provider: 'azure', accounts: 0 },
	play: openConnectDialog,
};

/** The regions an already-connected account collects from. */
export const EditAccount: Story = {
	play: openAccountSettings,
};

/** The resource groups an already-connected Azure subscription collects from. */
export const AzureEditAccount: Story = {
	args: { provider: 'azure' },
	play: openAccountSettings,
};

/** The projects an already-connected GCP account collects from. */
export const GcpEditAccount: Story = {
	args: { provider: 'gcp' },
	play: openAccountSettings,
};

/**
 * Disconnecting an account, which asks first and names what is removed from the
 * cloud account and what is left to delete by hand.
 */
export const DisconnectConfirm: Story = {
	play: openDisconnectConfirm,
};

/**
 * The GCP connect flow with the catalogue behind it: the help beside every field
 * the drawer asks for, and the dashboard card on the service underneath saying
 * why it cannot be opened.
 */
export const Tooltips: Story = {
	args: { tooltipsOpen: true, provider: 'gcp', accounts: 0 },
	play: openGcpConnectTooltips,
};

/**
 * The Data Collected tab of a GCP service, where the Metrics heading explains
 * that the list is what the collector config suggests rather than what arrives.
 * The tabs unmount each other, so this is the one tooltip the Overview tab
 * cannot show alongside its own.
 */
export const TooltipsInDataCollected: Story = {
	args: { tooltipsOpen: true, provider: 'gcp' },
	play: openDataCollected,
};

/**
 * Connecting an AWS account: region and monitored regions picked, the setup
 * command generated, and the first poll finds the account connected. Set Account
 * connection to `error` for the failure toast.
 */
export const AwsAccountConnectedToast: Story = {
	args: { accounts: 0 },
	play: connectAwsAndExpectToast,
};

/** The AWS connect flow when the account cannot be created. */
export const AwsAccountConnectionErrorToast: Story = {
	args: { accounts: 0, accountCreate: 'error' },
	play: connectAwsAndExpectToast,
};

/** Connecting an Azure subscription through the generated setup command. */
export const AzureAccountConnectedToast: Story = {
	args: { provider: 'azure', accounts: 0 },
	play: connectAzureAndExpectToast,
};

/** The Azure connect flow when the account cannot be created. */
export const AzureAccountConnectionErrorToast: Story = {
	args: { provider: 'azure', accounts: 0, accountCreate: 'error' },
	play: connectAzureAndExpectToast,
};

/**
 * The AWS setup command, with the drawer waiting for the account to connect.
 * Set New account check-in to `checked-in` or `error` to see it connect or fail.
 */
export const AwsAgentCommand: Story = {
	args: { accounts: 0, newAccountCheckIn: 'pending' },
	play: generateAwsAgentCommand,
};

/**
 * The connection poll fails, so the drawer reports it could not connect and
 * offers Check Again.
 */
export const AwsAgentConnectionError: Story = {
	args: { accounts: 0, newAccountCheckIn: 'error' },
	play: generateAwsAgentCommand,
};

/**
 * Leaving the drawer while the agent has not connected yet, which asks first
 * because closing means starting the installation again.
 */
export const AwsAgentCloseConfirm: Story = {
	args: { accounts: 0, newAccountCheckIn: 'pending' },
	play: closePendingAwsSetup,
};

/**
 * The Azure setup command, with the drawer waiting for the subscription to
 * connect. Set New account check-in to `checked-in` or `error` to see it connect
 * or fail.
 */
export const AzureAgentCommand: Story = {
	args: { provider: 'azure', accounts: 0, newAccountCheckIn: 'pending' },
	play: generateAzureAgentCommand,
};

/**
 * The connection poll fails, so the drawer reports it could not connect and
 * offers Check Again.
 */
export const AzureAgentConnectionError: Story = {
	args: { provider: 'azure', accounts: 0, newAccountCheckIn: 'error' },
	play: generateAzureAgentCommand,
};

/**
 * Leaving the drawer while the agent has not connected yet, which asks first
 * because closing means starting the installation again.
 */
export const AzureAgentCloseConfirm: Story = {
	args: { provider: 'azure', accounts: 0, newAccountCheckIn: 'pending' },
	play: closePendingAzureSetup,
};

/**
 * Connecting a GCP account manually: the account is created and the story's
 * check-in stands in for the agent. A failure at either step shows inline in the
 * drawer rather than as a toast.
 */
export const GcpAccountConnectedToast: Story = {
	args: { provider: 'gcp', accounts: 0 },
	play: connectGcpAndExpectToast,
};

/** Interaction: the deployment region menu of the GCP setup drawer. */
export const GcpRegionOpen: Story = {
	args: { provider: 'gcp', accounts: 0 },
	play: openGcpRegionDropdown,
};

/**
 * The GCP connect drawer on its agent connection method: only the deployment
 * project, region and credentials, since the agent monitors the project it is
 * deployed in.
 */
export const GcpAgentSetup: Story = {
	args: { provider: 'gcp', accounts: 0 },
	play: openGcpAgentConnection,
};

/**
 * The setup command the agent connection generates, with the drawer waiting for
 * the agent to check in. Set New account check-in to
 * `checked-in` or `error` to see it connect or fail.
 */
export const GcpAgentCommand: Story = {
	args: { provider: 'gcp', accounts: 0, newAccountCheckIn: 'pending' },
	play: generateGcpAgentSetupCommand,
};

/** The agent checks in on the first poll, so the drawer closes with a toast. */
export const GcpAgentConnectedToast: Story = {
	args: { provider: 'gcp', accounts: 0, newAccountCheckIn: 'checked-in' },
	play: generateGcpAgentSetupCommand,
};

/**
 * The connection poll fails, so the drawer reports it could not connect and
 * offers Check Again.
 */
export const GcpAgentConnectionError: Story = {
	args: { provider: 'gcp', accounts: 0, newAccountCheckIn: 'error' },
	play: generateGcpAgentSetupCommand,
};

/**
 * Leaving the drawer while the agent has not connected yet, which asks first
 * because closing means starting the installation again.
 */
export const GcpAgentCloseConfirm: Story = {
	args: { provider: 'gcp', accounts: 0, newAccountCheckIn: 'pending' },
	play: closePendingGcpSetup,
};

/**
 * The settings of a GCP account connected through the agent: read-only, since
 * the backend rejects updates to agent accounts.
 */
export const GcpAgentAccountSettings: Story = {
	args: {
		provider: 'gcp',
		gcpConnectionMethod: CloudintegrationtypesGCPConnectionMethodDTO.agent,
	},
	play: openGcpAgentAccountSettings,
};

/** Disconnecting an agent account, which names what is left to clean up. */
export const GcpAgentDisconnect: Story = {
	args: {
		provider: 'gcp',
		gcpConnectionMethod: CloudintegrationtypesGCPConnectionMethodDTO.agent,
	},
	play: openGcpAgentDisconnect,
};

/**
 * Saving the regions of a connected AWS account. Set Account settings update
 * to `error` for the failure toast.
 */
export const AwsAccountSettingsUpdatedToast: Story = {
	play: updateAwsRegions,
};

/** The AWS settings drawer when the update is rejected. */
export const AwsAccountSettingsUpdateErrorToast: Story = {
	args: { accountUpdate: 'error' },
	play: updateAwsRegions,
};

/** Adding a resource group to a connected Azure subscription. */
export const AzureAccountSettingsUpdatedToast: Story = {
	args: { provider: 'azure' },
	play: updateAzureResourceGroups,
};

/** The Azure settings drawer when the update is rejected. */
export const AzureAccountSettingsUpdateErrorToast: Story = {
	args: { provider: 'azure', accountUpdate: 'error' },
	play: updateAzureResourceGroups,
};

/** Adding a project to a connected GCP account. */
export const GcpAccountSettingsUpdatedToast: Story = {
	args: { provider: 'gcp' },
	play: updateGcpProjectIds,
};

/** The GCP settings drawer when the update is rejected. */
export const GcpAccountSettingsUpdateErrorToast: Story = {
	args: { provider: 'gcp', accountUpdate: 'error' },
	play: updateGcpProjectIds,
};

/**
 * Saving a service's collection switches. The page opens on the first enabled
 * service; flipping a switch brings up Save, and Service config update picks
 * how the PUT answers.
 */
export const ServiceConfigUpdateErrorToast: Story = {
	args: { serviceUpdate: 'error' },
	play: saveServiceConfig,
};

/**
 * Copying a backend-provided credential in the GCP connect drawer, which raises
 * a toast naming the field.
 */
export const GcpCredentialCopiedToast: Story = {
	args: { provider: 'gcp', accounts: 0 },
	play: copyGcpIngestionKey,
};
