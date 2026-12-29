import {
	KnownAssistantSurfaceDTO,
	type ContextStateDTOTime,
} from '@signozhq/noz-client';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { defaultGlobalTimeStore } from 'store/globalTime/globalTimeStore';
import { render } from 'tests/test-utils';

import DateTimeSelection from '../index';

const HOUR_MS = 60 * 60 * 1000;
const initialTimeState = defaultGlobalTimeStore.getState();

function pageTime(): ContextStateDTOTime | undefined {
	return snapshotAssistantContext({
		surface: KnownAssistantSurfaceDTO.servicelist,
		activeViewPath: [],
	})?.state?.time;
}

describe('DateTimeSelectionV2 - assistant page time', () => {
	beforeEach(() => {
		defaultGlobalTimeStore.setState({ selectedTime: '1h' });
	});

	afterEach(() => {
		defaultGlobalTimeStore.setState(initialTimeState, true);
	});

	it('adds the global time to the page', () => {
		render(<DateTimeSelection showAutoRefresh={false} />, undefined, {
			initialRoute: '/services',
		});

		const time = pageTime();
		expect(time).toMatchObject({ mode: 'range', preset: '1h' });
		expect(time?.mode === 'range' ? time.endMs - time.startMs : undefined).toBe(
			HOUR_MS,
		);
	});

	it('leaves the time out when the picker holds its own time in a modal', () => {
		render(
			<DateTimeSelection
				showAutoRefresh={false}
				isModalTimeSelection
				onTimeChange={jest.fn()}
			/>,
			undefined,
			{ initialRoute: '/services' },
		);

		expect(pageTime()).toBeUndefined();
	});
});
