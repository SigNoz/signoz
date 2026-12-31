/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import type { Querybuildertypesv5QueryRangeRequestDTO } from 'api/generated/services/sigNoz.schemas';
import ROUTES from 'constants/routes';
import { rest } from 'msw';

import { choiceControl } from '@/storybook/controls/controls';
import { defineStoryMocks } from '@/storybook/controls/defineStoryMocks';

import {
	CONFIGURATION_STATES,
	type ConfigurationState,
	onboardingStatusResponse,
} from './__story_mockdata__/kafkaOverview';
import { timeRangeState } from './__story_mockdata__/messagingQueues';

const HEALTH = 'Kafka · health check';

export const kafkaOverviewMocks = defineStoryMocks({
	controls: {
		configuration: choiceControl<ConfigurationState>('Configuration', {
			group: HEALTH,
			description:
				'How much of the kafka instrumentation the onboarding checks find. Anything short of complete turns the header button into a count of what is missing.',
			options: CONFIGURATION_STATES,
			value: 'complete',
		}),
	},
	handlers: (values, response) => [
		rest.post(
			'http://localhost/api/v5/query_range',
			response.json(async (req) =>
				onboardingStatusResponse(
					(await req.json()) as Querybuildertypesv5QueryRangeRequestDTO,
					values.configuration,
				),
			),
		),
	],
	config: () => ({
		route: ROUTES.MESSAGING_QUEUES_KAFKA,
		reduxState: timeRangeState(),
	}),
});
