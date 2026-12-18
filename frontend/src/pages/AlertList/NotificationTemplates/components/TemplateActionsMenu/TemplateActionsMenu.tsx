import { useMemo } from 'react';
import { useCopyToClipboard } from 'react-use';
import {
	Ellipsis,
	Expand,
	Link2,
	PenLine,
	SquareArrowOutUpRight,
	Trash2,
} from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { toast } from '@signozhq/ui/toast';
import AuthZDropdown from 'lib/authz/components/AuthZDropdown/AuthZDropdown';
import type { AuthZDropdownItemType } from 'lib/authz/components/AuthZDropdown/types';
import { getAbsoluteUrl } from 'utils/basePath';

import { templateDeleteChecks, templateUpdateChecks } from '../../constants';
import type { NotificationTemplate } from '../../types';
import { openTemplate, templateEditPath } from '../../utils';

import styles from './TemplateActionsMenu.module.scss';

interface TemplateActionsMenuProps {
	template: NotificationTemplate;
	onDelete: (template: NotificationTemplate) => void;
}

function TemplateActionsMenu({
	template,
	onDelete,
}: TemplateActionsMenuProps): JSX.Element {
	const [, setCopy] = useCopyToClipboard();

	const isManaged = template.type === 'managed';

	const menuItems = useMemo<AuthZDropdownItemType[]>(
		() => [
			// Both open the template's page; a managed one opens read-only.
			isManaged
				? {
						type: 'item',
						value: 'open',
						label: 'View',
						testId: `template-actions-${template.id}-open`,
						prefix: <Expand size={14} />,
						onClick: (): void => openTemplate(template.id),
					}
				: {
						type: 'item',
						value: 'edit',
						label: 'Edit',
						testId: `template-actions-${template.id}-edit`,
						prefix: <PenLine size={14} />,
						checks: templateUpdateChecks(template.id),
						onClick: (): void => openTemplate(template.id),
					},
			{
				type: 'item',
				value: 'open-new-tab',
				label: 'Open in New Tab',
				prefix: <SquareArrowOutUpRight size={14} />,
				onClick: (): void => openTemplate(template.id, { newTab: true }),
			},
			{
				type: 'item',
				value: 'copy-link',
				label: 'Copy Link',
				prefix: <Link2 size={14} />,
				onClick: (): void => {
					setCopy(getAbsoluteUrl(templateEditPath(template.id)));
					toast.success('Link copied to clipboard');
				},
			},
			...(isManaged
				? []
				: [
						{ type: 'separator', value: 'before-delete' } as const,
						{
							type: 'item',
							value: 'delete',
							label: 'Delete',
							testId: `template-actions-${template.id}-delete`,
							prefix: <Trash2 size={14} />,
							checks: templateDeleteChecks(template.id),
							danger: true,
							onClick: (): void => onDelete(template),
						} as const,
					]),
		],
		[template, isManaged, onDelete, setCopy],
	);

	return (
		// the row itself opens the template, so the actions keep their clicks
		// eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
		<div
			className={styles.actions}
			onClick={(event): void => event.stopPropagation()}
		>
			<AuthZDropdown items={menuItems} nativeButton align="end" side="bottom">
				<Button
					variant="outlined"
					color="secondary"
					size="sm"
					icon
					testId={`template-actions-${template.id}`}
					aria-label={`Actions for ${template.name}`}
				>
					<Ellipsis size={16} />
				</Button>
			</AuthZDropdown>
		</div>
	);
}

export default TemplateActionsMenu;
