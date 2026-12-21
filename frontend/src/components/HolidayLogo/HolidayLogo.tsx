import { useEffect, useRef } from 'react';
import cx from 'classnames';

import {
	canPlayHolidayLogo,
	HolidayLogoController,
	mountHolidayLogo,
} from './holidayLogoController';

import './HolidayLogo.styles.scss';

interface HolidayLogoProps {
	size: number;
	sessionKey: string;
	className?: string;
}

function HolidayLogo({
	size,
	sessionKey,
	className,
}: HolidayLogoProps): JSX.Element {
	const overlayRef = useRef<HTMLSpanElement>(null);
	const sessionKeyRef = useRef(sessionKey);
	const controllerRef = useRef<HolidayLogoController | null>(null);

	useEffect(() => {
		const overlay = overlayRef.current;
		const trigger = overlay?.parentElement;
		if (!overlay || !trigger || !canPlayHolidayLogo()) {
			return undefined;
		}

		let cancelled = false;
		const mountPlayer = (): void => {
			if (cancelled) {
				return;
			}
			const player = document.createElement('signoz-holiday-icon');
			player.setAttribute('size', String(size));
			overlay.appendChild(player);
			controllerRef.current = mountHolidayLogo({ trigger, player });
			controllerRef.current.enter(sessionKeyRef.current);
		};
		import('./signoz-holiday-icon.js').then(mountPlayer).catch(() => {});

		return (): void => {
			cancelled = true;
			controllerRef.current?.destroy();
			controllerRef.current = null;
		};
	}, [size]);

	useEffect(() => {
		sessionKeyRef.current = sessionKey;
		controllerRef.current?.enter(sessionKey);
	}, [sessionKey]);

	return (
		<span
			ref={overlayRef}
			aria-hidden="true"
			className={cx('holiday-logo-overlay', className)}
			style={{ width: size, height: size }}
		/>
	);
}

HolidayLogo.defaultProps = {
	className: undefined,
};

export default HolidayLogo;
