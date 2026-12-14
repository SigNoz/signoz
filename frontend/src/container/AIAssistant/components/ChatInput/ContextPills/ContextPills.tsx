import type { PagePill } from '../../../ConversationView/usePageContext';
import ContextPill from '../ContextPill/ContextPill';
import {
	CONTEXT_CATEGORY_ICONS,
	CONTEXT_CATEGORY_SINGULAR,
	type ContextCategory,
} from '../contextPicker';
import type { SelectedContextItem } from '../types';
import { SURFACE_PILLS } from './surfacePills';

import styles from './ContextPills.module.scss';

interface ContextPillsProps {
	page?: PagePill | null;
	onDismissPage?: () => void;
	picked: SelectedContextItem[];
	onRemovePicked: (category: ContextCategory, entityId: string) => void;
}

/** What the next message carries: the page first, then the @-picked resources. */
export default function ContextPills({
	page,
	onDismissPage,
	picked,
	onRemovePicked,
}: ContextPillsProps): JSX.Element | null {
	if (!page && picked.length === 0) {
		return null;
	}

	return (
		<div className={styles.pills}>
			{page && (
				<ContextPill
					icon={SURFACE_PILLS[page.surface].icon}
					category={SURFACE_PILLS[page.surface].label}
					label={page.root?.resourceName || 'Current page'}
					onRemove={onDismissPage}
					testId="ai-page-pill"
				/>
			)}
			{picked.map(({ category, entityId, value }) => (
				<ContextPill
					key={`${category}:${entityId}`}
					icon={CONTEXT_CATEGORY_ICONS[category]}
					category={CONTEXT_CATEGORY_SINGULAR[category]}
					label={value}
					onRemove={(): void => onRemovePicked(category, entityId)}
				/>
			))}
		</div>
	);
}
