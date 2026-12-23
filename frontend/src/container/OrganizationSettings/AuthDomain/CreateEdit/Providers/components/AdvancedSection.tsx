import { type ReactNode, useState } from 'react';
import { Color } from '@signozhq/design-tokens';
import { TriangleAlert } from '@signozhq/icons';
import { Collapse } from '@signozhq/ui/collapse';
import { Tooltip } from '@signozhq/ui/tooltip';
import { useCollapseSectionErrors } from 'hooks/useCollapseSectionErrors';

import styles from './AdvancedSection.module.scss';

interface AdvancedSectionProps {
	title: string;
	description: string;
	/** The fields whose errors the header reports while the section is closed. */
	fieldNames: string[];
	isExpanded: boolean;
	onExpandChange: (expanded: boolean) => void;
	headerTestId?: string;
	children: ReactNode;
}

function AdvancedSection({
	title,
	description,
	fieldNames,
	isExpanded,
	onExpandChange,
	headerTestId,
	children,
}: AdvancedSectionProps): JSX.Element {
	const { hasErrors, errorMessages } = useCollapseSectionErrors(fieldNames);

	// The fields mount on the first open, so an unopened section adds nothing to the payload, and
	// stay mounted after it, so a closed section still blocks the save.
	const [wasOpened, setWasOpened] = useState(isExpanded);
	if (isExpanded && !wasOpened) {
		setWasOpened(true);
	}

	return (
		<Collapse
			variant="ghost"
			size="sm"
			headingLevel={4}
			textOverflow="wrap"
			noContentPadding
			keepMounted={wasOpened}
			title={<span data-testid={headerTestId}>{title}</span>}
			description={description}
			expanded={isExpanded}
			onExpandedChange={onExpandChange}
			headerSuffix={
				!isExpanded && hasErrors ? (
					<Tooltip
						title={errorMessages.map((message, index) => (
							// eslint-disable-next-line react/no-array-index-key
							<div key={`${index}-${message}`}>{message}</div>
						))}
					>
						<TriangleAlert size={16} color={Color.BG_CHERRY_500} />
					</Tooltip>
				) : undefined
			}
		>
			<div className={styles.content}>{children}</div>
		</Collapse>
	);
}

export default AdvancedSection;
