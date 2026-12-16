import { useMemo, useState } from 'react';
import { CircleAlert, Plus, Search } from '@signozhq/icons';
import { Callout } from '@signozhq/ui/callout';
import { Drawer } from '@signozhq/ui/drawer';
import { Input } from '@signozhq/ui/input';
import { Spinner } from '@signozhq/ui/spinner';
import { Typography } from '@signozhq/ui/typography';
import ROUTES from 'constants/routes';
import AuthZButton from 'lib/authz/components/AuthZButton/AuthZButton';
import { TEMPLATE_CREATE_CHECKS } from 'pages/AlertList/NotificationTemplates/constants';
import { useNotificationTemplates } from 'pages/AlertList/NotificationTemplates/hooks/useNotificationTemplates';
import type { NotificationTemplate } from 'pages/AlertList/NotificationTemplates/types';
import { filterTemplates } from 'pages/AlertList/NotificationTemplates/utils';
import { openInNewTab } from 'utils/navigation';

import TemplatesLibraryEmpty from './TemplatesLibraryEmpty';
import TemplatesLibraryTable from './TemplatesLibraryTable';

import styles from './TemplatesLibraryDrawer.module.scss';

interface TemplatesLibraryDrawerProps {
	open: boolean;
	onClose: () => void;
	onApply: (template: NotificationTemplate) => void;
}

// A new tab keeps the rule being written.
const openNewTemplate = (): void =>
	openInNewTab(ROUTES.NOTIFICATION_TEMPLATES_NEW);

/** The team's templates to start the body from, or SigNoz's when it has none. */
function TemplatesLibraryDrawer({
	open,
	onClose,
	onApply,
}: TemplatesLibraryDrawerProps): JSX.Element {
	const [search, setSearch] = useState('');
	const { data, isLoading, isError } = useNotificationTemplates(undefined, {
		enabled: open,
	});

	const { custom, managed } = useMemo(() => {
		const all = data?.data ?? [];
		return {
			custom: all.filter(({ type }) => type === 'custom'),
			managed: all.filter(({ type }) => type === 'managed'),
		};
	}, [data]);
	const matching = useMemo(
		() => filterTemplates(custom, search),
		[custom, search],
	);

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
		if (custom.length === 0) {
			return (
				<TemplatesLibraryEmpty
					suggestions={managed}
					onCreate={openNewTemplate}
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
					<AuthZButton
						checks={TEMPLATE_CREATE_CHECKS}
						variant="solid"
						color="primary"
						size="md"
						prefix={<Plus size={14} />}
						onClick={openNewTemplate}
						testId="template-library-create"
					>
						New template
					</AuthZButton>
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
						// A new search starts again from the first page.
						key={search}
						templates={matching}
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
