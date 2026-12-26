import { useEffect } from 'react';
import { Button } from '@signozhq/ui/button';
import { Popover, usePopoverHandle } from '@signozhq/ui/popover';
import { useAppParams } from 'lib/router/useAppParams';
import { useGetApDexSettings } from 'hooks/apDex/useGetApDexSettings';
import { useNotifications } from 'hooks/useNotifications';

import ApDexSettings from './ApDexSettings';
import { Settings } from '@signozhq/icons';

function ApDexApplication(): JSX.Element {
	const { servicename: encodedServiceName } = useAppParams<'servicename'>();
	const servicename = decodeURIComponent(encodedServiceName || '');

	const {
		data,
		isLoading,
		error,
		refetch: refetchGetApDexSetting,
	} = useGetApDexSettings(servicename);
	const handle = usePopoverHandle();
	const { notifications } = useNotifications();

	useEffect(() => {
		if (error) {
			notifications.error({
				message: error.getErrorCode(),
				description: error.getErrorMessage(),
			});
		}
	}, [error, notifications]);

	const handlePopOverClose = (): void => {
		handle.close();
	};

	return (
		<div className="ap-dex-settings-popover-content">
			<Popover
				handle={handle}
				side="bottom"
				align="end"
				width={460}
				maxWidth={460}
				nativeButton
				trigger={
					<Button
						variant="outlined"
						color="secondary"
						size="md"
						prefix={<Settings size="md" />}
					>
						Settings
					</Button>
				}
			>
				<ApDexSettings
					servicename={servicename}
					handlePopOverClose={handlePopOverClose}
					isLoading={isLoading}
					data={data}
					refetchGetApDexSetting={refetchGetApDexSetting}
				/>
			</Popover>
		</div>
	);
}

export default ApDexApplication;
