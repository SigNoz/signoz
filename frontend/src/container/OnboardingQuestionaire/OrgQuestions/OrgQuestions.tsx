import { useEffect, useState } from 'react';
import { Button } from '@signozhq/ui/button';
import { Input } from '@signozhq/ui/input';
import { RadioGroup } from '@signozhq/ui/radio-group';
import { Typography } from '@signozhq/ui/typography';
import logEvent from 'api/common/logEvent';
import { ArrowRight } from '@signozhq/icons';

import { getTimelineQuestion, isSigNozTool } from '../utils';

import '../OnboardingQuestionaire.styles.scss';

export interface OrgDetails {
	usesObservability: boolean | null;
	observabilityTool: string | null;
	otherTool: string | null;
	usesOtel: boolean | null;
	migrationTimeline: string | null;
	role: string | null;
}

interface OrgQuestionsProps {
	orgDetails: OrgDetails;
	onNext: (details: OrgDetails) => void;
}

const observabilityTools = {
	AWSCloudwatch: 'AWS Cloudwatch',
	DataDog: 'DataDog',
	NewRelic: 'New Relic',
	GrafanaPrometheus: 'Grafana / Prometheus',
	AzureAppMonitor: 'Azure App Monitor',
	GCPNativeO11yTools: 'GCP-native o11y tools',
	Honeycomb: 'Honeycomb',
	SigNozSelfHosted: 'SigNoz (self-hosted)',
	SigNozCloud: 'SigNoz Cloud (another workspace)',
	None: 'None/Starting fresh',
	Others: 'Others',
};

const migrationTimelineOptions = {
	lessThanMonth: 'Less than a month',
	oneToThreeMonths: '1-3 months',
	greaterThanThreeMonths: 'Greater than 3 months',
	justExploring: 'Just exploring',
};

const roleOptions = {
	platformSre: 'Platform or SRE',
	engineer: 'Backend or full-stack engineer',
	engineeringManager: 'Engineering manager',
	founderCto: 'Founder or CTO',
	other: 'Other',
};

