import type { HolidayLogoPlayer } from './holidayLogoController';

declare global {
	interface HTMLElementTagNameMap {
		'signoz-holiday-icon': HolidayLogoPlayer;
	}
}
