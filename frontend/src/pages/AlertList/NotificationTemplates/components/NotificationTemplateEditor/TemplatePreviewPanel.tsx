import { useState } from 'react';
import { CircleAlert } from '@signozhq/icons';
import { Callout } from '@signozhq/ui/callout';
import { Spinner } from '@signozhq/ui/spinner';
import { ToggleGroup } from '@signozhq/ui/toggle-group';
import { Typography } from '@signozhq/ui/typography';

import { usePreviewNotificationTemplate } from '../../hooks/usePreviewNotificationTemplate';
import type { NotificationStatus } from '../../types';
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
	title: string;
	body: string;
}

/** The template rendered with sample alerts, as each channel kind shows it. */
function TemplatePreviewPanel({
	title,
	body,
}: TemplatePreviewPanelProps): JSX.Element {
	const [status, setStatus] = useState<NotificationStatus>('firing');
	const [pickedChannel, setPickedChannel] = useState<string>();
	const hasBody = body.trim() !== '';
	const { data, isLoading, isError } = usePreviewNotificationTemplate(
		{ title, body, status },
		{ enabled: hasBody },
	);

	if (!hasBody) {
		return (
			<PreviewPanelMessage testId="template-preview-empty">
				Write a body to preview it.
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

	return (
		<div className={styles.content} data-testid="template-preview">
			<div className={styles.controls}>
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

			<Typography
				as="p"
				variant="paragraph"
				size="small"
				weight="regular"
				color="secondary"
				textOverflow="wrap"
			>
				Rendered with sample alerts. A rule&apos;s real labels and values replace
				them.
			</Typography>

			{errors.length + shownWarnings.length > 0 && (
				<PreviewIssues errors={errors} warnings={shownWarnings} />
			)}

			<div className={styles.messages}>
				{channel?.messages.map((message, index) => (
					// Messages carry no identity and are replaced as a whole.
					// eslint-disable-next-line react/no-array-index-key
					<PreviewMessageCard key={index} message={message} />
				))}
			</div>
		</div>
	);
}

export default TemplatePreviewPanel;
