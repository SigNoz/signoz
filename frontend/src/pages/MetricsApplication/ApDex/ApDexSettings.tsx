import { useState } from 'react';
import { X } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Input } from '@signozhq/ui/input';
import { Typography } from '@signozhq/ui/typography';
import Spinner from 'components/Spinner';
import TextToolTip from 'components/TextToolTip';
import {
	apDexToolTipText,
	apDexToolTipUrl,
	apDexToolTipUrlText,
} from 'constants/apDex';
import { themeColors } from 'constants/theme';
import { useSetApDexSettings } from 'hooks/apDex/useSetApDexSettings';
import { useNotifications } from 'hooks/useNotifications';

import { APPLICATION_SETTINGS } from '../constants';
import { onSaveApDexSettings } from '../utils';
import { ApDexSettingsProps } from './types';

import styles from './ApDexSettings.module.scss';

function ApDexSettings({
	servicename,
	handlePopOverClose,
	isLoading,
	data,
	refetchGetApDexSetting,
}: ApDexSettingsProps): JSX.Element {
	const [thresholdValue, setThresholdValue] = useState(() => {
		if (data) {
			return data.data[0].threshold;
		}
		return 0;
	});
	const { notifications } = useNotifications();

	const { isLoading: isApDexLoading, mutateAsync } = useSetApDexSettings({
		servicename,
		threshold: thresholdValue,
		excludeStatusCode: '',
	});

	const handleThreadholdChange = (value: number | null): void => {
		if (value !== null) {
			setThresholdValue(value);
		}
	};

	if (isLoading) {
		return (
			<Spinner
				height="5vh"
				tip="Loading..."
				style={{ color: themeColors.white }}
			/>
		);
	}

	return (
		<div className={styles.container}>
			<div className={styles.header}>
				<span>{APPLICATION_SETTINGS}</span>
				<Button
					variant="ghost"
					color="secondary"
					size="sm"
					icon
					aria-label="Close"
					onClick={handlePopOverClose}
				>
					<X size="lg" />
				</Button>
			</div>
			<div className={styles.threshold}>
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="inherit"
					as="p"
					width="24rem"
					marginY={4}
					textOverflow="wrap"
				>
					Apdex threshold (in seconds){' '}
					<TextToolTip
						text={apDexToolTipText}
						url={apDexToolTipUrl}
						useFilledIcon={false}
						urlText={apDexToolTipUrlText}
					/>
				</Typography>
				<Input.Number
					value={thresholdValue}
					onChange={handleThreadholdChange}
					min={0}
					step={0.1}
					width={90}
				/>
			</div>
			{/* TODO: Add this feature later when backend is ready to support it. */}
			{/* <ExcludeErrorCodeContainer>
				<Typography.Text>
					Exclude following error codes from error rate calculation
				</Typography.Text>
				<Input placeholder="e.g. 406, 418" />
			</ExcludeErrorCodeContainer> */}
			<div className={styles.actions}>
				<Button
					variant="outlined"
					color="secondary"
					size="md"
					onClick={handlePopOverClose}
				>
					Cancel
				</Button>
				<Button
					variant="solid"
					color="primary"
					size="md"
					onClick={onSaveApDexSettings({
						handlePopOverClose,
						mutateAsync,
						notifications,
						refetchGetApDexSetting,
						servicename,
						thresholdValue,
					})}
					loading={isApDexLoading}
				>
					Save
				</Button>
			</div>
		</div>
	);
}

ApDexSettings.defaultProps = {
	isLoading: undefined,
	data: undefined,
	refetchGetApDexSetting: undefined,
};

export default ApDexSettings;
