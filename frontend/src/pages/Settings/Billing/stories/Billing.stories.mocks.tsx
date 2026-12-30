/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import ROUTES from 'constants/routes';
import { SubscriptionDeletePermission } from 'lib/authz/hooks/useAuthZ/permissions/subscription.permissions';
import { rest } from 'msw';
import { LicenseState } from 'types/api/licensesV3/getActive';

import { grantsAll } from '@/storybook/access/access';
import { choiceControl, countControl } from '@/storybook/controls/controls';
import { defineStoryMocks } from '@/storybook/controls/defineStoryMocks';
import { isCloudShell, shellLicense } from '@/storybook/globals/appShellMocks';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import {
	BILLED_DAYS_MAX,
	checkoutResponse,
	PLAN_STATES,
	type PlanState,
	PRICING_MODES,
	type PricingMode,
	SIGNALS_MAX,
	SUBSCRIPTION_STATUSES,
	type SubscriptionStatus,
	trialInfoFor,
	usageResponse,
} from './__story_mockdata__/billing';

const USAGE = 'Billing · usage';
const PLAN = 'Billing · plan';

export const billingMocks = defineStoryMocks({
	controls: {
		plan: choiceControl<PlanState>('Plan', {
			group: PLAN,
			description:
				'Where the workspace is in its subscription. This tab owns `trialInfo`, so the App shell Banner control does not reach it here. `grace-period` is an expired evaluation the console still lets in; `workspace-blocked` is the same one on cloud, where everything but billing is shut.',
			options: PLAN_STATES,
			value: 'subscribed',
		}),
		billedDays: countControl('Days billed so far', {
			group: USAGE,
			description:
				'How far into the period the workspace is. One bar per day, and the bill is what those days add up to.',
			value: 12,
			max: BILLED_DAYS_MAX,
		}),
		pricing: choiceControl<PricingMode>('Pricing', {
			group: USAGE,
			description:
				'How each signal is priced. `volume-tiers` bills the month down a schedule, and every tier past the first takes its own row under a blank signal name.',
			options: PRICING_MODES,
			value: 'flat',
		}),
		signals: countControl('Signals billed', {
			group: USAGE,
			description:
				'How many signals the period reports. At 0 the breakdown is empty, so the graph and the usage table have nothing to show.',
			value: SIGNALS_MAX,
			max: SIGNALS_MAX,
		}),
		subscription: choiceControl<SubscriptionStatus>('Subscription', {
			group: USAGE,
			description:
				'A past-due subscription puts the payment-failure callout above the graph.',
			options: SUBSCRIPTION_STATUSES,
			value: 'active',
		}),
	},
	handlers: (values, response) => [
		rest.get(
			'http://localhost/api/v1/subscriptions',
			response.json(() =>
				usageResponse(
					values.billedDays,
					values.subscription,
					values.pricing,
					values.signals,
				),
			),
		),

		rest.post(
			'http://localhost/api/v1/subscriptions',
			response.json(() => checkoutResponse()),
		),

		rest.put(
			'http://localhost/api/v1/subscriptions',
			response.json(() => checkoutResponse()),
		),
	],
	config: ({ plan }) => ({
		route: ROUTES.BILLING,
		appContext: { trialInfo: trialInfoFor(plan) },
	}),
});

export type BillingArgs = PageStoryArgs<typeof billingMocks>;

/** The cancel banner is for an activated cloud license, and its button for whoever may delete the subscription. */
export const offersCancelSubscription = (args: BillingArgs): boolean =>
	isCloudShell(args) &&
	shellLicense(args)?.state === LicenseState.ACTIVATED &&
	grantsAll(args, SubscriptionDeletePermission);
