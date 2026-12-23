import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
// eslint-disable-next-line no-restricted-imports
import { useSelector } from 'react-redux';
import { CircleCheck, CloudUpload, Info, Wrench } from '@signozhq/icons';
import { Input } from '@signozhq/ui/input';
import { AppState } from 'store/reducers';
import AppReducer from 'types/reducer/app';
import { checkVersionState } from 'utils/app';

import { githubReleaseURL } from './constant';

import './Version.styles.scss';

function Version(): JSX.Element {
	const { t } = useTranslation();

	const {
		currentVersion,
		latestVersion,
		isCurrentVersionError,
		isLatestVersionError,
	} = useSelector<AppState, AppReducer>((state) => state.app);

	const isLatestVersion = checkVersionState(currentVersion, latestVersion);

	const isError = isCurrentVersionError || isLatestVersionError;

	const latestVersionUrl = useMemo(
		() =>
			isLatestVersionError
				? githubReleaseURL
				: `${githubReleaseURL}/tag/${latestVersion}`,
		[isLatestVersionError, latestVersion],
	);

	return (
		<div className="version-container">
			<header className="version-page-header">
				<div className="version-page-header-title">
					<Wrench size={16} />
					Version
				</div>
			</header>

			<div className="version-page-container">
				<div className="version-card">
					<div className="version-fields">
						<label htmlFor="current-version">{t('current_version')}</label>
						<div className="version-field">
							<Input
								id="current-version"
								readOnly
								readOnlyTooltip={undefined}
								maxWidth={183}
								value={isCurrentVersionError ? t('n_a').toString() : currentVersion}
								placeholder={t('current_version')}
							/>
						</div>

						<label htmlFor="latest-version">{t('latest_version')}</label>
						<div className="version-field">
							<Input
								id="latest-version"
								readOnly
								readOnlyTooltip={undefined}
								maxWidth={183}
								value={isLatestVersionError ? t('n_a').toString() : latestVersion}
								placeholder={t('latest_version')}
							/>
							<a
								className="version-release-notes"
								href={latestVersionUrl}
								target="_blank"
								rel="noreferrer"
							>
								{t('release_notes')}
							</a>
						</div>
					</div>

					{!isError && isLatestVersion && (
						<div className="version-page-latest-version-container">
							<div className="version-page-latest-version-container-title">
								<CircleCheck size={16} />

								{t('latest_version_signoz')}
							</div>
						</div>
					)}

					{!isError && !isLatestVersion && (
						<div className="version-page-stale-version-container">
							<div className="version-page-stale-version-container-title">
								<Info size={16} />
								{t('stale_version')}
							</div>
						</div>
					)}

					{!isError && !isLatestVersion && (
						<div className="version-page-upgrade-container">
							<a
								className="version-page-upgrade-link"
								href="https://signoz.io/docs/opentelemetry-collection-agents/docker/overview/"
								target="_blank"
								rel="noreferrer"
							>
								<CloudUpload size={16} />
								{t('read_how_to_upgrade')}
							</a>
						</div>
					)}
				</div>
			</div>
		</div>
	);
}

export default Version;
