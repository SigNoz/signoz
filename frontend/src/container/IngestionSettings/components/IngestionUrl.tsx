import { useCallback } from 'react';
import { Copy, TriangleAlert } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Typography } from '@signozhq/ui/typography';
import { convertToApiError } from 'api/ErrorResponseHandlerForGeneratedAPIs';
import { useGetGlobalConfig } from 'api/generated/services/global';

interface IngestionUrlProps {
	onCopy: (text: string) => void;
}

function IngestionUrl({ onCopy }: IngestionUrlProps): JSX.Element | null {
	const { data, isLoading, isError, error } = useGetGlobalConfig();
	const apiError = convertToApiError(error);
	const ingestionUrl = data?.data.ingestion_url;

	const handleCopy = useCallback((): void => {
		if (ingestionUrl) {
			onCopy(ingestionUrl);
		}
	}, [ingestionUrl, onCopy]);

	if (isLoading) {
		return null;
	}

	return (
		<div className="ingestion-setup-details-links">
			<div className="ingestion-key-url-container">
				<div className="ingestion-key-url-label">Ingestion URL</div>

				{isError ? (
					<Tooltip
						title={
							<div className="ingestion-url-error-content">
								<Typography
									variant="paragraph"
									size="small"
									weight="medium"
									color="warning"
									as="span"
									textOverflow="wrap"
								>
									{apiError?.getErrorCode()}
								</Typography>

								<Typography
									variant="paragraph"
									size="small"
									weight="regular"
									color="secondary"
									as="span"
									textOverflow="wrap"
								>
									{apiError?.getErrorMessage()}
								</Typography>
							</div>
						}
						side="top"
						align="start"
					>
						<Button
							variant="ghost"
							size="sm"
							icon
							color="secondary"
							aria-label="Ingestion URL error details"
						>
							<TriangleAlert size={14} />
						</Button>
					</Tooltip>
				) : (
					<button
						type="button"
						className="ingestion-key-url-value"
						onClick={handleCopy}
					>
						{ingestionUrl}
						<Copy size={12} />
					</button>
				)}
			</div>
		</div>
	);
}

export default IngestionUrl;
