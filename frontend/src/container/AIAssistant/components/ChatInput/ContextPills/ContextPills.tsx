import ContextPill from '../ContextPill/ContextPill';
import {
	CONTEXT_CATEGORY_ICONS,
	CONTEXT_CATEGORY_SINGULAR,
	type ContextCategory,
} from '../contextPicker';
import type { PagePill, SelectedContextItem } from '../types';
import { SURFACE_PILLS } from './surfacePills';

import styles from './ContextPills.module.scss';

interface ContextPillsProps {
	page?: PagePill | null;
	onDismissPage?: () => void;
	selectedContexts: SelectedContextItem[];
	onRemoveContext: (category: ContextCategory, entityId: string) => void;
}

/** What the next message carries: the page first, then the @-picked resources. */
export default function ContextPills({
	page,
	onDismissPage,
	selectedContexts,
	onRemoveContext,
}: ContextPillsProps): JSX.Element | null {
	if (!page && selectedContexts.length === 0) {
		return null;
	}
	const pagePill = page && {
		...SURFACE_PILLS[page.surface],
		name: page.root?.resourceName ?? 'Current page',
	};

	return (
		<div className={styles.pills}>
			{pagePill && (
				<ContextPill
					icon={pagePill.icon}
					category={pagePill.label}
					label={pagePill.name}
					onRemove={onDismissPage}
					testId="ai-page-pill"
				/>
			)}
			{selectedContexts.map(({ category, entityId, value }) => (
				<ContextPill
					key={`${category}:${entityId}`}
					icon={CONTEXT_CATEGORY_ICONS[category]}
					category={CONTEXT_CATEGORY_SINGULAR[category]}
					label={value}
					onRemove={(): void => onRemoveContext(category, entityId)}
				/>
			))}
		</div>
	);
}
