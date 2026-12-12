import { useEffect, useMemo, useState } from 'react';
import { Button } from '@signozhq/ui/button';
import { Checkbox } from '@signozhq/ui/checkbox';
import { Input } from '@signozhq/ui/input';
import { RadioGroup } from '@signozhq/ui/radio-group';
import logEvent from 'api/common/logEvent';
import { ArrowRight } from '@signozhq/icons';
import { useAppContext } from 'providers/App/App';

import { OnboardingQuestionHeader } from '../OnboardingQuestionHeader';

import '../OnboardingQuestionaire.styles.scss';

export interface SignozDetails {
	priorSignozUsage: string | null;
	interestInSignoz: string[] | null;
	otherInterestInSignoz: string | null;
	discoverSignoz: string | null;
}

interface AboutSigNozQuestionsProps {
	signozDetails: SignozDetails;
	setSignozDetails: (details: SignozDetails) => void;
	/** Set when the tool picked on the first page already answers "Have you used SigNoz before?", which is then not asked. */
	priorSignozUsageFromTool: string | null;
	onNext: () => void;
}

const priorSignozUsageOptions: Record<string, string> = {
	triedSelfHosted: 'Yes, I tried self-hosting it before',
	knowsOfSigNoz: "No, but I've read about it or seen a demo",
	firstLook: 'No, this is my first look',
};

const interestedInOptions: Record<string, string> = {
	loweringCosts: 'Lowering observability costs',
	otelNativeStack: 'Interested in OTel-native stack',
	deploymentFlexibility: 'Deployment flexibility (Cloud/Self-Host) in future',
	singleTool:
		'Single Tool (logs, metrics & traces) to reduce operational overhead',
	correlateSignals: 'Correlate signals for faster troubleshooting',
	openSourceTooling: 'Prefer open-source tooling',
};

function seededShuffle<T>(array: T[], seed: string): T[] {
	const result = [...array];

	let num = 0;
	for (let i = 0; i < seed.length; i++) {
		num = Math.imul(num + seed.charCodeAt(i), 2654435761);
		num = Math.abs(num);
	}

	for (let i = result.length - 1; i > 0; i--) {
		num = Math.abs(Math.imul(num, 1664525) + 1013904223);
		const j = num % (i + 1);
		[result[i], result[j]] = [result[j], result[i]];
	}

	return result;
}

