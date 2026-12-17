/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { userEvent, within } from 'storybook/test';

import {
	QUESTIONNAIRE_PAGES,
	type QuestionnairePage,
} from '../OrgOnboarding.stories.mocks';

type Canvas = ReturnType<typeof within>;

interface PlayContext {
	mount: () => Promise<unknown>;
	args: { page: QuestionnairePage };
	canvasElement: HTMLElement;
}

/** The provider tree mounts before the first question paints. */
const untilRendered = { timeout: 15_000 };

const clickNext = async (canvas: Canvas): Promise<void> => {
	await userEvent.click(canvas.getByRole('button', { name: /next/i }));
};

const blurFocused = (): void => {
	if (document.activeElement instanceof HTMLElement) {
		document.activeElement.blur();
	}
};

/** Starting fresh with no OpenTelemetry: the shortest answer Next accepts. */
const answerAboutYourOrg = async (canvas: Canvas): Promise<void> => {
	await userEvent.click(
		await canvas.findByRole(
			'radio',
			{ name: 'None/Starting fresh' },
			untilRendered,
		),
	);
	await userEvent.click(canvas.getByRole('radio', { name: 'Just exploring' }));
	await userEvent.click(canvas.getByRole('radio', { name: 'No' }));
	await clickNext(canvas);
};

/** A self-hosted SigNoz user: the timeline asks about moving to Cloud and the OpenTelemetry question is skipped. */
const fillAboutYourOrgAsSelfHosted = async (canvas: Canvas): Promise<void> => {
	await userEvent.click(
		await canvas.findByRole(
			'radio',
			{ name: 'SigNoz (self-hosted)' },
			untilRendered,
		),
	);
	await userEvent.click(canvas.getByRole('radio', { name: '1-3 months' }));
};

const answerAboutSignoz = async (canvas: Canvas): Promise<void> => {
	await userEvent.type(
		await canvas.findByRole('textbox', undefined, untilRendered),
		'A colleague mentioned it',
	);
	await userEvent.click(
		canvas.getByRole('checkbox', { name: 'Lowering observability costs' }),
	);
	await clickNext(canvas);
};

/** Next stays disabled until a slider moves; doing it later sends the same zeroes. */
const answerYourScale = async (canvas: Canvas): Promise<void> => {
	await userEvent.click(
		await canvas.findByRole('button', { name: /do this later/i }, untilRendered),
	);
	// The next page is set from the profile mutation's result, not from the click.
	await canvas.findByText('Invite your team', undefined, untilRendered);
};

const ANSWER_PAGE = [answerAboutYourOrg, answerAboutSignoz, answerYourScale];

export const advanceToQuestionnairePage = async (
	canvasElement: HTMLElement,
	page: QuestionnairePage,
): Promise<void> => {
	const canvas = within(canvasElement);
	const answers = ANSWER_PAGE.slice(0, QUESTIONNAIRE_PAGES.indexOf(page));

	// Sequential: each answer is what renders the page the next one reads.
	await answers.reduce(
		(walked, answer) => walked.then(() => answer(canvas)),
		Promise.resolve(),
	);
};

/**
 * Destructuring `mount` is what makes the page control a control: Storybook
 * re-runs a play function on an arg change only for a story that asks to be
 * remounted, and otherwise re-renders the one it already walked.
 */
export const walkToPage = async ({
	mount,
	args,
	canvasElement,
}: PlayContext): Promise<void> => {
	await mount();

	await advanceToQuestionnairePage(canvasElement, args.page);
};

/** Fills the answers of `page` once the walk reaches it, and leaves any other page as walked. */
const walkAndAnswer =
	(page: QuestionnairePage, answer: (canvas: Canvas) => Promise<void>) =>
	async ({ mount, args, canvasElement }: PlayContext): Promise<void> => {
		await walkToPage({ mount, args, canvasElement });

		if (args.page === page) {
			await answer(within(canvasElement));
		}
		blurFocused();
	};

const fillAboutYourOrg = async (canvas: Canvas): Promise<void> => {
	await userEvent.click(
		await canvas.findByRole('radio', { name: 'Others' }, untilRendered),
	);
	await userEvent.type(
		await canvas.findByTestId('other-tool-input-field'),
		'Dynatrace',
	);
	await userEvent.click(
		await canvas.findByRole('radio', { name: '1-3 months' }),
	);
	await userEvent.click(canvas.getByRole('radio', { name: 'Yes' }));
};

const fillAboutSignoz = async (canvas: Canvas): Promise<void> => {
	await userEvent.type(
		await canvas.findByTestId(
			'discover-signoz-input-field',
			undefined,
			untilRendered,
		),
		'A colleague mentioned it',
	);
	await userEvent.click(
		canvas.getByRole('checkbox', { name: 'Lowering observability costs' }),
	);
	await userEvent.click(canvas.getByRole('checkbox', { name: 'Others' }));
	await userEvent.type(
		await canvas.findByTestId('other-interest-input-field'),
		'Consolidating our tooling',
	);
};

export const answeredAboutYourOrg = walkAndAnswer(
	'about-your-org',
	fillAboutYourOrg,
);

export const answeredAboutSigNoz = walkAndAnswer(
	'about-signoz',
	fillAboutSignoz,
);

export const answeredAboutYourOrgAsSelfHosted = walkAndAnswer(
	'about-your-org',
	fillAboutYourOrgAsSelfHosted,
);
