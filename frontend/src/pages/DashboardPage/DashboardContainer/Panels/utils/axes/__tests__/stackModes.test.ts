import { DashboardtypesStackModeDTO } from 'api/generated/services/sigNoz.schemas';

import { resolveStackedScaleKeys } from '../stackModes';
import { axesOf, secondaryAxisOf } from './fixtures';

const { none, normal, percent } = DashboardtypesStackModeDTO;

describe('resolveStackedScaleKeys', () => {
	it.each([
		{ primary: undefined, secondary: percent, expected: ['y:lat'] },
		{ primary: normal, secondary: none, expected: ['y'] },
	])(
		'lists the scales that stack: primary $primary, secondary $secondary',
		({ primary, secondary, expected }) => {
			const axes = axesOf({
				secondary: [secondaryAxisOf({ id: 'lat', stack: secondary })],
			});

			expect([...resolveStackedScaleKeys(primary, axes)]).toStrictEqual(expected);
		},
	);
});
