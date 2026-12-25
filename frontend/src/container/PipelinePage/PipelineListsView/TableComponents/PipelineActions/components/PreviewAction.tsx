import { useState } from 'react';
import { EyeOpen } from '@signozhq/icons';
import { Dialog } from '@signozhq/ui/dialog';
import logEvent from 'api/common/logEvent';
import PipelineProcessingPreview from 'container/PipelinePage/PipelineListsView/Preview/PipelineProcessingPreview';
import { PipelineData } from 'types/api/pipeline/def';

import { iconStyle } from '../../../config';

function PreviewAction({ pipeline }: PreviewActionProps): JSX.Element | null {
	const [previewKey, setPreviewKey] = useState<string | null>(null);
	const isModalOpen = Boolean(previewKey);

	const openModal = (): void => setPreviewKey(String(Math.random()));
	const closeModal = (): void => setPreviewKey(null);

	// Can only preview pipelines with some processors in them
	if ((pipeline?.config?.length || 0) < 1) {
		return null;
	}

	const onOpenPreview = (): void => {
		openModal();
		logEvent('Logs: Pipelines: Clicked Preview Pipeline', {
			source: 'signoz-ui',
		});
	};

	return (
		<>
			<EyeOpen
				size="xl"
				style={iconStyle}
				onClick={onOpenPreview}
				data-testid="pipeline-preview-action"
			/>
			<Dialog
				testId="pipeline-preview-modal"
				open={isModalOpen}
				onClose={closeModal}
				width="extra-wide"
				title={`Logs processing preview for ${pipeline.name}`}
			>
				{isModalOpen && (
					<PipelineProcessingPreview pipeline={pipeline} key={previewKey} />
				)}
			</Dialog>
		</>
	);
}

export interface PreviewActionProps {
	pipeline: PipelineData;
}
export default PreviewAction;
