import { useCallback } from 'react';
import { Switch } from '@signozhq/ui/switch';

import { useCreateAlertState } from '../../context';
import { hasLegacyAnnotations } from '../../Footer/utils';
import LegacyAnnotations from './LegacyAnnotations';
import NotificationBodyEditor from './NotificationBodyEditor';
import TemplatesIntroDialog from './TemplatesIntroDialog';

import styles from './NotificationBody.module.scss';

/** The notification message as a template body, with notification templates on. */
function NotificationBody(): JSX.Element {
	const { notificationSettings, setNotificationSettings, isEditMode } =
		useCreateAlertState();

	const onChangeBody = useCallback(
		(body: string): void =>
			setNotificationSettings({ type: 'SET_NOTIFICATION_BODY', payload: body }),
		[setNotificationSettings],
	);

	return (
		<div className={styles.body} data-testid="notification-body-section">
			<TemplatesIntroDialog />
			<NotificationBodyEditor
				value={notificationSettings.notificationBody}
				onChange={onChangeBody}
			/>
			{isEditMode &&
				hasLegacyAnnotations(notificationSettings.legacyAnnotations) && (
					<LegacyAnnotations
						annotations={notificationSettings.legacyAnnotations}
						usesChannelFormat={notificationSettings.notificationBody.trim() === ''}
					/>
				)}
			<Switch
				color="primary"
				textPlacement="right"
				value={notificationSettings.includeSamples}
				onChange={(checked): void =>
					setNotificationSettings({
						type: 'SET_INCLUDE_SAMPLES',
						payload: checked,
					})
				}
				description="Attach the log or trace that breached the threshold, when one can be identified."
				testId="notification-include-samples"
			>
				Include sample logs and traces
			</Switch>
		</div>
	);
}

export default NotificationBody;
