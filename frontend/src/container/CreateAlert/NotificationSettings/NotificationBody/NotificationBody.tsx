import { useCallback } from 'react';
import { Switch } from '@signozhq/ui/switch';

import { useCreateAlertState } from '../../context';
import NotificationBodyEditor from './NotificationBodyEditor';
import TemplatesIntroDialog from './TemplatesIntroDialog';
import useNotificationBody from './useNotificationBody';

import styles from './NotificationBody.module.scss';

/** The notification message as a template body, with notification templates on. */
function NotificationBody(): JSX.Element {
	const { notificationSettings, setNotificationSettings } =
		useCreateAlertState();
	const notificationBody = useNotificationBody();

	const onChangeBody = useCallback(
		(body: string): void =>
			setNotificationSettings({ type: 'SET_NOTIFICATION_BODY', payload: body }),
		[setNotificationSettings],
	);
	const onChangeIncludeSamples = useCallback(
		(checked: boolean): void =>
			setNotificationSettings({ type: 'SET_INCLUDE_SAMPLES', payload: checked }),
		[setNotificationSettings],
	);

	return (
		<div className={styles.body} data-testid="notification-body-section">
			<TemplatesIntroDialog />
			<NotificationBodyEditor value={notificationBody} onChange={onChangeBody} />
			<Switch
				color="primary"
				textPlacement="right"
				value={notificationSettings.includeSamples}
				onChange={onChangeIncludeSamples}
				description="Attach the log or trace that breached the threshold, when one can be identified."
				testId="notification-include-samples"
			>
				Include sample logs and traces
			</Switch>
		</div>
	);
}

export default NotificationBody;
