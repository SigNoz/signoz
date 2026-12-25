import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAppPathname } from 'lib/router/useAppPathname';
import { Check, ChevronDown } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Checkbox } from '@signozhq/ui/checkbox';
import { Popover } from '@signozhq/ui/popover';
import { Typography } from '@signozhq/ui/typography';
import get from 'api/browser/localstorage/get';
import set from 'api/browser/localstorage/set';
import { DASHBOARD_TIME_IN_DURATION } from 'constants/app';
import useUrlQuery from 'hooks/useUrlQuery';
import _omit from 'lodash-es/omit';
import { useAppSelectedTime } from 'store/globalTime/appTimeHooks';
import {
	setAutoRefreshInterval,
	useGlobalTimeStore,
} from 'store/globalTime/globalTimeStore';

import { refreshIntervalOptions } from './constants';
import { useAutoRefreshTick } from './useAutoRefreshTick';

import './AutoRefreshV2.styles.scss';

const DEFAULT_REFRESH_INTERVAL = '30s';

function AutoRefresh({
	disabled = false,
	showAutoRefreshBtnPrimary = true,
}: AutoRefreshProps): JSX.Element {
	const selectedTime = useAppSelectedTime();
	const isAutoRefreshDisabled = useGlobalTimeStore(
		(state) => state.isAutoRefreshDisabled,
	);
	const pathname = useAppPathname();

	const isDisabled = useMemo(
		() => disabled || isAutoRefreshDisabled || selectedTime === 'custom',
		[isAutoRefreshDisabled, disabled, selectedTime],
	);

	const localStorageData = JSON.parse(get(DASHBOARD_TIME_IN_DURATION) || '{}');

	const localStorageValue = useMemo(
		() => localStorageData[pathname],
		[pathname, localStorageData],
	);

	const [isAutoRefreshEnabled, setIsAutoRefreshfreshEnabled] = useState<boolean>(
		Boolean(localStorageValue),
	);

	useEffect(() => {
		const isAutoRefreshEnabled = Boolean(localStorageValue);
		setAutoRefreshInterval(localStorageValue);
		setIsAutoRefreshfreshEnabled(isAutoRefreshEnabled);
	}, [localStorageValue]);

	const params = useUrlQuery();

	const defaultOption = useMemo(
		() =>
			refreshIntervalOptions.find(
				(option) => option.key === DEFAULT_REFRESH_INTERVAL,
			),
		[],
	);

	const [selectedOption, setSelectedOption] = useState<string>(
		localStorageValue || refreshIntervalOptions[0].key,
	);

	useEffect(() => {
		setSelectedOption(localStorageValue || refreshIntervalOptions[0].key);
	}, [localStorageValue, params, defaultOption]);

	const getOption = useMemo(
		() => refreshIntervalOptions.find((option) => option.key === selectedOption),
		[selectedOption],
	);

	useAutoRefreshTick(
		!isDisabled && isAutoRefreshEnabled && selectedOption !== 'off',
		getOption?.value || 0,
	);

	const onChangeHandler = useCallback(
		(selectedValue: string) => {
			setSelectedOption(selectedValue);
			params.set(DASHBOARD_TIME_IN_DURATION, selectedValue);
			set(
				DASHBOARD_TIME_IN_DURATION,
				JSON.stringify({ ...localStorageData, [pathname]: selectedValue }),
			);
			setIsAutoRefreshfreshEnabled(true);
		},
		[params, pathname, localStorageData],
	);

	const onChangeAutoRefreshHandler = useCallback(
		(value: boolean | 'indeterminate') => {
			const checked = value === true;
			if (!checked) {
				// remove the path from localstorage
				set(
					DASHBOARD_TIME_IN_DURATION,
					JSON.stringify(_omit(localStorageData, pathname)),
				);
			} else {
				// When enabling auto-refresh, set to DEFAULT_REFRESH_INTERVAL if no previous preference
				const refreshInterval = localStorageValue || defaultOption?.key;
				set(
					DASHBOARD_TIME_IN_DURATION,
					JSON.stringify({ ...localStorageData, [pathname]: refreshInterval }),
				);
				setSelectedOption(refreshInterval);
			}
			setIsAutoRefreshfreshEnabled(checked);
		},
		[localStorageData, pathname, localStorageValue, defaultOption],
	);

	if (selectedTime === 'custom') {
		return <></>;
	}

	return (
		<Popover
			side="bottom"
			align="end"
			width={187}
			nativeButton
			trigger={
				<Button
					icon
					{...(showAutoRefreshBtnPrimary
						? ({ variant: 'solid', color: 'primary' } as const)
						: ({ variant: 'ghost', color: 'secondary' } as const))}
					size="md"
					aria-label="Set auto refresh"
				>
					<span title="Set auto refresh">
						<ChevronDown size={14} />
					</span>
				</Button>
			}
		>
			<div className="auto-refresh-menu">
				<div className="auto-refresh-checkbox">
					<Checkbox
						color="primary"
						onChange={onChangeAutoRefreshHandler}
						value={isAutoRefreshEnabled}
						disabled={isDisabled}
						disabledTooltip="Auto refresh is not available for a custom time range"
					>
						Auto Refresh
					</Checkbox>
				</div>
				<div className="refresh-interval-text">
					<Typography
						variant="uppercase"
						size="base"
						weight="medium"
						color={isDisabled ? 'tertiary' : 'inherit'}
						as="p"
						textOverflow="wrap"
					>
						Refresh Interval
					</Typography>
				</div>
				{refreshIntervalOptions
					.filter((e) => e.label !== 'off')
					.map((option) => (
						<button
							type="button"
							className="refresh-interval-btns"
							key={option.label + option.value}
							onClick={(): void => {
								onChangeHandler(option.key);
							}}
						>
							<Typography
								variant="paragraph"
								size="base"
								weight="regular"
								color="inherit"
								as="span"
								textOverflow="visible"
							>
								{option.label}
							</Typography>
							{option.key === selectedOption ? <Check size={14} /> : null}
						</button>
					))}
			</div>
		</Popover>
	);
}

interface AutoRefreshProps {
	disabled?: boolean;
	showAutoRefreshBtnPrimary?: boolean;
}

export default AutoRefresh;
