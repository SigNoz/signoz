import { useMemo } from 'react';
import { convertToApiError } from 'api/ErrorResponseHandlerForGeneratedAPIs';
import type { RenderErrorResponseDTO } from 'api/generated/services/sigNoz.schemas';
import type { ErrorType } from 'api/generatedAPIInstance';

// The API's message when it rejects the list query itself (one of `codes`), else null.
export function useListQueryError(
	error: ErrorType<RenderErrorResponseDTO> | null,
	codes: readonly string[],
): string | null {
	return useMemo(() => {
		const apiError = convertToApiError(error);
		return apiError && codes.includes(apiError.getErrorCode())
			? apiError.getErrorMessage()
			: null;
	}, [error, codes]);
}
