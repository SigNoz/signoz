import { LayoutTemplate, Plus } from '@signozhq/icons';
import { Typography } from '@signozhq/ui/typography';
import AuthZButton from 'lib/authz/components/AuthZButton/AuthZButton';

import { TEMPLATE_CREATE_CHECKS } from '../../constants';

import styles from './TemplatesEmptyState.module.scss';

interface TemplatesEmptyStateProps {
	onCreate: () => void;
}

function TemplatesEmptyState({
	onCreate,
}: TemplatesEmptyStateProps): JSX.Element {
	return (
		<div className={styles.emptyState} data-testid="templates-empty-state">
			<LayoutTemplate className={styles.icon} size={16} />
			<Typography
				variant="paragraph"
				size="medium"
				weight="medium"
				color="main"
				as="span"
				textOverflow="wrap"
			>
				No notification templates yet
			</Typography>
			<Typography
				variant="paragraph"
				size="base"
				weight="regular"
				color="secondary"
				as="span"
				display="inline-block"
				maxWidth={420}
				textOverflow="wrap"
			>
				A template shapes the title and body of an alert notification. Create one to
				reuse it across channels.
			</Typography>
			<div className={styles.actions}>
				<AuthZButton
					checks={TEMPLATE_CREATE_CHECKS}
					variant="solid"
					color="primary"
					size="md"
					prefix={<Plus size={14} />}
					onClick={onCreate}
					testId="templates-empty-create"
				>
					New Template
				</AuthZButton>
			</div>
		</div>
	);
}

export default TemplatesEmptyState;
