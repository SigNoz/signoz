import { useMemo, useState } from 'react';
import { CircleAlert, Search } from '@signozhq/icons';
import { Callout } from '@signozhq/ui/callout';
import { Drawer } from '@signozhq/ui/drawer';
import { Input } from '@signozhq/ui/input';
import { Spinner } from '@signozhq/ui/spinner';
import { ToggleGroup } from '@signozhq/ui/toggle-group';
import { Typography } from '@signozhq/ui/typography';
import type { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';
import { useNotificationTemplates } from 'pages/AlertList/NotificationTemplates/hooks/useNotificationTemplates';
import type { NotificationTemplate } from 'pages/AlertList/NotificationTemplates/types';

import TemplateLibraryCard from './TemplateLibraryCard';

import styles from './TemplatesLibraryDrawer.module.scss';

type Scope = 'signal' | 'all';

const SCOPE_ITEMS = [
	{
		value: 'signal',
		label: 'This signal',
		testId: 'template-library-scope-signal',
	},
	{ value: 'all', label: 'All', testId: 'template-library-scope-all' },
];

interface TemplatesLibraryDrawerProps {
	open: boolean;
	alertType: RuletypesAlertTypeDTO;
	onClose: () => void;
	onApply: (template: NotificationTemplate) => void;
}

function TemplatesLibraryDrawer({
	open,
	alertType,
	onClose,
	onApply,
}: TemplatesLibraryDrawerProps): JSX.Element {
	const [scope, setScope] = useState<Scope>('signal');
	const [search, setSearch] = useState('');
	const { data, isLoading, isError } = useNotificationTemplates(
		scope === 'signal' ? { alertType } : undefined,
		{ enabled: open },
	);

	const templates = useMemo(() => {
		const term = search.trim().toLowerCase();
		const all = data?.data ?? [];
		return term
			? all.filter(({ name, description }) =>
					`${name} ${description}`.toLowerCase().includes(term),
				)
			: all;
	}, [data, search]);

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
						No templates match.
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
			description="Using a template replaces the message. Undo with ⌘Z."
			onClose={onClose}
			testId="template-library-drawer"
		>
			<div className={styles.content}>
				<div className={styles.filters}>
					<div className={styles.scope}>
						<ToggleGroup
							variant="outlined"
							color="secondary"
							type="single"
							size="sm"
							value={scope}
							onChange={(value): void => {
								if (value === 'signal' || value === 'all') {
									setScope(value);
								}
							}}
							testId="template-library-scope"
							items={SCOPE_ITEMS}
						/>
					</div>
					<div className={styles.search}>
						<Input
							value={search}
							onChange={(event): void => setSearch(event.target.value)}
							placeholder="Search templates"
							prefix={<Search size={14} />}
							testId="template-library-search"
						/>
					</div>
				</div>
				{renderList()}
			</div>
		</Drawer>
	);
}

export default TemplatesLibraryDrawer;