function OrgQuestions({ orgDetails, onNext }: OrgQuestionsProps): JSX.Element {
	const [observabilityTool, setObservabilityTool] = useState<string | null>(
		orgDetails?.observabilityTool || null,
	);
	const [otherTool, setOtherTool] = useState<string>(
		orgDetails?.otherTool || '',
	);
	const [isNextDisabled, setIsNextDisabled] = useState<boolean>(true);

	const [usesOtel, setUsesOtel] = useState<boolean | null>(orgDetails.usesOtel);
	const [migrationTimeline, setMigrationTimeline] = useState<string | null>(
		orgDetails?.migrationTimeline || null,
	);

	const [role, setRole] = useState<string | null>(orgDetails?.role || null);

	const timelineQuestion = getTimelineQuestion(observabilityTool);
	const showMigrationQuestion = timelineQuestion !== null;
	// SigNoz already sends OTLP, so its users are not asked.
	const askOtel = !isSigNozTool(observabilityTool);
	const resolvedUsesOtel = askOtel ? usesOtel : true;

	const handleNext = (): void => {
		const usesObservability =
			!observabilityTool?.includes('None') && observabilityTool !== null;

		const answers: OrgDetails = {
			usesObservability,
			observabilityTool,
			otherTool,
			usesOtel: resolvedUsesOtel,
			migrationTimeline: showMigrationQuestion ? migrationTimeline : null,
			role,
		};

		void logEvent('Org Onboarding: Answered', { ...answers });

		onNext(answers);
	};

	const isValidUsesObservability = (): boolean => {
		if (!observabilityTool || observabilityTool === '') {
			return false;
		}

		return !(
			!observabilityTool?.includes('None') &&
			observabilityTool === 'Others' &&
			otherTool === ''
		);
	};

	const getNextDisabledReason = (): string => {
		if (!observabilityTool) {
			return 'Select the observability tool you use';
		}
		if (observabilityTool === 'Others' && otherTool === '') {
			return 'Enter the observability tool you use';
		}
		if (showMigrationQuestion && migrationTimeline === null) {
			return 'Select your timeline';
		}
		if (resolvedUsesOtel === null) {
			return 'Tell us if you already use OpenTelemetry';
		}
		return 'Select your role';
	};

	useEffect(() => {
		const isValidObservability = isValidUsesObservability();
		const isMigrationValid = !showMigrationQuestion || migrationTimeline !== null;

		if (
			resolvedUsesOtel !== null &&
			role !== null &&
			isValidObservability &&
			isMigrationValid
		) {
			setIsNextDisabled(false);
		} else {
			setIsNextDisabled(true);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [
		resolvedUsesOtel,
		role,
		observabilityTool,
		otherTool,
		migrationTimeline,
		showMigrationQuestion,
	]);

	const handleObservabilityToolChange = (value: string): void => {
		setObservabilityTool(value);
		if (value !== 'Others') {
			setOtherTool('');
		}
		if (getTimelineQuestion(value) === null) {
			setMigrationTimeline(null);
		}
	};

	const handleOtelChange = (value: string): void => {
		setUsesOtel(value === 'yes');
	};

	return (
		<div className="questions-container">
			<div className="onboarding-header-section">
				<div className="onboarding-header-icon">🎉</div>
				<Typography
					variant="label"
					size="large"
					weight="bold"
					color="main"
					as="h4"
					align="center"
					textOverflow="wrap"
				>
					Welcome to SigNoz Cloud
				</Typography>
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="secondary"
					as="span"
					display="inline-block"
					align="center"
					maxWidth={528}
					textOverflow="wrap"
				>
					Let&apos;s get you started
				</Typography>
			</div>

			<div className="questions-form-container">
				<div className="questions-form">
					<div className="form-group">
						<label className="question" htmlFor="observabilityTool">
							Which observability tool do you currently use?
						</label>
						<RadioGroup
							color="primary"
							textOverflow="visible"
							testId="observability-tool"
							value={observabilityTool}
							onChange={handleObservabilityToolChange}
							items={Object.entries(observabilityTools).map(([tool, label]) => ({
								value: tool,
								label:
									tool === 'Others' && observabilityTool === 'Others' ? (
										<div
											className="onboarding-questionaire-other-input"
											style={{ userSelect: 'text' }}
										>
											<Input
												type="text"
												placeholder="What tool do you currently use?"
												testId="other-tool-input"
												value={otherTool || ''}
												autoFocus
												onKeyDown={(e): void => e.stopPropagation()}
												onChange={(e): void => setOtherTool(e.target.value)}
											/>
										</div>
									) : (
										label
									),
							}))}
						/>
					</div>

					{showMigrationQuestion && (
						<div className="form-group">
							<div className="question">{timelineQuestion}</div>
							<RadioGroup
								color="primary"
								testId="migration-timeline"
								value={migrationTimeline}
								onChange={setMigrationTimeline}
								items={Object.entries(migrationTimelineOptions).map(([key, label]) => ({
									value: key,
									label,
								}))}
							/>
						</div>
					)}

					{askOtel && (
						<div className="form-group">
							<div className="question">Do you already use OpenTelemetry?</div>
							<RadioGroup
								color="primary"
								testId="uses-otel"
								value={usesOtel === true ? 'yes' : usesOtel === false ? 'no' : null}
								onChange={handleOtelChange}
								items={[
									{ value: 'yes', label: 'Yes' },
									{ value: 'no', label: 'No' },
								]}
							/>
						</div>
					)}

					<div className="form-group">
						<div className="question">What best describes your role?</div>
						<RadioGroup
							color="primary"
							textOverflow="wrap"
							testId="role"
							value={role}
							onChange={setRole}
							items={Object.entries(roleOptions).map(([value, label]) => ({
								value,
								label,
							}))}
						/>
					</div>
				</div>

				<Button
					size="md"
					variant="solid"
					color="primary"
					width="100%"
					onClick={handleNext}
					disabled={isNextDisabled}
					disabledTooltip={getNextDisabledReason()}
					suffix={<ArrowRight size={12} />}
					testId="org-questions-next"
				>
					Next
				</Button>
			</div>
		</div>
	);
}

export default OrgQuestions;
