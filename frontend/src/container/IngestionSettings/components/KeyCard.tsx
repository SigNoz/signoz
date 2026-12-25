import { type ReactNode, useCallback } from 'react';
import { Copy, PenLine, Trash2 } from '@signozhq/icons';
import { Badge } from '@signozhq/ui/badge';
import { Button } from '@signozhq/ui/button';
import { Collapse } from '@signozhq/ui/collapse';
import { Typography } from '@signozhq/ui/typography';
import type {
	GatewaytypesIngestionKeyDTO,
	GatewaytypesLimitDTO,
} from 'api/generated/services/sigNoz.schemas';
import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import dayjs from 'dayjs';
import Col from 'periscope/components/Col/Col';
import Row from 'periscope/components/Row/Row';
import { useTimezone } from 'providers/Timezone';

import { NO_EXPIRY, SIGNALS_CONFIG } from '../constants';
import type { UseLimitEditorReturn } from '../types';
import KeyExpiry from './KeyExpiry';
import SignalLimit from './SignalLimit';

const ZERO_DATE = '0001-01-01T00:00:00.000Z';

const maskKey = (value = ''): string =>
	`${value.slice(0, 2)}********${value.slice(-2).trim()}`;

function InfoRow({
	label,
	children,
}: {
	label: string;
	children: ReactNode;
}): JSX.Element {
	return (
		<Row>
			<Col span={6}>{label}</Col>
			<Col span={12}>
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="inherit"
					as="span"
					textOverflow="wrap"
				>
					{children}
				</Typography>
			</Col>
		</Row>
	);
}

interface KeyCardProps {
	apiKey: GatewaytypesIngestionKeyDTO;
	limitEditor: UseLimitEditorReturn;
	onCopy: (text: string) => void;
	onEdit: (apiKey: GatewaytypesIngestionKeyDTO) => void;
	onDelete: (apiKey: GatewaytypesIngestionKeyDTO) => void;
	onDeleteLimit: (
		apiKey: GatewaytypesIngestionKeyDTO,
		limit: GatewaytypesLimitDTO,
	) => void;
}

function KeyCard({
	apiKey,
	limitEditor,
	onCopy,
	onEdit,
	onDelete,
	onDeleteLimit,
}: KeyCardProps): JSX.Element {
	const { formatTimezoneAdjustedTimestamp } = useTimezone();
	const { id, name, value, tags, limits } = apiKey;

	const formatDate = (date?: string): string =>
		date
			? formatTimezoneAdjustedTimestamp(
					dayjs(date).toISOString(),
					DATE_TIME_FORMATS.UTC_MONTH_COMPACT,
				)
			: '';

	const hasExpiry =
		!!apiKey.expires_at && dayjs(apiKey.expires_at).toISOString() !== ZERO_DATE;
	const updatedOn = formatDate(apiKey.updated_at);

	const handleCopy = useCallback((): void => {
		if (value) {
			onCopy(value);
		}
	}, [onCopy, value]);
	const handleEdit = useCallback((): void => onEdit(apiKey), [apiKey, onEdit]);
	const handleDelete = useCallback(
		(): void => onDelete(apiKey),
		[apiKey, onDelete],
	);

	return (
		<li className="ingestion-key-card">
			<Collapse
				variant="ghost"
				size="sm"
				defaultExpanded={false}
				title={name ?? ''}
				testId={`ingestion-key-${id}`}
				headerSuffix={
					<div className="ingestion-key-actions">
						<div className="ingestion-key-value">
							{maskKey(value)}
							<Button
								variant="ghost"
								size="sm"
								icon
								color="secondary"
								aria-label="Copy ingestion key"
								testId={`ingestion-key-copy-btn-${id}`}
								onClick={handleCopy}
							>
								<Copy size={12} />
							</Button>
						</div>
						<Button
							variant="ghost"
							size="sm"
							icon
							color="secondary"
							aria-label="Edit ingestion key"
							testId={`ingestion-key-edit-btn-${id}`}
							onClick={handleEdit}
						>
							<PenLine size={14} />
						</Button>
						<Button
							variant="link"
							size="sm"
							icon
							color="danger"
							aria-label="Delete ingestion key"
							testId={`ingestion-key-delete-open-btn-${id}`}
							onClick={handleDelete}
						>
							<Trash2 size={14} />
						</Button>
					</div>
				}
			>
				<div className="ingestion-key-info-container">
					<InfoRow label="ID">{id}</InfoRow>
					<InfoRow label="Created on">{formatDate(apiKey.created_at)}</InfoRow>
					{updatedOn && <InfoRow label="Updated on">{updatedOn}</InfoRow>}

					{tags && tags.length > 0 && (
						<Row>
							<Col span={6}>Tags</Col>
							<Col span={12}>
								<div className="ingestion-key-tags">
									{tags.map((tag, index) => (
										<Badge
											textTransform="none"
											variant="solid"
											// eslint-disable-next-line react/no-array-index-key
											key={`${tag}-${index}`}
											color="secondary"
										>
											{tag}
										</Badge>
									))}
								</div>
							</Col>
						</Row>
					)}

					<div className="limits-container">
						<h4>LIMITS</h4>
						<div className="limits-data">
							{SIGNALS_CONFIG.map((signal) => (
								<SignalLimit
									key={signal.name}
									apiKey={apiKey}
									signal={signal}
									limit={limits?.find(
										(limit) => limit.signal === signal.name && !!limit.id,
									)}
									editor={limitEditor}
									onDeleteLimit={onDeleteLimit}
								/>
							))}
						</div>
					</div>
				</div>
			</Collapse>

			<div className="ingestion-key-details">
				<KeyExpiry
					expiresOn={hasExpiry ? formatDate(apiKey.expires_at) : NO_EXPIRY}
				/>
			</div>
		</li>
	);
}

export default KeyCard;
