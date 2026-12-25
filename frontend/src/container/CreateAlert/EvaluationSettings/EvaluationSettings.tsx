import { useState } from 'react';
import { Button } from '@signozhq/ui/button';
import { Popover } from '@signozhq/ui/popover';
import { ChevronDown, ChevronUp } from '@signozhq/icons';

import { useCreateAlertState } from '../context';
import EvaluationWindowPopover from './EvaluationWindowPopover';
import { IEvaluationSettingsProps } from './types';
import { getEvaluationWindowTypeText, getTimeframeText } from './utils';

import './styles.scss';

function EvaluationSettings({
	rollingOnly = false,
}: IEvaluationSettingsProps): JSX.Element {
	const { evaluationWindow, setEvaluationWindow } = useCreateAlertState();

	const [isEvaluationWindowPopoverOpen, setIsEvaluationWindowPopoverOpen] =
		useState(false);

	return (
		<div
			className="condensed-evaluation-settings-container"
			data-testid="condensed-evaluation-settings-container"
		>
			<Popover
				side="bottom"
				align="center"
				maxWidth="min(60rem, 95vw)"
				onOpenChange={setIsEvaluationWindowPopoverOpen}
				testId="evaluation-settings-button"
				aria-label="Evaluation window"
				nativeButton
				trigger={
					<Button variant="outlined" color="secondary" size="md">
						<div className="evaluate-alert-conditions-button">
							<div className="evaluate-alert-conditions-button-left">
								{getTimeframeText(evaluationWindow)}
							</div>
							<div className="evaluate-alert-conditions-button-right">
								<div className="evaluate-alert-conditions-button-right-text">
									{getEvaluationWindowTypeText(evaluationWindow.windowType)}
								</div>
								{isEvaluationWindowPopoverOpen ? (
									<ChevronUp size={16} />
								) : (
									<ChevronDown size={16} />
								)}
							</div>
						</div>
					</Button>
				}
			>
				<EvaluationWindowPopover
					evaluationWindow={evaluationWindow}
					setEvaluationWindow={setEvaluationWindow}
					rollingOnly={rollingOnly}
				/>
			</Popover>
		</div>
	);
}

export default EvaluationSettings;
