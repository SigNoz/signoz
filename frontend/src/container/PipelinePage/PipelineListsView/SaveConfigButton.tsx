import { useTranslation } from 'react-i18next';
import { Button } from 'antd';
import listStyles from 'container/PipelinePage/PipelineListsView/PipelineListsView.module.scss';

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
					key="submit"
					type="primary"
					htmlType="submit"
					onClick={onSaveConfigurationHandler}
				>
					{t('save_configuration')}
				</Button>
			)}
			<Button key="cancel" onClick={onCancelConfigurationHandler}>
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
