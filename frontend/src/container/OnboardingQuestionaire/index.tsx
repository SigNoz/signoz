import { useEffect, useState } from 'react';
import { useMutation, useQuery } from 'react-query';
import { toast } from '@signozhq/ui/toast';
import type { NotificationInstance } from 'antd/es/notification/interface';
import logEvent from 'api/common/logEvent';
import { RenderErrorResponseDTO } from 'api/generated/services/sigNoz.schemas';
import { usePutProfile } from 'api/generated/services/zeus';
import listOrgPreferences from 'api/v1/org/preferences/list';
import updateOrgPreferenceAPI from 'api/v1/org/preferences/name/update';
import { AxiosError } from 'axios';
import { SOMETHING_WENT_WRONG } from 'constants/api';
import { ORG_PREFERENCES } from 'constants/orgPreferences';
import ROUTES from 'constants/routes';
import { useNotifications } from 'hooks/useNotifications';
import { navigate } from 'lib/router/navigation';
import { useAppContext } from 'providers/App/App';

import {
	AboutSigNozQuestions,
	SignozDetails,
} from './AboutSigNozQuestions/AboutSigNozQuestions';
import InviteTeamMembers from './InviteTeamMembers/InviteTeamMembers';
import OptimiseSignozNeeds, {
	OptimiseSignozDetails,
} from './OptimiseSignozNeeds/OptimiseSignozNeeds';
import OrgQuestions, { OrgDetails } from './OrgQuestions/OrgQuestions';
import { getPriorSignozUsageFromTool } from './utils';

import './OnboardingQuestionaire.styles.scss';

export const showErrorNotification = (
	notifications: NotificationInstance,
	err: Error,
): void => {
	notifications.error({
		message: err.message || SOMETHING_WENT_WRONG,
	});
};

const INITIAL_ORG_DETAILS: OrgDetails = {
	usesObservability: true,
	observabilityTool: '',
	otherTool: '',
	usesOtel: null,
	migrationTimeline: null,
	role: null,
};

const INITIAL_SIGNOZ_DETAILS: SignozDetails = {
	priorSignozUsage: null,
	interestInSignoz: [],
	otherInterestInSignoz: '',
	discoverSignoz: '',
};

const INITIAL_OPTIMISE_SIGNOZ_DETAILS: OptimiseSignozDetails = {
	logsPerDay: 0,
	hostsPerDay: 0,
	services: 0,
};

const NEXT_BUTTON_EVENT_NAME = 'Org Onboarding: Next Button Clicked';
const ONBOARDING_COMPLETE_EVENT_NAME = 'Org Onboarding: Complete';