export function AboutSigNozQuestions({
	signozDetails,
	setSignozDetails,
	priorSignozUsageFromTool,
	onNext,
}: AboutSigNozQuestionsProps): JSX.Element {
	const { versionData } = useAppContext();

	const [priorSignozUsage, setPriorSignozUsage] = useState<string | null>(
		signozDetails?.priorSignozUsage || null,
	);
	const [interestInSignoz, setInterestInSignoz] = useState<string[]>(
		signozDetails?.interestInSignoz || [],
	);
	const [otherInterestInSignoz, setOtherInterestInSignoz] = useState<string>(
		signozDetails?.otherInterestInSignoz || '',
	);
	const [discoverSignoz, setDiscoverSignoz] = useState<string>(
		signozDetails?.discoverSignoz || '',
	);
	const [isNextDisabled, setIsNextDisabled] = useState<boolean>(true);

	const askPriorSignozUsage = priorSignozUsageFromTool === null;
	const resolvedPriorSignozUsage = priorSignozUsageFromTool ?? priorSignozUsage;

	const shuffledOptionKeys = useMemo(
		() =>
			seededShuffle(Object.keys(interestedInOptions), versionData?.version ?? ''),
		[versionData?.version],
	);

	useEffect((): void => {
		if (
			resolvedPriorSignozUsage !== null &&
			discoverSignoz !== '' &&
			interestInSignoz.length > 0 &&
			(!interestInSignoz.includes('Others') || otherInterestInSignoz !== '')
		) {
			setIsNextDisabled(false);
		} else {
			setIsNextDisabled(true);
		}
	}, [
		resolvedPriorSignozUsage,
		interestInSignoz,
		otherInterestInSignoz,
		discoverSignoz,
	]);

	const handleInterestChange = (option: string, checked: boolean): void => {
		if (checked) {
			setInterestInSignoz((prev) => [...prev, option]);
		} else {
			setInterestInSignoz((prev) => prev.filter((item) => item !== option));
		}
	};

	const createInterestChangeHandler =
		(option: string) =>
		(checked: boolean): void => {
			handleInterestChange(option, Boolean(checked));
		};

	const getNextDisabledReason = (): string => {
		if (resolvedPriorSignozUsage === null) {
			return 'Tell us if you have used SigNoz before';
		}
		if (discoverSignoz === '') {
			return 'Tell us how you first came across SigNoz';
		}
		if (interestInSignoz.length === 0) {
			return 'Select what got you interested in SigNoz';
		}
		return 'Describe what got you interested in SigNoz';
	};

	const handleOnNext = (): void => {
		setSignozDetails({
			priorSignozUsage: resolvedPriorSignozUsage,
			discoverSignoz,
			interestInSignoz,
			otherInterestInSignoz,
		});

		void logEvent('Org Onboarding: Answered', {
			priorSignozUsage: resolvedPriorSignozUsage,
			discoverSignoz,
			interestInSignoz,
			otherInterestInSignoz,
		});

		onNext();
	};

	return (
		<div className="questions-container">
			<OnboardingQuestionHeader
				title="Set up your workspace"
				subtitle="Tailor SigNoz to suit your observability needs."
			/>

			<div className="questions-form-container">
				<div className="questions-form">
					{askPriorSignozUsage && (
						<div className="form-group">
							<div className="question">Have you used SigNoz before?</div>
							<RadioGroup
								color="primary"
								textOverflow="wrap"
								testId="prior-signoz-usage"
								value={priorSignozUsage}
								onChange={setPriorSignozUsage}
								items={Object.entries(priorSignozUsageOptions).map(
									([value, label]) => ({ value, label }),
								)}
							/>
						</div>
					)}

					<div className="form-group">
						<div className="question">How did you first come across SigNoz?</div>

						<Input.TextArea
							testId="discover-signoz-input"
							placeholder="e.g., I asked ChatGPT for Datadog alternatives, searched Google for “OpenTelemetry tools,” saw a Reddit or LinkedIn post, or heard about it from a colleague."
							value={discoverSignoz}
							rows={4}
							enterKeyHint="enter"
							onChange={(e): void => setDiscoverSignoz(e.target.value)}
						/>
					</div>

					<div className="form-group">
						<div className="question">What got you interested in SigNoz?</div>
						<div className="checkbox-grid">
							{shuffledOptionKeys.map((option: string) => (
								<div key={option} className="checkbox-item">
									<Checkbox
										color="primary"
										id={`checkbox-${option}`}
										testId={`interest-${option}`}
										value={interestInSignoz.includes(option)}
										onChange={createInterestChangeHandler(option)}
									>
										{interestedInOptions[option]}
									</Checkbox>
								</div>
							))}

							<div className="checkbox-item checkbox-item-others">
								<Checkbox
									color="primary"
									id="others-checkbox"
									testId="interest-Others"
									value={interestInSignoz.includes('Others')}
									onChange={createInterestChangeHandler('Others')}
								>
									{interestInSignoz.includes('Others') ? '' : 'Others'}
								</Checkbox>
								{interestInSignoz.includes('Others') && (
									<div className="onboarding-questionaire-other-input">
										<Input
											type="text"
											placeholder="What got you interested in SigNoz?"
											testId="other-interest-input"
											value={otherInterestInSignoz}
											autoFocus
											width="100%"
											onChange={(e): void => setOtherInterestInSignoz(e.target.value)}
										/>
									</div>
								)}
							</div>
						</div>
					</div>
				</div>

				<div className="onboarding-buttons-container">
					<Button
						size="md"
						variant="solid"
						color="primary"
						width="100%"
						onClick={handleOnNext}
						disabled={isNextDisabled}
						disabledTooltip={getNextDisabledReason()}
						suffix={<ArrowRight size={12} />}
						testId="about-signoz-next"
					>
						Next
					</Button>
				</div>
			</div>
		</div>
	);
}
