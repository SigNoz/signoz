import { useState } from 'react';
import { CircleAlert } from '@signozhq/icons';
import { Callout } from '@signozhq/ui/callout';
import { Spinner } from '@signozhq/ui/spinner';
import { ToggleGroup } from '@signozhq/ui/toggle-group';
import { Typography } from '@signozhq/ui/typography';
import { useTemplatePreview } from 'api/notificationTemplates/useTemplatePreview';
import type {
	NotificationStatus,
	TemplateRule,
} from 'api/notificationTemplates/types';

import PreviewIssues from './PreviewIssues';
import PreviewMessageCard from './PreviewMessageCard';
import PreviewPanelMessage from './PreviewPanelMessage';

import styles from './TemplatePreviewPanel.module.scss';

const STATUS_ITEMS = [
	{ value: 'firing', label: 'Firing', testId: 'template-preview-status-firing' },
	{
		value: 'resolved',
		label: 'Resolved',
		testId: 'template-preview-status-resolved',
	},
];

interface TemplatePreviewPanelProps {
	rule: TemplateRule;
}

/** The message as each channel the rule routes to would receive it. */
function TemplatePreviewPanel({
	rule,
}: TemplatePreviewPanelProps): JSX.Element {
	const [status, setStatus] = useState<NotificationStatus>('firing');
	const [pickedChannel, setPickedChannel] = useState<string>();
	const hasBody = Boolean(rule.notificationSettings.notificationBody?.trim());
	const { data, isLoading, isError } = useTemplatePreview(
		{ rule, options: { status } },
		{ enabled: hasBody },
	);

	if (!hasBody) {
		return (
			<PreviewPanelMessage testId="template-preview-empty">
				Write a notification message to preview it.
			</PreviewPanelMessage>
		);
	}

	if (isLoading) {
		return (
			<div className={styles.empty} data-testid="template-preview-loading">
				<Spinner size="sm" />
			</div>
		);
	}

	if (isError || !data) {
		return (
			<div className={styles.content}>
				<Callout color="danger" size="sm" icon={<CircleAlert />}>
					The preview couldn&apos;t be rendered. Try again in a moment.
				</Callout>
			</div>
		);
	}

	const { channels, errors, warnings } = data.data;
	const channel =
		channels.find(({ name }) => name === pickedChannel) ?? channels[0];
	const shownWarnings = warnings.filter(
		(warning) => !warning.channel || warning.channel === channel?.name,
	);
	const hasSimulated = channel?.messages.some(({ simulated }) => simulated);

	return (
		<div className={styles.content} data-testid="template-preview">
			<div className={styles.controls}>
				{channels.length > 0 && (
					<ToggleGroup
						variant="outlined"
						color="secondary"
						type="single"
						size="sm"
						value={channel?.name}
						onChange={(value): void => setPickedChannel(value ?? undefined)}
						testId="template-preview-channels"
						items={channels.map(({ name }) => ({
							value: name,
							label: name,
							testId: `template-preview-channel-${name}`,
						}))}
					/>
				)}
				<ToggleGroup
					variant="outlined"
					color="secondary"
					type="single"
					size="sm"
					value={status}
					onChange={(value): void => {
						if (value === 'firing' || value === 'resolved') {
							setStatus(value);
						}
					}}
					testId="template-preview-status"
					items={STATUS_ITEMS}
				/>
			</div>

			{hasSimulated && (
				<Typography
					as="p"
					variant="paragraph"
					size="small"
					weight="regular"
					color="secondary"
					textOverflow="wrap"
					testId="template-preview-simulated-note"
				>
					Series marked Simulated didn&apos;t cross a threshold; their values are
					filled in so every series shows.
				</Typography>
			)}

			{errors.length + shownWarnings.length > 0 && (
				<PreviewIssues errors={errors} warnings={shownWarnings} />
			)}

			{channel ? (
				<div className={styles.messages}>
					{channel.messages.map((message, index) => (
						// Messages carry no identity and are replaced as a whole.
						// eslint-disable-next-line react/no-array-index-key
						<PreviewMessageCard key={index} message={message} />
					))}
				</div>
			) : (
				<PreviewPanelMessage testId="template-preview-no-channels">
					This rule doesn&apos;t notify any channel yet. Pick one in the thresholds
					above to preview it.
				</PreviewPanelMessage>
			)}
		</div>
	);
}

export default TemplatePreviewPanel;
