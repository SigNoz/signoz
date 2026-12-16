import { useMemo, useState } from 'react';
import { CircleAlert, Search } from '@signozhq/icons';
import { Callout } from '@signozhq/ui/callout';
import { Drawer } from '@signozhq/ui/drawer';
import { Input } from '@signozhq/ui/input';
import { Spinner } from '@signozhq/ui/spinner';
import { Typography } from '@signozhq/ui/typography';

import { useNotificationTemplates } from '../../hooks/useNotificationTemplates';
import type { NotificationTemplate } from '../../types';
import TemplateLibraryCard from './TemplateLibraryCard';

import styles from './TemplatesLibraryDrawer.module.scss';

interface TemplatesLibraryDrawerProps {
	open: boolean;
	/** Left out of the list: the template being edited. */
	excludeId?: string;
	onClose: () => void;
	onApply: (template: NotificationTemplate) => void;
}

function TemplatesLibraryDrawer({
	open,
	excludeId,
	onClose,
	onApply,
}: TemplatesLibraryDrawerProps): JSX.Element {
	const [search, setSearch] = useState('');
	const { data, isLoading, isError } = useNotificationTemplates();

	const templates = useMemo(() => {
		const term = search.trim().toLowerCase();
		const others = (data?.data ?? []).filter(({ id }) => id !== excludeId);
		return term
			? others.filter(({ name, title }) =>
					`${name} ${title}`.toLowerCase().includes(term),
				)
			: others;
	}, [data, excludeId, search]);

	const renderList = (): JSX.Element => {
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
		if (templates.length === 0) {
			return (
				<div className={styles.state} data-testid="template-library-empty">
					<Typography
						textOverflow="wrap"
						as="p"
						variant="paragraph"
						size="base"
						weight="regular"
						color="secondary"
					>
						{search.trim() ? 'No templates match.' : 'No other templates yet.'}
					</Typography>
				</div>
			);
		}
		return (
			<div className={styles.list}>
				{templates.map((template) => (
					<TemplateLibraryCard
						key={template.id}
						template={template}
						onApply={onApply}
					/>
				))}
			</div>
		);
	};

	return (
		<Drawer
			type="task"
			stack="overlay"
			width="wide"
			open={open}
			title="Notification templates"
			description="Using a template replaces the title and body."
			onClose={onClose}
			testId="template-library-drawer"
		>
			<div className={styles.content}>
				<Input
					value={search}
					onChange={(event): void => setSearch(event.target.value)}
					placeholder="Search templates"
					prefix={<Search size={14} />}
					testId="template-library-search"
				/>
				{renderList()}
			</div>
		</Drawer>
	);
}

export default TemplatesLibraryDrawer;
