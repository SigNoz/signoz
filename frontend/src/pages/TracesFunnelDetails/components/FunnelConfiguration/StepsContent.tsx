import { memo, useCallback } from 'react';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Button } from '@signozhq/ui/button';
import { Steps } from '@signozhq/ui/steps';
import logEvent from 'api/common/logEvent';
import { Plus, Undo2 } from '@signozhq/icons';
import { useFunnelContext } from 'pages/TracesFunnels/FunnelContext';
import { useAppContext } from 'providers/App/App';
import { SpanV3 } from 'types/api/trace/getTraceV3';

import FunnelStep from './FunnelStep';
import InterStepConfig from './InterStepConfig';

import './StepsContent.styles.scss';

function StepsContent({
	isTraceDetailsPage,
	span,
}: {
	isTraceDetailsPage?: boolean;
	span?: SpanV3;
}): JSX.Element {
	const { steps, handleAddStep, handleReplaceStep } = useFunnelContext();
	const { hasEditPermission } = useAppContext();

	const handleAddForNewStep = useCallback(() => {
		if (!span || !hasEditPermission) {
			return;
		}

		const stepWasAdded = handleAddStep();
		if (stepWasAdded) {
			handleReplaceStep(steps.length, span['service.name'], span.name);
		}
		logEvent(
			'Trace Funnels: span added for a new step from trace details page',
			{},
		);
	}, [span, handleAddStep, handleReplaceStep, steps.length, hasEditPermission]);

	return (
		<div className="steps-content">
			<Steps.List
				items={steps.map((step, index) => ({
					children: (
						<div key={`step-${index + 1}`} className="steps-content__description">
							<div className="funnel-step-wrapper">
								<FunnelStep stepData={step} index={index} stepsCount={steps.length} />
								{isTraceDetailsPage && span && (
									<div>
										<Tooltip
											title={
												!hasEditPermission
													? 'You need editor or admin access to replace steps'
													: ''
											}
										>
											<Button
												variant="outlined"
												color="secondary"
												size="md"
												prefix={<Undo2 size={12} />}
												disabled={
													(step.service_name === span['service.name'] &&
														step.span_name === span.name) ||
													!hasEditPermission
												}
												disabledTooltip={undefined}
												onClick={(): void =>
													handleReplaceStep(index, span['service.name'], span.name)
												}
											>
												Replace
											</Button>
										</Tooltip>
									</div>
								)}
							</div>
							{/* Display InterStepConfig only between steps */}
							{index < steps.length - 1 && (
								// the latency type should be sent with the n+1th step
								<InterStepConfig index={index + 1} step={steps[index + 1]} />
							)}
						</div>
					),
				}))}
				footer={
					<Tooltip
						title={
							!hasEditPermission ? 'You need editor or admin access to add steps' : ''
						}
					>
						<Button
							variant="outlined"
							color="secondary"
							size="md"
							testId="funnel-add-step-btn"
							onClick={isTraceDetailsPage ? handleAddForNewStep : handleAddStep}
							prefix={<Plus size={14} />}
							disabled={!hasEditPermission}
							disabledTooltip={undefined}
						>
							{isTraceDetailsPage ? 'Add for new Step' : 'Add Funnel Step'}
						</Button>
					</Tooltip>
				}
			/>
		</div>
	);
}

StepsContent.defaultProps = {
	isTraceDetailsPage: false,
	span: undefined,
};

export default memo(StepsContent);
