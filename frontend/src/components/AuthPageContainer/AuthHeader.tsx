import { useCallback } from 'react';
import { Button } from '@signozhq/ui/button';
import { LifeBuoy } from '@signozhq/icons';

import HolidayLogo from 'components/HolidayLogo/HolidayLogo';
import { SESSIONSTORAGE } from 'constants/sessionStorage';

import signozBrandLogoUrl from '@/assets/Logos/signoz-brand-logo.svg';

import './AuthHeader.styles.scss';

interface AuthHeaderProps {
	isOnboarding?: boolean;
}

function AuthHeader({ isOnboarding = false }: AuthHeaderProps): JSX.Element {
	const handleGetHelp = useCallback((): void => {
		window.open('https://signoz.io/support/', '_blank');
	}, []);

	return (
		<header className="auth-header">
			<div className="auth-header-logo">
				<img
					src={signozBrandLogoUrl}
					alt="SigNoz"
					className="auth-header-logo-icon"
				/>
				<span className="auth-header-logo-text">SigNoz</span>
				<HolidayLogo
					size={17.5}
					sessionKey={
						isOnboarding
							? SESSIONSTORAGE.HOLIDAY_LOGO_ONBOARDING
							: SESSIONSTORAGE.HOLIDAY_LOGO_AUTH
					}
					className="auth-header-holiday-logo"
				/>
			</div>
			<Button
				size="md"
				prefix={<LifeBuoy size={12} />}
				onClick={handleGetHelp}
				variant="solid"
				color="secondary"
			>
				Get Help
			</Button>
		</header>
	);
}

AuthHeader.defaultProps = {
	isOnboarding: false,
};

export default AuthHeader;
