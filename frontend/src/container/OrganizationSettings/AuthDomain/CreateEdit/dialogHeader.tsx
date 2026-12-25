import type { ReactNode } from 'react';
import { AuthtypesAuthNProviderDTO } from 'api/generated/services/sigNoz.schemas';

import './CreateEdit.styles.scss';

interface DialogHeader {
	title: string;
	description: ReactNode;
}

function DocsHint(): JSX.Element {
	return (
		<>
			Read the{' '}
			<a
				className="auth-domain-docs-link"
				href="https://signoz.io/docs/manage/administrator-guide/sso/overview/"
				target="_blank"
				rel="noreferrer"
			>
				docs
			</a>{' '}
			for more information.
		</>
	);
}

export function getDialogHeader(
	provider: AuthtypesAuthNProviderDTO | '',
): DialogHeader {
	switch (provider) {
		case '':
			return {
				title: 'Configure Authentication Method',
				description:
					'SigNoz supports the following single sign-on services (SSO). Get started with setting your project’s SSO below',
			};
		case AuthtypesAuthNProviderDTO.saml:
			return {
				title: 'Edit SAML Authentication',
				description: (
					<>
						Configure SAML 2.0 Single Sign-On with your Identity Provider.{' '}
						<DocsHint />
					</>
				),
			};
		case AuthtypesAuthNProviderDTO.oidc:
			return {
				title: 'Edit OIDC Authentication',
				description: (
					<>
						Configure OpenID Connect Single Sign-On with your Identity Provider.{' '}
						<DocsHint />
					</>
				),
			};
		default:
			return {
				title: 'Edit Google Authentication',
				description: (
					<>
						Enter OAuth 2.0 credentials obtained from the Google API Console below.{' '}
						<DocsHint />
					</>
				),
			};
	}
}
