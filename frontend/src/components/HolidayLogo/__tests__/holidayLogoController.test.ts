import {
	canPlayHolidayLogo,
	HolidayLogoPlayer,
	mountHolidayLogo,
} from '../holidayLogoController';

type FakeMediaQuery = MediaQueryList & { set: (matches: boolean) => void };

function fakeMediaQuery(initial: boolean): FakeMediaQuery {
	const listeners = new Set<() => void>();
	const query = {
		matches: initial,
		addEventListener: (_: string, listener: () => void) =>
			listeners.add(listener),
		removeEventListener: (_: string, listener: () => void) =>
			listeners.delete(listener),
		set(next: boolean) {
			query.matches = next;
			listeners.forEach((listener) => listener());
		},
	};
	return query as unknown as FakeMediaQuery;
}

function createPlayer(): HolidayLogoPlayer {
	return Object.assign(document.createElement('div'), {
		play: jest.fn(),
		pause: jest.fn(),
		seek: jest.fn(),
	});
}

function pointer(
	target: HTMLElement,
	type: 'pointerenter' | 'pointerleave',
	pointerType = 'mouse',
): void {
	const event = new Event(type);
	Object.defineProperty(event, 'pointerType', { value: pointerType });
	target.dispatchEvent(event);
}

let keyCount = 0;

describe('mountHolidayLogo', () => {
	let reducedMotion: FakeMediaQuery;
	let finePointer: FakeMediaQuery;
	let trigger: HTMLElement;
	let player: HolidayLogoPlayer;
	let key: string;

	const mount = () => mountHolidayLogo({ trigger, player });
	const isPlaying = () => trigger.dataset.holidayLogo === 'playing';

	beforeEach(() => {
		jest.useFakeTimers();
		sessionStorage.clear();
		keyCount += 1;
		key = `holiday-logo-test-${keyCount}`;
		reducedMotion = fakeMediaQuery(false);
		finePointer = fakeMediaQuery(true);
		jest
			.spyOn(window, 'matchMedia')
			.mockImplementation((query: string) =>
				query.includes('reduced-motion') ? reducedMotion : finePointer,
			);
		trigger = document.createElement('a');
		player = createPlayer();
		trigger.appendChild(player);
		document.body.appendChild(trigger);
	});

	afterEach(() => {
		jest.useRealTimers();
		jest.restoreAllMocks();
		document.body.innerHTML = '';
	});

	it('needs MediaQueryList change events to play', () => {
		expect(canPlayHolidayLogo()).toBe(true);

		jest
			.spyOn(window, 'matchMedia')
			.mockReturnValue({ matches: false } as MediaQueryList);
		expect(canPlayHolidayLogo()).toBe(false);
	});

	describe('intro', () => {
		it('plays once 500 ms after entry and restores the logo when it ends', () => {
			mount().enter(key);

			jest.advanceTimersByTime(499);
			expect(player.play).not.toHaveBeenCalled();

			jest.advanceTimersByTime(1);
			expect(player.play).toHaveBeenCalledWith(true);
			expect(isPlaying()).toBe(true);
			expect(sessionStorage.getItem(key)).toBe('1');

			player.dispatchEvent(new Event('motionend'));
			expect(player.pause).toHaveBeenCalled();
			expect(player.seek).toHaveBeenLastCalledWith(0);
			expect(isPlaying()).toBe(false);
		});

		it('waits for the window load event before starting the delay', () => {
			jest.spyOn(document, 'readyState', 'get').mockReturnValue('loading');
			mount().enter(key);

			jest.advanceTimersByTime(2000);
			expect(player.play).not.toHaveBeenCalled();

			window.dispatchEvent(new Event('load'));
			jest.advanceTimersByTime(500);
			expect(player.play).toHaveBeenCalledTimes(1);
		});

		it('does not replay within the same session but plays for a new experience', () => {
			sessionStorage.setItem(key, '1');
			const controller = mount();

			controller.enter(key);
			jest.advanceTimersByTime(1000);
			expect(player.play).not.toHaveBeenCalled();

			controller.enter(`${key}-next`);
			jest.advanceTimersByTime(500);
			expect(player.play).toHaveBeenCalledTimes(1);
		});

		it('plays only once when two logos share a page', () => {
			const otherTrigger = document.createElement('a');
			const otherPlayer = createPlayer();
			otherTrigger.appendChild(otherPlayer);

			mount().enter(key);
			mountHolidayLogo({ trigger: otherTrigger, player: otherPlayer }).enter(key);
			jest.advanceTimersByTime(500);

			expect(player.play).toHaveBeenCalledTimes(1);
			expect(otherPlayer.play).not.toHaveBeenCalled();
		});

		it('keeps playing when the pointer leaves', () => {
			mount().enter(key);
			jest.advanceTimersByTime(500);

			pointer(trigger, 'pointerenter');
			pointer(trigger, 'pointerleave');

			expect(player.play).toHaveBeenCalledTimes(1);
			expect(player.pause).not.toHaveBeenCalled();
			expect(isPlaying()).toBe(true);
		});

		it('still plays once when sessionStorage is unavailable', () => {
			jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
				throw new Error('blocked');
			});
			jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
				throw new Error('blocked');
			});
			const controller = mount();

			controller.enter(key);
			jest.advanceTimersByTime(500);
			player.dispatchEvent(new Event('motionend'));
			controller.enter(key);
			jest.advanceTimersByTime(500);

			expect(player.play).toHaveBeenCalledTimes(1);
		});
	});

	describe('hover', () => {
		it('is ignored while the intro is pending', () => {
			mount().enter(key);

			pointer(trigger, 'pointerenter');
			expect(player.play).not.toHaveBeenCalled();
		});

		it('plays once and does not restart while playing', () => {
			mount();

			pointer(trigger, 'pointerenter');
			pointer(trigger, 'pointerenter');

			expect(player.play).toHaveBeenCalledTimes(1);
			expect(isPlaying()).toBe(true);
		});

		it('resets on leave and restarts from the beginning on re-entry', () => {
			mount();

			pointer(trigger, 'pointerenter');
			pointer(trigger, 'pointerleave');
			expect(player.seek).toHaveBeenLastCalledWith(0);
			expect(isPlaying()).toBe(false);

			pointer(trigger, 'pointerenter');
			expect(player.play).toHaveBeenCalledTimes(2);
			expect(player.play).toHaveBeenLastCalledWith(true);
		});

		it('ignores touch and coarse pointers', () => {
			mount();

			pointer(trigger, 'pointerenter', 'touch');
			finePointer.set(false);
			pointer(trigger, 'pointerenter', 'mouse');

			expect(player.play).not.toHaveBeenCalled();
		});
	});

	describe('reduced motion', () => {
		it('keeps the static logo', () => {
			reducedMotion.set(true);
			mount().enter(key);
			jest.advanceTimersByTime(1000);
			pointer(trigger, 'pointerenter');

			expect(player.play).not.toHaveBeenCalled();
			expect(isPlaying()).toBe(false);
		});

		it('resets playback when the preference changes', () => {
			mount();
			pointer(trigger, 'pointerenter');

			reducedMotion.set(true);

			expect(player.pause).toHaveBeenCalled();
			expect(isPlaying()).toBe(false);
		});
	});
});
