import { Info } from '@signozhq/icons';
import { Callout } from '@signozhq/ui/callout';
import { Typography } from '@signozhq/ui/typography';

import type { LegacyAnnotations as LegacyAnnotationsValue } from '../../context/types';

import styles from './LegacyAnnotations.module.scss';

interface LegacyAnnotationsProps {
	annotations: LegacyAnnotationsValue;
	/** The rule has no template body yet, so channels use their own format. */
	usesChannelFormat: boolean;
}

const FIELDS: { key: keyof LegacyAnnotationsValue; label: string }[] = [
	{ key: 'summary', label: 'Summary' },
	{ key: 'description', label: 'Description' },
];

/** A saved rule's summary and description, shown but not editable. */
function LegacyAnnotations({
	annotations,
	usesChannelFormat,
}: LegacyAnnotationsProps): JSX.Element {
	return (
		<div className={styles.legacy} data-testid="legacy-annotations">
			<Callout color="primary" size="sm" icon={<Info />}>
				{usesChannelFormat
					? 'Not supported in new rules; kept for backward compatibility. Until this rule has a message, its channels print these in their own format.'
					: 'Not supported in new rules; kept for backward compatibility.'}
			</Callout>
			{FIELDS.filter(({ key }) => annotations[key] !== '').map(
				({ key, label }) => (
					<div key={key} className={styles.legacyField}>
						<Typography
							as="span"
							variant="label"
							size="small"
							weight="medium"
							color="secondary"
							textOverflow="wrap"
						>
							{label}
						</Typography>
						<Typography
							as="p"
							variant="paragraph"
							size="small"
							weight="regular"
							color="inherit"
							textOverflow="wrap"
							testId={`legacy-annotation-${key}`}
						>
							{annotations[key]}
						</Typography>
					</div>
				),
			)}
		</div>
	);
}

export default LegacyAnnotations;
