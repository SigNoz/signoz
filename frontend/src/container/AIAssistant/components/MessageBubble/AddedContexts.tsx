import cx from 'classnames';
import type { ManualReferenceDTO } from '@signozhq/noz-client';

import { useVariant } from '../../VariantContext';
import { getMentionPill } from '../ChatInput/contextPicker';
import ContextPill from '../ChatInput/ContextPill/ContextPill';

import styles from './AddedContexts.module.scss';

interface AddedContextsProps {
	mentions: ManualReferenceDTO[];
}

/** The resources a message was sent with, by @-pick; the page it came from is left out. */
export default function AddedContexts({
	mentions,
}: AddedContextsProps): JSX.Element | null {
	const variant = useVariant();
	if (mentions.length === 0) {
		return null;
	}

	return (
		<div
			className={cx(styles.addedContexts, {
				[styles.compact]: variant === 'panel',
			})}
			data-testid="ai-added-contexts"
		>
			{mentions.map((mention) => {
				const { icon, category } = getMentionPill(mention);
				return (
					<ContextPill
						key={JSON.stringify([mention.kind, mention.resourceId])}
						icon={icon}
						category={category}
						label={mention.resourceName ?? mention.resourceId}
					/>
				);
			})}
			<span className={styles.note}>added to context</span>
		</div>
	);
}
