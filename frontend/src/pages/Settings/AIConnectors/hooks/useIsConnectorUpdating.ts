import { useIsMutating } from '@tanstack/react-query';

import { CONNECTOR_UPDATE_MUTATION_KEY } from './useConnectors';

export function useIsConnectorUpdating(): boolean {
	return useIsMutating({ mutationKey: CONNECTOR_UPDATE_MUTATION_KEY }) > 0;
}
