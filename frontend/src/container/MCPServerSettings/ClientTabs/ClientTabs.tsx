import { useMemo } from 'react';
import { Button } from '@signozhq/ui/button';
import { Tabs } from '@signozhq/ui/tabs';
import LearnMore from 'components/LearnMore/LearnMore';
import { Download } from '@signozhq/icons';
import { openInNewTab } from 'utils/navigation';
import CopyIconButton from '../CopyIconButton';
import { MCP_CLIENTS } from '../clients';

import './ClientTabs.styles.scss';

const ENDPOINT_PLACEHOLDER = 'https://mcp.<region>.signoz.cloud/mcp';
const ENTER_REGION_FIRST = 'Enter your Cloud region first';

interface ClientTabsProps {
	endpoint: string;
	activeTab: string;
	onTabChange: (key: string) => void;
	onCopySnippet: (clientKey: string, snippet: string) => void;
	onInstallClick: (clientKey: string) => void;
	onDocsLinkClick: (target: string) => void;
}

function ClientTabs({
	endpoint,
	activeTab,
	onTabChange,
	onCopySnippet,
	onInstallClick,
	onDocsLinkClick,
}: ClientTabsProps): JSX.Element {
	const items = useMemo(
		() =>
			MCP_CLIENTS.map((client) => {
				const url = endpoint || ENDPOINT_PLACEHOLDER;
				const snippet = client.snippet?.(url) ?? url;
				const installHref = endpoint && client.installUrl?.(endpoint);

				return {
					key: client.key,
					label: client.label,
					children: (
						<div className="mcp-client-tabs__snippet-wrapper">
							<div className="mcp-client-tabs__endpoint-value mcp-client-tabs__snippet">
								<pre
									className="mcp-client-tabs__snippet-pre"
									data-testid={`mcp-client-snippet-${client.key}`}
								>
									{snippet}
								</pre>
								<CopyIconButton
									testId={`mcp-copy-${client.key}`}
									ariaLabel={
										client.snippet ? `Copy ${client.label} config` : 'Copy MCP endpoint'
									}
									disabled={!endpoint}
									disabledTooltip={ENTER_REGION_FIRST}
									onCopy={(): void => onCopySnippet(client.key, snippet)}
								/>
							</div>

							{client.installUrl ? (
								<div className="mcp-client-tabs__install-row">
									<Button
										testId={`mcp-install-${client.key}`}
										size="md"
										variant="solid"
										color="primary"
										prefix={<Download size={14} />}
										disabled={!installHref}
										disabledTooltip={ENTER_REGION_FIRST}
										onClick={(): void => {
											if (installHref) {
												onInstallClick(client.key);
												openInNewTab(installHref);
											}
										}}
									>
										Add to {client.label}
									</Button>
									<span className="mcp-client-tabs__helper-text">
										{client.instructions}
									</span>
								</div>
							) : (
								<p
									className="mcp-client-tabs__instructions"
									data-testid={`mcp-client-instructions-${client.key}`}
								>
									{client.instructions}
								</p>
							)}

							<LearnMore
								text={`${client.label} setup docs`}
								url={client.docsUrl}
								onClick={(): void => onDocsLinkClick(`client-${client.key}`)}
							/>
						</div>
					),
				};
			}),
		[endpoint, onCopySnippet, onInstallClick, onDocsLinkClick],
	);

	return (
		<Tabs
			testId="mcp-clients"
			variant="primary"
			orientation="horizontal"
			alignment="start"
			value={activeTab}
			onChange={onTabChange}
			noTabContentPadding
			items={items}
		/>
	);
}

export default ClientTabs;
