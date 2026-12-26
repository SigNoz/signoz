import { Typography } from '@signozhq/ui/typography';
import logEvent from 'api/common/logEvent';
import cx from 'classnames';
import { MarkdownRenderer } from 'components/MarkdownRenderer/MarkdownRenderer';

import './IntegrationDetailContentTabs.styles.scss';

interface ConfigurationProps {
	configuration: Array<{ title: string; instructions: string }>;
	integrationId: string;
	selectedStep: number;
	onSelectStep: (index: number) => void;
}

function Configure(props: ConfigurationProps): JSX.Element {
	// TODO Mardown renderer support once instructions are ready
	const { configuration, integrationId, selectedStep, onSelectStep } = props;

	const handleMenuClick = (index: number, config: any): void => {
		onSelectStep(index);
		logEvent('Integrations Detail Page: Configure tab', {
			sectionName: config?.title,
			integrationId,
		});
	};

	const markdownDetailsForTracking = {
		trackingTitle: `Integrations Detail Page: Copy button`,
		sectionName: configuration[selectedStep].title,
		integrationId,
	};

	return (
		<div className="integration-detail-configure">
			<div className="configure-menu">
				{configuration.map((config, index) => (
					<button
						key={config.title}
						type="button"
						data-testid="integration-configure-step"
						aria-current={selectedStep === index ? 'step' : undefined}
						className={cx('configure-menu-item', {
							active: selectedStep === index,
						})}
						onClick={(): void => handleMenuClick(index, config)}
					>
						<span className="configure-text">
							<Typography
								variant="paragraph"
								size="base"
								weight="regular"
								color="inherit"
								as="span"
								textOverflow="wrap"
							>
								{config.title}
							</Typography>
						</span>
					</button>
				))}
			</div>
			<div className="markdown-container">
				<MarkdownRenderer
					variables={{}}
					markdownContent={configuration[selectedStep].instructions}
					elementDetails={markdownDetailsForTracking}
					trackCopyAction
				/>
			</div>
		</div>
	);
}

export default Configure;