function OnboardingQuestionaire(): JSX.Element {
	const { notifications } = useNotifications();
	const { org, updateOrgPreferences } = useAppContext();
	const [currentStep, setCurrentStep] = useState<number>(1);
	const [orgDetails, setOrgDetails] = useState<OrgDetails>(INITIAL_ORG_DETAILS);
	const [signozDetails, setSignozDetails] = useState<SignozDetails>(
		INITIAL_SIGNOZ_DETAILS,
	);

	const [optimiseSignozDetails, setOptimiseSignozDetails] =
		useState<OptimiseSignozDetails>(INITIAL_OPTIMISE_SIGNOZ_DETAILS);

	const [updatingOrgOnboardingStatus, setUpdatingOrgOnboardingStatus] =
		useState<boolean>(false);

	useEffect(() => {
		void logEvent('Org Onboarding: Started', {
			org_id: org?.[0]?.id,
		});
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const { refetch: refetchOrgPreferences } = useQuery({
		queryFn: () => listOrgPreferences(),
		queryKey: ['getOrgPreferences'],
		enabled: false,
		refetchOnWindowFocus: false,
		onSuccess: (response) => {
			if (response.data) {
				updateOrgPreferences(response.data);
			}

			setUpdatingOrgOnboardingStatus(false);

			void logEvent('Org Onboarding: Redirecting to Get Started', {});

			navigate(ROUTES.GET_STARTED_WITH_CLOUD);
		},
		onError: () => {
			setUpdatingOrgOnboardingStatus(false);
		},
	});

	const isNextDisabled =
		optimiseSignozDetails.logsPerDay === 0 &&
		optimiseSignozDetails.hostsPerDay === 0 &&
		optimiseSignozDetails.services === 0;

	const { mutate: updateProfile, isLoading: isUpdatingProfile } =
		usePutProfile<AxiosError<RenderErrorResponseDTO>>();

	const { mutate: updateOrgPreference } = useMutation(updateOrgPreferenceAPI, {
		onSuccess: () => {
			void refetchOrgPreferences();
		},
		onError: (error) => {
			showErrorNotification(notifications, error as AxiosError);

			setUpdatingOrgOnboardingStatus(false);
		},
	});

	const handleUpdateProfile = (): void => {
		void logEvent(NEXT_BUTTON_EVENT_NAME, {
			currentPageID: 3,
			nextPageID: 4,
		});

		updateProfile(
			{
				data: {
					uses_otel: orgDetails?.usesOtel as boolean,
					has_existing_observability_tool: orgDetails?.usesObservability as boolean,
					existing_observability_tool:
						orgDetails?.observabilityTool === 'Others'
							? (orgDetails?.otherTool as string)
							: (orgDetails?.observabilityTool as string),
					where_did_you_discover_signoz: signozDetails?.discoverSignoz as string,
					timeline_for_migrating_to_signoz: orgDetails?.migrationTimeline as string,
					prior_signoz_usage: signozDetails?.priorSignozUsage as string,
					role: orgDetails?.role as string,
					reasons_for_interest_in_signoz: signozDetails?.interestInSignoz?.includes(
						'Others',
					)
						? ([
								...(signozDetails?.interestInSignoz?.filter(
									(item) => item !== 'Others',
								) || []),
								signozDetails?.otherInterestInSignoz,
							] as string[])
						: (signozDetails?.interestInSignoz as string[]),
					logs_scale_per_day_in_gb: optimiseSignozDetails?.logsPerDay as number,
					number_of_hosts: optimiseSignozDetails?.hostsPerDay as number,
					number_of_services: optimiseSignozDetails?.services as number,
				},
			},
			{
				onSuccess: () => {
					setCurrentStep(4);
				},
				onError: (error) => {
					toast.danger(error?.message || SOMETHING_WENT_WRONG, {
						action: { label: 'Dismiss' },
					});

					// Allow user to proceed even if API fails
					setCurrentStep(4);
				},
			},
		);
	};

	const handleOnboardingComplete = (): void => {
		void logEvent(ONBOARDING_COMPLETE_EVENT_NAME, {
			currentPageID: 4,
		});

		setUpdatingOrgOnboardingStatus(true);
		updateOrgPreference({
			name: ORG_PREFERENCES.ORG_ONBOARDING,
			value: true,
		});
	};

	return (
		<div className="onboarding-questionaire-container">
			<div className="onboarding-questionaire-content">
				{currentStep === 1 && (
					<OrgQuestions
						orgDetails={{
							...orgDetails,
							usesOtel: orgDetails.usesOtel ?? null,
						}}
						onNext={(orgDetails: OrgDetails): void => {
							void logEvent(NEXT_BUTTON_EVENT_NAME, {
								currentPageID: 1,
								nextPageID: 2,
							});

							setOrgDetails(orgDetails);
							setCurrentStep(2);
						}}
					/>
				)}

				{currentStep === 2 && (
					<AboutSigNozQuestions
						signozDetails={signozDetails}
						setSignozDetails={setSignozDetails}
						priorSignozUsageFromTool={getPriorSignozUsageFromTool(
							orgDetails.observabilityTool,
						)}
						onNext={(): void => {
							void logEvent(NEXT_BUTTON_EVENT_NAME, {
								currentPageID: 2,
								nextPageID: 3,
							});
							setCurrentStep(3);
						}}
					/>
				)}

				{currentStep === 3 && (
					<OptimiseSignozNeeds
						isNextDisabled={isNextDisabled}
						isUpdatingProfile={isUpdatingProfile}
						optimiseSignozDetails={optimiseSignozDetails}
						setOptimiseSignozDetails={setOptimiseSignozDetails}
						onNext={handleUpdateProfile}
						onWillDoLater={handleUpdateProfile}
					/>
				)}

				{currentStep === 4 && (
					<InviteTeamMembers
						isLoading={updatingOrgOnboardingStatus}
						onNext={handleOnboardingComplete}
					/>
				)}
			</div>
		</div>
	);
}

export default OnboardingQuestionaire;
