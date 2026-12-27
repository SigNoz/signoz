import { useQuery, UseQueryResult } from '@tanstack/react-query';
import { getAllIntegrations } from 'api/Integrations/getAllIntegrations';
import { AxiosError, AxiosResponse } from 'axios';
import { AllIntegrationsProps } from 'types/api/integrations/types';

export const useGetAllIntegrations = (): UseQueryResult<
	AxiosResponse<AllIntegrationsProps>,
	AxiosError
> =>
	useQuery<AxiosResponse<AllIntegrationsProps>, AxiosError>({
		queryKey: ['Integrations'],
		queryFn: () => getAllIntegrations(),
	});
