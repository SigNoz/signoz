import AlertCondition from './AlertCondition';
import CreateAlertHeader from './CreateAlertHeader';
import Footer from './Footer';
import NotificationSettings from './NotificationSettings';
import QuerySection from './QuerySection';
import { useAlertEditorAssistantContext } from './useAlertEditorAssistantContext';
import { Spinner } from './utils';

function CreateAlertForm(): JSX.Element {
	useAlertEditorAssistantContext({ savedQuery: undefined });

	return (
		<>
			<Spinner />
			<div className="create-alert-v2-container">
				<CreateAlertHeader />
				<QuerySection />
				<AlertCondition />
				<NotificationSettings />
			</div>
			<Footer />
		</>
	);
}

export default CreateAlertForm;
