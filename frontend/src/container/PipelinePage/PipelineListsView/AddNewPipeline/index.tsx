import React, { useCallback, useMemo } from 'react';
import { FormProvider, UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@signozhq/ui/button';
import { Dialog } from '@signozhq/ui/dialog';
import { Form } from '@signozhq/ui/form';
import { useAppContext } from 'providers/App/App';
import { ActionMode, ActionType, PipelineData } from 'types/api/pipeline/def';
import { v4 } from 'uuid';

import { getEditedDataSource, getRecordIndex } from '../utils';
import { PipelineFormValues } from './types';
import { renderPipelineForm } from './utils';

const FORM_ID = 'add-new-pipeline';

function AddNewPipeline({
	form,
	isActionType,
	setActionType,
	selectedPipelineData,
	setShowSaveButton,
	setCurrPipelineData,
	currPipelineData,
}: AddNewPipelineProps): JSX.Element {
	const { t } = useTranslation('pipeline');
	const { user } = useAppContext();

	const isEdit = isActionType === 'edit-pipeline';
	const isAdd = isActionType === 'add-pipeline';

	const onFinish = (values: PipelineFormValues): void => {
		const newPipeLineData: PipelineData = {
			id: v4(),
			orderId: (currPipelineData?.length || 0) + 1,
			createdAt: new Date().toISOString(),
			createdBy: user?.displayName || '',
			name: values.name,
			alias: values.name.replace(/\s/g, ''),
			description: values.description,
			filter: values.filter,
			config: [],
			enabled: true,
		};

		if (isEdit && selectedPipelineData) {
			const findRecordIndex = getRecordIndex(
				currPipelineData,
				selectedPipelineData,
				'id',
			);
			const updatedPipelineData: PipelineData = {
				...currPipelineData[findRecordIndex],
				...values,
			};

			const editedPipelineData = getEditedDataSource(
				currPipelineData,
				selectedPipelineData,
				'id',
				updatedPipelineData,
			);

			setCurrPipelineData(editedPipelineData);
		}
		if (isAdd) {
			setCurrPipelineData((prevState) => {
				if (prevState) {
					return [...prevState, newPipeLineData];
				}
				return [newPipeLineData];
			});
		}
		setActionType(undefined);
	};

	const onCancelModalHandler = (): void => {
		setActionType(undefined);
	};

	const modalTitle = useMemo(
		(): string =>
			isEdit
				? `${t('edit_pipeline')} : ${selectedPipelineData?.name}`
				: t('create_pipeline'),
		[isEdit, selectedPipelineData?.name, t],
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
			onClose={onCancelModalHandler}
			footerSuffix={
				<>
					<Button
						size="md"
						variant="outlined"
						color="secondary"
						onClick={onCancelModalHandler}
					>
						{t('cancel')}
					</Button>
					<Button
						size="md"
						type="submit"
						form={FORM_ID}
						variant="solid"
						color="primary"
						onClick={onOkModalHandler}
					>
						{isEdit ? t('update') : t('create')}
					</Button>
				</>
			}
		>
			<FormProvider {...form}>
				<Form
					id={FORM_ID}
					autoComplete="off"
					onSubmit={form.handleSubmit(onFinish)}
				>
					{renderPipelineForm()}
				</Form>
			</FormProvider>
		</Dialog>
	);
}

interface AddNewPipelineProps {
	form: UseFormReturn<PipelineFormValues>;
	isActionType: string;
	setActionType: (actionType?: ActionType) => void;
	selectedPipelineData: PipelineData | undefined;
	setShowSaveButton: (actionMode: ActionMode) => void;
	setCurrPipelineData: (
		value: React.SetStateAction<Array<PipelineData>>,
	) => void;
	currPipelineData: Array<PipelineData>;
}

export default AddNewPipeline;
