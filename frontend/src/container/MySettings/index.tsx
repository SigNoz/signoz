import { useEffect, useState } from 'react';
import { useMutation } from 'react-query';
import { Badge } from '@signozhq/ui/badge';
import { Switch } from '@signozhq/ui/switch';
import { ToggleGroup } from '@signozhq/ui/toggle-group';
import setLocalStorageApi from 'api/browser/localstorage/set';
import logEvent from 'api/common/logEvent';
import updateUserPreference from 'api/v1/user/preferences/name/update';
import { AxiosError } from 'axios';
import { USER_PREFERENCES } from 'constants/userPreferences';
import useThemeMode, { useIsDarkMode, useSystemTheme } from 'hooks/useDarkMode';
import { useNotifications } from 'hooks/useNotifications';
import { MonitorCog, Moon, Sun } from '@signozhq/icons';
import { useAppContext } from 'providers/App/App';
import { UserPreference } from 'types/api/preferences/preference';
import { showErrorNotification } from 'utils/error';

import DateFormatPreference from './DateFormatPreference/DateFormatPreference';
import LicenseSection from './LicenseSection';
import TimezoneAdaptation from './TimezoneAdaptation/TimezoneAdaptation';
import UserInfo from './UserInfo';

import './MySettings.styles.scss';

function MySettings(): JSX.Element {
	const isDarkMode = useIsDarkMode();
	const { userPreferences, updateUserPreferenceInContext } = useAppContext();
	const { toggleTheme, autoSwitch, setAutoSwitch } = useThemeMode();
	const systemTheme = useSystemTheme();
	const { notifications } = useNotifications();

	const [sideNavPinned, setSideNavPinned] = useState(false);

	useEffect(() => {
		if (userPreferences) {
			setSideNavPinned(
				userPreferences.find(
					(preference) => preference.name === USER_PREFERENCES.SIDENAV_PINNED,
				)?.value as boolean,
			);
		}
	}, [userPreferences]);

	const {
		mutate: updateUserPreferenceMutation,
		isLoading: isUpdatingUserPreference,
	} = useMutation(updateUserPreference, {
		onSuccess: () => {
			// No need to do anything on success since we've already updated the state optimistically
		},
		onError: (error) => {
			showErrorNotification(notifications, error as AxiosError);
		},
	});

	const themeOptions = [
		{
			label: (
				<div className="theme-option">
					<Moon data-testid="dark-theme-icon" size={12} /> Dark{' '}
				</div>
			),
			value: 'dark',
		},
		{
			label: (
				<div className="theme-option">
					<Sun size={12} data-testid="light-theme-icon" /> Light{' '}
					<Badge variant="solid" color="primary">
						Beta
					</Badge>
				</div>
			),
			value: 'light',
		},
		{
			label: (
				<div className="theme-option">
					<MonitorCog size={12} data-testid="auto-theme-icon" /> System{' '}
				</div>
			),
			value: 'auto',
		},
	];

	const [theme, setTheme] = useState(() => {
		if (autoSwitch) {
			return 'auto';
		}
		return isDarkMode ? 'dark' : 'light';
	});

	const handleThemeChange = (value: string): void => {
		logEvent('Account Settings: Theme Changed', {
			theme: value,
		});
		setTheme(value);

		if (value === 'auto') {
			setAutoSwitch(true);
		} else {
			setAutoSwitch(false);
			// Only toggle if the current theme is different from the target
			const targetIsDark = value === 'dark';
			if (targetIsDark !== isDarkMode) {
				toggleTheme();
			}
		}
	};

	useEffect(() => {
		if (autoSwitch) {
			setTheme('auto');
			return;
		}

		if (isDarkMode) {
			setTheme('dark');
		} else {
			setTheme('light');
		}
	}, [autoSwitch, isDarkMode]);

	const handleSideNavPinnedChange = (checked: boolean): void => {
		logEvent('Account Settings: Sidebar Pinned Changed', {
			pinned: checked,
		});
		// Optimistically update the UI
		setSideNavPinned(checked);

		// Save to localStorage immediately for instant feedback
		setLocalStorageApi(USER_PREFERENCES.SIDENAV_PINNED, checked.toString());

		// Update the context immediately
		const save = {
			name: USER_PREFERENCES.SIDENAV_PINNED,
			value: checked,
		};
		updateUserPreferenceInContext(save as UserPreference);

		// Make the API call in the background
		updateUserPreferenceMutation(
			{
				name: USER_PREFERENCES.SIDENAV_PINNED,
				value: checked,
			},
			{
				onError: (error) => {
					// Revert the state if the API call fails
					setSideNavPinned(!checked);
					updateUserPreferenceInContext({
						name: USER_PREFERENCES.SIDENAV_PINNED,
						value: !checked,
					} as UserPreference);
					// Also revert localStorage
					setLocalStorageApi(USER_PREFERENCES.SIDENAV_PINNED, (!checked).toString());
					showErrorNotification(notifications, error as AxiosError);
				},
			},
		);
	};

	return (
		<div className="my-settings-container">
			<div className="user-info-section">
				<div className="user-info-section-header">
					<div className="user-info-section-title">Account </div>

					<div className="user-info-section-subtitle">
						Manage your account settings.
					</div>
				</div>

				<div className="user-info-container">
					<UserInfo />
				</div>
			</div>

			<div className="user-preference-section">
				<div className="user-preference-section-header">
					<div className="user-preference-section-title">User Preferences</div>

					<div className="user-preference-section-subtitle">
						Tailor the SigNoz console to work according to your needs.
					</div>
				</div>

				<div className="user-preference-section-content">
					<div className="user-preference-section-content-item theme-selector">
						<div className="user-preference-section-content-item-title-action">
							Select your theme
							<ToggleGroup
								variant="outlined"
								color="secondary"
								size="sm"
								type="single"
								onChange={handleThemeChange}
								value={theme}
								testId="theme-selector"
								items={themeOptions}
							/>
						</div>

						<div className="user-preference-section-content-item-description">
							Select if SigNoz&apos;s appearance should be light, dark, or
							automatically follow your system preference
						</div>

						{autoSwitch && (
							<div className="auto-theme-info">
								<div className="auto-theme-status">
									Currently following system theme:{' '}
									<strong>{systemTheme === 'dark' ? 'Dark' : 'Light'}</strong>
								</div>
							</div>
						)}
					</div>

					<TimezoneAdaptation />

					<DateFormatPreference />

					<div className="user-preference-section-content-item">
						<div className="user-preference-section-content-item-title-action">
							Keep the primary sidebar always open{' '}
							<Switch
								color="primary"
								textPlacement="right"
								value={sideNavPinned}
								onChange={handleSideNavPinnedChange}
								disabled={isUpdatingUserPreference}
								disabledTooltip="Saving your preference"
								testId="side-nav-pinned-switch"
							/>
						</div>

						<div className="user-preference-section-content-item-description">
							Keep the primary sidebar always open by default, unless collapsed with
							the keyboard shortcut
						</div>
					</div>
				</div>
			</div>

			<LicenseSection />
		</div>
	);
}

export default MySettings;
