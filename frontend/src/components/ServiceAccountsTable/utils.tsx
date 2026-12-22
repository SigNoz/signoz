import { ScanSearch } from '@signozhq/icons';
import { Badge } from '@signozhq/ui/badge';
import { Button } from '@signozhq/ui/button';
import { Tooltip } from '@signozhq/ui/tooltip';
import { ServiceAccountRow } from 'container/ServiceAccountsSettings/utils';

export function NameEmailCell({
	id,
	name,
	email,
}: {
	id: string;
	name: string;
	email: string;
}): JSX.Element {
	return (
		<div className="sa-name-email-cell">
			{/* A button, so the row opens from the keyboard: Enter and Space click it, and the click reaches the row. */}
			<Button
				variant="link"
				color="secondary"
				size="md"
				aria-label={`View service account ${name || email}`}
				testId={`sa-name-${id}`}
			>
				{name || email}
			</Button>
			{name && (
				<Tooltip title={email}>
					<span className="sa-email">{email}</span>
				</Tooltip>
			)}
		</div>
	);
}

export function StatusBadge({ status }: { status: string }): JSX.Element {
	if (status?.toUpperCase() === 'ACTIVE') {
		return (
			<Badge color="success" variant="outlined">
				ACTIVE
			</Badge>
		);
	}
	if (status?.toUpperCase() === 'DELETED') {
		return (
			<Badge color="danger" variant="outlined">
				DELETED
			</Badge>
		);
	}
	return (
		<Badge color="secondary" variant="outlined">
			{status || 'UNKNOWN'}
		</Badge>
	);
}

export function ServiceAccountsEmptyState(): JSX.Element {
	return (
		<div className="sa-empty-state">
			<ScanSearch size={24} className="sa-empty-state__icon" />
			<p className="sa-empty-state__text">
				No service accounts. Start by creating one to manage keys.
			</p>
		</div>
	);
}

export const getSARowKey = (row: ServiceAccountRow): string => row.id;

export const getSARowTestId = (row: ServiceAccountRow): string =>
	`sa-row-${row.id}`;
