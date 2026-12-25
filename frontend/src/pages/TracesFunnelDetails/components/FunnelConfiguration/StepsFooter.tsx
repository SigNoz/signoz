import { useIsMutating } from '@tanstack/react-query';
import { Skeleton } from '@signozhq/ui/skeleton';
import { Button } from '@signozhq/ui/button';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import { Check, Cone } from '@signozhq/icons';
import { useFunnelContext } from 'pages/TracesFunnels/FunnelContext';

import './StepsFooter.styles.scss';

interface StepsFooterProps {
	stepsCount: number;
	isSaving: boolean;
}

function ValidTracesCount(): JSX.Element {
	const {
		hasAllEmptyStepFields,
		isValidateStepsLoading,
		hasIncompleteStepFields,
		validTracesCount,
		funnelId,
	} = useFunnelContext();

	const isFunnelUpdateMutating = useIsMutating({
		mutationKey: [REACT_QUERY_KEY.UPDATE_FUNNEL_STEPS, funnelId],
	});

	if (hasAllEmptyStepFields) {
		return (
			<span
				className="steps-footer__valid-traces"
				data-testid="funnel-valid-traces-status"
			>
				No service / span names
			</span>
		);
	}

	if (hasIncompleteStepFields) {
		return (
			<span
				className="steps-footer__valid-traces"
				data-testid="funnel-valid-traces-status"
			>
				Missing service / span names
			</span>
		);
	}

	if (isValidateStepsLoading || isFunnelUpdateMutating) {
		return <Skeleton.Button size="sm" />;
	}

	if (validTracesCount === 0) {
		return (
			<span
				className="steps-footer__valid-traces steps-footer__valid-traces--none"
				data-testid="funnel-valid-traces-status"
			>
				No valid traces found
			</span>
		);
	}

	return (
		<span
			className="steps-footer__valid-traces"
			data-testid="funnel-valid-traces-status"
		>
			Valid traces found
		</span>
	);
}

function StepsFooter({ stepsCount, isSaving }: StepsFooterProps): JSX.Element {
	const { hasIncompleteStepFields, handleSaveFunnel, hasUnsavedChanges } =
		useFunnelContext();

	return (
		<div className="steps-footer">
			<div className="steps-footer__left">
				<Cone className="funnel-icon" size={14} />
				<span data-testid="funnel-steps-count">{stepsCount} steps</span>
				<span>·</span>
				<ValidTracesCount />
			</div>
			<div className="steps-footer__right">
				<Button
					variant="solid"
					color="primary"
					size="md"
					disabled={hasIncompleteStepFields || !hasUnsavedChanges}
					disabledTooltip={undefined}
					onClick={handleSaveFunnel}
					testId="funnel-save-btn"
					prefix={<Check size={14} />}
					loading={isSaving}
				>
					Save funnel
				</Button>
			</div>
		</div>
	);
}

export default StepsFooter;
