import { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';

import { bodyVariablesFor } from '../constants';

const LINKS = ['log.url', 'trace.url', 'exception.url'];

const linksFor = (alertType: RuletypesAlertTypeDTO): string[] =>
	bodyVariablesFor(alertType)
		.map(({ name }) => name)
		.filter((name) => LINKS.includes(name));

describe('bodyVariablesFor', () => {
	it.each([
		[RuletypesAlertTypeDTO.METRIC_BASED_ALERT, []],
		[RuletypesAlertTypeDTO.LOGS_BASED_ALERT, ['log.url']],
		[RuletypesAlertTypeDTO.TRACES_BASED_ALERT, ['trace.url']],
		[RuletypesAlertTypeDTO.AI_TRACES_BASED_ALERT, ['trace.url']],
		[RuletypesAlertTypeDTO.EXCEPTIONS_BASED_ALERT, ['exception.url']],
	])('offers %s only its own signal link', (alertType, links) => {
		expect(linksFor(alertType)).toStrictEqual(links);
	});

	it('offers the $value and $threshold shortcuts', () => {
		const names = bodyVariablesFor(RuletypesAlertTypeDTO.METRIC_BASED_ALERT).map(
			({ name }) => name,
		);
		expect(names).toStrictEqual(expect.arrayContaining(['value', 'threshold']));
	});
});
