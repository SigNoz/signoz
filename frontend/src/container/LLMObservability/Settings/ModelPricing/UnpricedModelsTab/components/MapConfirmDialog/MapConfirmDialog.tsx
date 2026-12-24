import { Button } from '@signozhq/ui/button';
import { Dialog } from '@signozhq/ui/dialog';
import { Typography } from '@signozhq/ui/typography';
import { ArrowRight, Check, Link2, X } from '@signozhq/icons';
import AuthZButton from 'lib/authz/components/AuthZButton/AuthZButton';
import { buildLLMPricingRuleUpdatePermission } from 'lib/authz/hooks/useAuthZ/permissions/llm-pricing-rule.permissions';
import { startCase } from 'lodash-es';

import styles from './MapConfirmDialog.module.scss';
import type {
	PricingRule,
	UnpricedModel,
} from 'container/LLMObservability/Settings/ModelPricing/types';
import {
	formatPricePerMillion,
	getCanonicalId,
	getExtraBuckets,
} from 'container/LLMObservability/Settings/ModelPricing/utils';

interface MapConfirmDialogProps {
	open: boolean;
	model: UnpricedModel;
	rule: PricingRule;
	isSaving: boolean;
	onConfirm: () => void;
	onCancel: () => void;
}

// Per-row confirm step before mapping an unpriced model onto an existing billing
// model. Mapping appends the span's model name as a match pattern on the chosen
// rule, so the model inherits that rule's pricing — shown here so the user can
// eyeball the rates before committing. Dismissible (outside click / close), since
// mapping is reversible (re-map or edit the rule's patterns afterwards).
function MapConfirmDialog({
	open,
	model,
	rule,
	isSaving,
	onConfirm,
	onCancel,
}: MapConfirmDialogProps): JSX.Element {
	const extraBuckets = getExtraBuckets(rule);

	const pricingRows = [
		{ key: 'input', label: 'Input / 1M', value: rule.pricing?.input },
		{ key: 'output', label: 'Output / 1M', value: rule.pricing?.output },
		...extraBuckets.map((bucket) => ({
			key: bucket.key,
			label: startCase(bucket.key),
			value: bucket.pricePerMillion,
		})),
	];

	const footer = (
		<>
			<Button
				size="md"
				variant="outlined"
				color="secondary"
				onClick={onCancel}
				disabled={isSaving}
				disabledTooltip="Wait for the mapping to finish"
				prefix={<X size={12} />}
				testId="unpriced-map-cancel-btn"
			>
				Cancel
			</Button>
			<AuthZButton
				checks={[buildLLMPricingRuleUpdatePermission(rule.id)]}
				size="md"
				variant="solid"
				color="primary"
				loading={isSaving}
				onClick={onConfirm}
				prefix={<Check size={12} />}
				testId="unpriced-map-confirm-btn"
			>
				Map model
			</AuthZButton>
		</>
	);

	return (
		<Dialog
			open={open}
			onClose={onCancel}
			width="base"
			title="Map to billing model"
			titleIcon={<Link2 size={16} />}
			footerSuffix={footer}
			testId="unpriced-map-confirm-dialog"
		>
			<div className={styles.body}>
				<Typography
					variant="paragraph"
					size="small"
					weight="regular"
					color="secondary"
					as="p"
					display="inline"
					textOverflow="wrap"
				>
					Spans from this model will be priced using the selected billing model.
				</Typography>

				<div className={styles.mapping}>
					<Typography
						variant="paragraph"
						size="base"
						weight="bold"
						color="inherit"
						as="span"
						textOverflow="wrap"
						testId={`unpriced-map-confirm-item-${model.modelName}`}
					>
						{model.modelName}
					</Typography>
					<ArrowRight size={14} className={styles.arrow} />
					<Typography
						variant="paragraph"
						size="base"
						weight="bold"
						color="inherit"
						as="span"
						textOverflow="wrap"
					>
						{getCanonicalId(rule)}
					</Typography>
				</div>

				<div className={styles.pricing}>
					{pricingRows.map((row) => (
						<div className={styles.pricingRow} key={row.key}>
							<Typography
								variant="paragraph"
								size="small"
								weight="regular"
								color="secondary"
								as="span"
								textOverflow="wrap"
							>
								{row.label}
							</Typography>
							<Typography
								variant="paragraph"
								size="small"
								weight="bold"
								color="inherit"
								as="span"
								textOverflow="wrap"
							>
								{formatPricePerMillion(row.value)}
							</Typography>
						</div>
					))}
				</div>
			</div>
		</Dialog>
	);
}

export default MapConfirmDialog;
