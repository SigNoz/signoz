import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@signozhq/ui/button';
import { Dialog } from '@signozhq/ui/dialog';
import {
	ActionMode,
	ActionType,
	PipelineData,
	ProcessorData,
} from 'types/api/pipeline/def';
import { v4 } from 'uuid';

import { getEditedDataSource, getRecordIndex } from '../utils';
import { ProcessorFormValues } from './config';
import ProcessorDialogForm from './ProcessorDialogForm';

const FORM_ID = 'add-new-processor';

function AddNewProcessor({
	isActionType,
	setActionType,
	selectedProcessorData,
	setShowSaveButton,
	expandedPipelineData,
	setExpandedPipelineData,
}: AddNewProcessorProps): JSX.Element {
	const { t } = useTranslation('pipeline');

	const isEdit = isActionType === 'edit-processor';
	const isAdd = isActionType === 'add-processor';

	const onSubmit = (
		processorType: string,
		values: ProcessorFormValues & { name: string },
	): void => {
		const totalDataLength = expandedPipelineData?.config?.length || 0;

		const newProcessorData = {
			id: v4(),
			orderId: Number(totalDataLength || 0) + 1,
			type: processorType,
			enabled: true,
			...values,
		};

		if (isEdit && selectedProcessorData && expandedPipelineData?.config) {
			const findRecordIndex = getRecordIndex(
				expandedPipelineData?.config,
				selectedProcessorData,
				'id',
			);

			const processorData = expandedPipelineData?.config?.[findRecordIndex];

			const updatedProcessorData = {
				id: processorData?.id || v4(),
				orderId: processorData?.orderId,
				type: processorType,
				enabled: processorData?.enabled,
				output: processorData?.output,
				...values,
			};

			const editedData = getEditedDataSource(
				expandedPipelineData.config,
				selectedProcessorData,
				'name',
				updatedProcessorData,
			);

			const modifiedProcessorData = { ...expandedPipelineData };

			modifiedProcessorData.config = editedData;

			setExpandedPipelineData(modifiedProcessorData);
		}
		if (isAdd && expandedPipelineData) {
			const modifiedProcessorData = {
				...expandedPipelineData,
			};
			if (
				modifiedProcessorData.config !== undefined &&
				modifiedProcessorData.config
			) {
				modifiedProcessorData.config = [
					...modifiedProcessorData.config,
					newProcessorData,
				];
				if (totalDataLength > 0) {
					modifiedProcessorData.config[totalDataLength - 1].output =
						newProcessorData.id;
				}
			}
			setExpandedPipelineData(modifiedProcessorData);
		}
		setActionType(undefined);
	};

	const onCancelModal = (): void => {
		setActionType(undefined);
	};

	const modalTitle = useMemo(
		(): string =>
			isEdit
				? `${t('edit_processor')} ${selectedProcessorData?.name}`
				: t('create_processor'),
		[isEdit, selectedProcessorData?.name, t],
	);

	const onOkModalHandler = useCallback(
		() => setShowSaveButton(ActionMode.Editing),
		[setShowSaveButton],
	);

	const isOpen = useMemo(() => isEdit || isAdd, [isAdd, isEdit]);

	return (
		<Dialog
			title={modalTitle}
			open={isOpen}
			width="extra-wide"
			onClose={onCancelModal}
			footerSuffix={
				<>
					<Button
						size="md"
						variant="outlined"
						color="secondary"
						onClick={onCancelModal}
					>
						{t('cancel')}
					</Button>
					<Button
						size="md"
						variant="solid"
						color="primary"
						type="submit"
						form={FORM_ID}
						onClick={onOkModalHandler}
					>
						{isEdit ? t('update') : t('create')}
					</Button>
				</>
			}
		>
			<ProcessorDialogForm
				id={FORM_ID}
				isAdd={isAdd}
				selectedProcessorData={selectedProcessorData}
				processors={expandedPipelineData?.config}
				onSubmit={onSubmit}
			/>
		</Dialog>
	);
}

AddNewProcessor.defaultProps = {
	selectedProcessorData: undefined,
	expandedPipelineData: {},
};

interface AddNewProcessorProps {
	isActionType: string;
	setActionType: (actionType?: ActionType) => void;
	selectedProcessorData?: ProcessorData;
	setShowSaveButton: (actionMode: ActionMode) => void;
	expandedPipelineData?: PipelineData;
	setExpandedPipelineData: (data: PipelineData) => void;
}

export default AddNewProcessor;
