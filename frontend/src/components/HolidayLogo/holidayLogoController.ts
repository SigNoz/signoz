import getSessionStorage from 'api/browser/sessionstorage/get';
import setSessionStorage from 'api/browser/sessionstorage/set';

export interface HolidayLogoPlayer extends HTMLElement {
	play: (restart?: boolean) => void;
	pause: () => void;
	seek: (fraction: number) => void;
}

export interface HolidayLogoController {
	enter(sessionKey: string): void;
	destroy(): void;
}

interface HolidayLogoOptions {
	trigger: HTMLElement;
	player: HolidayLogoPlayer;
}

const INTRO_DELAY_MS = 500;

const playedWithoutStorage = new Set<string>();

function hasPlayed(key: string): boolean {
	return playedWithoutStorage.has(key) || getSessionStorage(key) === '1';
}

function markPlayed(key: string): void {
	playedWithoutStorage.add(key);
	setSessionStorage(key, '1');
}

export function canPlayHolidayLogo(): boolean {
	return (
		'customElements' in window &&
		typeof window.matchMedia?.('(prefers-reduced-motion: reduce)')
			?.addEventListener === 'function'
	);
}

export function mountHolidayLogo({
	trigger,
	player,
}: HolidayLogoOptions): HolidayLogoController {
	const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
	const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
	let playback: 'intro' | 'hover' | null = null;
	let introKey: string | null = null;
	let introTimer: number | undefined;
	let destroyed = false;

	function reset(): void {
		player.pause();
		player.seek(0);
		delete trigger.dataset.holidayLogo;
		playback = null;
	}

	function destroy(): void {
		if (destroyed) {
			return;
		}
		destroyed = true;
		window.clearTimeout(introTimer);
		window.removeEventListener('load', scheduleIntro);
		trigger.removeEventListener('pointerenter', onPointerEnter);
		trigger.removeEventListener('pointerleave', onPointerLeave);
		player.removeEventListener('motionend', onMotionEnd);
		reducedMotion.removeEventListener('change', onReducedMotionChange);
		reset();
		player.remove();
	}

	function start(kind: 'intro' | 'hover'): void {
		if (playback || reducedMotion.matches) {
			return;
		}
		playback = kind;
		trigger.dataset.holidayLogo = 'playing';
		player.play(true);
	}

	function playIntro(): void {
		const key = introKey;
		introKey = null;
		introTimer = undefined;
		if (!key || hasPlayed(key) || reducedMotion.matches) {
			return;
		}
		markPlayed(key);
		if (playback) {
			playback = 'intro';
		} else {
			start('intro');
		}
	}

	function scheduleIntro(): void {
		window.clearTimeout(introTimer);
		introTimer = window.setTimeout(playIntro, INTRO_DELAY_MS);
	}

	function enter(key: string): void {
		if (destroyed || hasPlayed(key) || reducedMotion.matches) {
			return;
		}
		introKey = key;
		if (document.readyState === 'complete') {
			scheduleIntro();
		} else {
			window.addEventListener('load', scheduleIntro, { once: true });
		}
	}

	function onPointerEnter(event: PointerEvent): void {
		if (introKey || event.pointerType === 'touch' || !finePointer.matches) {
			return;
		}
		start('hover');
	}

	function onPointerLeave(): void {
		if (playback === 'hover') {
			reset();
		}
	}

	function onMotionEnd(): void {
		reset();
	}

	function onReducedMotionChange(): void {
		if (reducedMotion.matches && playback) {
			reset();
		}
	}

	trigger.addEventListener('pointerenter', onPointerEnter);
	trigger.addEventListener('pointerleave', onPointerLeave);
	player.addEventListener('motionend', onMotionEnd);
	reducedMotion.addEventListener('change', onReducedMotionChange);

	return { enter, destroy };
}
