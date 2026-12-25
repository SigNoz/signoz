import { Button } from 'antd';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import logEvent from 'api/common/logEvent';
import TextToolTip from 'components/TextToolTip';
import { ActionMode, ActionType, Pipeline } from 'types/api/pipeline/def';

import { checkDataLength } from '../utils';
import { PencilLine, Plus } from '@signozhq/icons';
import Flex from 'periscope/components/Flex/Flex';
import pageStyles from 'container/PipelinePage/PipelinePage.module.scss';

function CreatePipelineButton({
	setActionType,
	isActionMode,
	setActionMode,
	pipelineData,
}: CreatePipelineButtonProps): JSX.Element {
	const { t } = useTranslation(['pipeline']);

	const isAddNewPipelineVisible = useMemo(
		() => checkDataLength(pipelineData?.pipelines),
		[pipelineData?.pipelines],
	);
	const isDisabled = isActionMode === ActionMode.Editing;

	const onEnterEditMode = (): void => {
		setActionMode(ActionMode.Editing);

		logEvent('Logs: Pipelines: Entered Edit Mode', {
			source: 'signoz-ui',
		});
	};
	const onAddNewPipeline = (): void => {
		setActionMode(ActionMode.Editing);
		setActionType(ActionType.AddPipeline);

		logEvent('Logs: Pipelines: Clicked Add New Pipeline', {
			source: 'signoz-ui',
		});
	};

	return (
		<div className={pageStyles.buttonContainer}>
			<TextToolTip
				text={t('learn_more')}
				url="https://signoz.io/docs/logs-pipelines/introduction/?utm_source=product&utm_medium=pipelines-tab"
			/>
			{isAddNewPipelineVisible && (
				<Button
					className={pageStyles.customButton}
					onClick={onEnterEditMode}
					disabled={isDisabled}
				>
					<Flex align="center" gap={4}>
						<PencilLine size="md" />
						{t('enter_edit_mode')}
					</Flex>
				</Button>
			)}
			{!isAddNewPipelineVisible && (
				<Button
					className={pageStyles.customButton}
					icon={<Plus />}
					onClick={onAddNewPipeline}
					type="primary"
				>
					{t('new_pipeline')}
				</Button>
			)}
		</div>
	);
}

interface CreatePipelineButtonProps {
	setActionType: (actionType: string) => void;
	isActionMode: string;
	setActionMode: (actionMode: string) => void;
	pipelineData: Pipeline;
}

export default CreatePipelineButton;
