import { useListNotificationTemplates } from 'api/generated/services/notificationtemplates';
import { NotificationtemplatetypesTemplateTypeDTO as TemplateType } from 'api/generated/services/sigNoz.schemas';
import { useMemo, useState } from 'react';
import { CircleAlert, Search, SquareArrowOutUpRight } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Callout } from '@signozhq/ui/callout';
import { Drawer } from '@signozhq/ui/drawer';
import { Input } from '@signozhq/ui/input';
import { Spinner } from '@signozhq/ui/spinner';
import { Typography } from '@signozhq/ui/typography';
import { useCreateAlertState } from 'container/CreateAlert/context';
import { NOTIFICATION_TEMPLATES_LIST_ROUTE } from 'pages/AlertList/NotificationTemplates/constants';
import type { NotificationTemplate } from 'pages/AlertList/NotificationTemplates/types';
import {
	filterTemplates,
	isTemplateInUse,
} from 'pages/AlertList/NotificationTemplates/utils';
import { toAlertTypeDTO } from 'types/api/alerts/convert';
import { openInNewTab } from 'utils/navigation';

import TemplatesLibraryEmpty from './TemplatesLibraryEmpty';
import TemplatesLibraryTable from './TemplatesLibraryTable';

import styles from './TemplatesLibraryDrawer.module.scss';

interface TemplatesLibraryDrawerProps {
	open: boolean;
	/** The body the rule has now, to mark the template it came from. */
	ruleBody: string;
	onClose: () => void;
	onApply: (template: NotificationTemplate) => void;
}

// A new tab keeps the rule being written.
const openTemplatesList = (): void =>
	openInNewTab(NOTIFICATION_TEMPLATES_LIST_ROUTE);

/** The rule's signal's templates to start the body from; SigNoz's as cards while the team has none. */
function TemplatesLibraryDrawer({
	open,
	ruleBody,
	onClose,
	onApply,
}: TemplatesLibraryDrawerProps): JSX.Element {
	const [search, setSearch] = useState('');
	const { alertType } = useCreateAlertState();
	const { data, isLoading, isError } = useListNotificationTemplates(
		{ alertType: toAlertTypeDTO(alertType) },
		{ query: { enabled: open } },
	);

	const { all, hasCustom, managed } = useMemo(() => {
		const templates = data?.data ?? [];
		return {
			all: templates,
			hasCustom: templates.some(({ type }) => type === TemplateType.custom),
			managed: templates.filter(({ type }) => type === TemplateType.managed),
		};
	}, [data]);
	const matching = useMemo(() => filterTemplates(all, search), [all, search]);
	const inUseId = all.find((template) =>
		isTemplateInUse(template, ruleBody),
	)?.id;

	const renderContent = (): JSX.Element => {
		if (isLoading) {
			return (
				<div className={styles.state} data-testid="template-library-loading">
					<Spinner size="sm" />
				</div>
			);
		}
		if (isError) {
			return (
				<Callout color="danger" size="sm" icon={<CircleAlert />}>
					Templates couldn&apos;t be loaded. Try again in a moment.
				</Callout>
			);
		}
		if (!hasCustom) {
			return (
				<TemplatesLibraryEmpty
					suggestions={managed}
					ruleBody={ruleBody}
					onManage={openTemplatesList}
					onApply={onApply}
				/>
			);
		}
		return (
			<>
				<div className={styles.toolbar}>
					<div className={styles.search}>
						<Input
							value={search}
							onChange={(event): void => setSearch(event.target.value)}
							placeholder="Search for templates..."
							prefix={<Search size={14} />}
							testId="template-library-search"
						/>
					</div>
					<Button
						variant="solid"
						color="primary"
						size="md"
						suffix={<SquareArrowOutUpRight size={14} />}
						onClick={openTemplatesList}
						testId="template-library-manage"
					>
						Manage templates
					</Button>
				</div>
				{matching.length === 0 ? (
					<div className={styles.state} data-testid="template-library-no-match">
						<Typography
							textOverflow="wrap"
							as="p"
							variant="paragraph"
							size="base"
							weight="regular"
							color="secondary"
						>
							No templates match.
						</Typography>
					</div>
				) : (
					<TemplatesLibraryTable
						// A new search starts again from the first page. The table keeps its
						// first columns, so a different In use template remounts it too.
						key={`${search}:${inUseId ?? ''}`}
						templates={matching}
						ruleBody={ruleBody}
						onApply={onApply}
					/>
				)}
			</>
		);
	};

	return (
		<Drawer
			type="task"
			stack="overlay"
			width="wide"
			open={open}
			title="Notification templates"
			onClose={onClose}
			testId="template-library-drawer"
		>
			<div className={styles.content}>{renderContent()}</div>
		</Drawer>
	);
}

export default TemplatesLibraryDrawer;
