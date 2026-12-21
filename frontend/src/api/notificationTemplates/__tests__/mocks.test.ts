import { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';

import { collectGroupByKeys } from '../mocks/ruleFields';
import { templateVariablesFixture } from '../mocks/variables';

describe('notification template editor mocks', () => {
	it('lists title and body variables, labels without the leading $', () => {
		const { titleVariables, bodyVariables } = templateVariablesFixture([
			'service.name',
		]);

		expect(titleVariables.map(({ name }) => name)).toContain(
			'alert.total_firing',
		);
		expect(bodyVariables.map(({ name }) => name)).toContain(
			'labels.service.name',
		);
	});

	it('reads group-by keys from anywhere in the rule', () => {
		const rule = {
			condition: {
				compositeQuery: {
					queries: [{ spec: { groupBy: [{ name: 'host.name' }] } }],
				},
			},
		};

		expect(collectGroupByKeys(rule)).toStrictEqual(['host.name']);
	});

	it.each([
		[RuletypesAlertTypeDTO.METRIC_BASED_ALERT, []],
		[RuletypesAlertTypeDTO.LOGS_BASED_ALERT, ['log.url']],
		[RuletypesAlertTypeDTO.TRACES_BASED_ALERT, ['trace.url']],
		[RuletypesAlertTypeDTO.EXCEPTIONS_BASED_ALERT, ['exception.url']],
	])('offers %s only its own signal link', (alertType, links) => {
		const names = templateVariablesFixture([], alertType).bodyVariables.map(
			({ name }) => name,
		);

		expect(
			names.filter((name) => name.endsWith('.url') && name !== 'rule.url'),
		).toStrictEqual(links);
	});
});
