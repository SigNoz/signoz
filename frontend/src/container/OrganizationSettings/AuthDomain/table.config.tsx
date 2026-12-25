import { Button } from '@signozhq/ui/button';
import { Typography } from '@signozhq/ui/typography';
import { AuthtypesGettableAuthDomainDTO } from 'api/generated/services/sigNoz.schemas';
import type { TableColumnDef } from 'components/TanStackTableView';
import CopyToClipboard from 'periscope/components/CopyToClipboard';
import { getAbsoluteUrl } from 'utils/basePath';

import SSOEnforcementToggle from './SSOEnforcementToggle';

export const SSOType = new Map<string, string>([
	['google', 'Google Auth'],
	['saml', 'SAML'],
	['email_password', 'Email Password'],
	['oidc', 'OIDC'],
]);

const STATIC_COLUMN = {
	enableMove: false,
	enableResize: false,
	enableRemove: false,
	canBeHidden: false,
} as const;

interface AuthDomainColumnsArgs {
	onConfigure: (domain: AuthtypesGettableAuthDomainDTO) => void;
	onDelete: (domain: AuthtypesGettableAuthDomainDTO) => void;
}

function HeaderLabel({ children }: { children: string }): JSX.Element {
	return (
		<Typography
			variant="label"
			size="base"
			weight="bold"
			color="inherit"
			as="span"
			textOverflow="wrap"
		>
			{children}
		</Typography>
	);
}

export function getAuthDomainColumns({
	onConfigure,
	onDelete,
}: AuthDomainColumnsArgs): TableColumnDef<AuthtypesGettableAuthDomainDTO>[] {
	return [
		{
			...STATIC_COLUMN,
			id: 'name',
			header: (): JSX.Element => <HeaderLabel>Domain</HeaderLabel>,
			accessorKey: 'name',
			width: { default: '28%' },
			cell: ({ row }): JSX.Element => <span>{row.name}</span>,
		},
		{
			...STATIC_COLUMN,
			id: 'enabled',
			header: (): JSX.Element => <HeaderLabel>Enforce SSO</HeaderLabel>,
			accessorKey: 'enabled',
			width: { default: '22%' },
			cell: ({ row }): JSX.Element => (
				<SSOEnforcementToggle isDefaultChecked={!!row.enabled} record={row} />
			),
		},
		{
			...STATIC_COLUMN,
			id: 'relayState',
			header: (): JSX.Element => <HeaderLabel>IDP Initiated SSO URL</HeaderLabel>,
			width: { default: '22%' },
			cell: ({ row }): JSX.Element => {
				const relayPath = row.authNProviderInfo?.relayStatePath;
				if (!relayPath) {
					return <span className="auth-domain-list-na">N/A</span>;
				}

				return (
					<div className="auth-domain-list-copy">
						<CopyToClipboard textToCopy={getAbsoluteUrl(`/${relayPath}`)} />
					</div>
				);
			},
		},
		{
			...STATIC_COLUMN,
			id: 'action',
			header: (): JSX.Element => <HeaderLabel>Action</HeaderLabel>,
			width: { default: '28%' },
			cell: ({ row }): JSX.Element => (
				<section className="auth-domain-list-column-action">
					<Button
						size="md"
						color="primary"
						onClick={(): void => onConfigure(row)}
						variant="link"
						testId="auth-domain-configure"
					>
						Configure {SSOType.get(row.config?.kind || '')}
					</Button>
					<Button
						size="md"
						color="danger"
						onClick={(): void => onDelete(row)}
						variant="link"
						testId="auth-domain-delete"
					>
						Delete
					</Button>
				</section>
			),
		},
	];
}

export const getAuthDomainRowKey = (
	row: AuthtypesGettableAuthDomainDTO,
): string => row.id;

export const getAuthDomainRowTestId = (
	row: AuthtypesGettableAuthDomainDTO,
): string => `auth-domain-row-${row.name}`;
