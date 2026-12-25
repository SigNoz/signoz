import { useTranslation } from 'react-i18next';
import listStyles from 'container/PipelinePage/PipelineListsView/PipelineListsView.module.scss';
import { Button } from '@signozhq/ui/button';

function SaveConfigButton({
	showSaveButton,
	onSaveConfigurationHandler,
	onCancelConfigurationHandler,
}: SaveConfigButtonTypes): JSX.Element {
	const { t } = useTranslation('pipeline');

	return (
		<div className={listStyles.saveConfig}>
			{showSaveButton && (
				<Button
					size="md"
					variant="solid"
					color="primary"
					type="submit"
					onClick={onSaveConfigurationHandler}
				>
					{t('save_configuration')}
				</Button>
			)}
			<Button
				size="md"
				variant="outlined"
				color="secondary"
				onClick={onCancelConfigurationHandler}
			>
				{t('cancel')}
			</Button>
		</div>
	);
}
export interface SaveConfigButtonTypes {
	showSaveButton: boolean;
	onSaveConfigurationHandler: VoidFunction;
	onCancelConfigurationHandler: VoidFunction;
}

export default SaveConfigButton;
