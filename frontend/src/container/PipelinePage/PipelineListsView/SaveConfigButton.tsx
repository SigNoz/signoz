import { useTranslation } from 'react-i18next';
import { Button } from '@signozhq/ui/button';

import { SaveConfigWrapper } from './styles';

function SaveConfigButton({
	showSaveButton,
	onSaveConfigurationHandler,
	onCancelConfigurationHandler,
}: SaveConfigButtonTypes): JSX.Element {
	const { t } = useTranslation('pipeline');

	return (
		<SaveConfigWrapper>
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
		</SaveConfigWrapper>
	);
}
export interface SaveConfigButtonTypes {
	showSaveButton: boolean;
	onSaveConfigurationHandler: VoidFunction;
	onCancelConfigurationHandler: VoidFunction;
}

export default SaveConfigButton;
