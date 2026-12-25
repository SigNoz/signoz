import base64
import hashlib
import secrets
from http import HTTPStatus
from urllib.parse import parse_qs, urlparse

import requests

from fixtures import types


def new_pkce_pair() -> tuple[str, str]:
    verifier = secrets.token_urlsafe(32)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    return verifier, challenge


def create_auth_request(signoz: types.SigNoz, client_id: str, redirect_uri: str, code_challenge: str, state: str = "state") -> str:
    response = requests.get(
        signoz.self.host_configs["8080"].get("/oauth/authorize"),
        params={
            "response_type": "code",
            "client_id": client_id,
            "redirect_uri": redirect_uri,
            "code_challenge": code_challenge,
            "code_challenge_method": "S256",
            "state": state,
        },
        allow_redirects=False,
        timeout=5,
    )
    assert response.status_code == HTTPStatus.FOUND, response.text
    return parse_qs(urlparse(response.headers["Location"]).query)["req"][0]


def create_auth_code(signoz: types.SigNoz, token: str, auth_request_id: str) -> str:
    response = requests.post(
        signoz.self.host_configs["8080"].get(f"/api/v1/auth_requests/{auth_request_id}/codes"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.CREATED, response.text
    return parse_qs(urlparse(response.json()["data"]["redirectURL"]).query)["code"][0]


def create_oauth_token(signoz: types.SigNoz, token: str, client_id: str, redirect_uri: str) -> dict:
    verifier, challenge = new_pkce_pair()
    code = create_auth_code(signoz, token, create_auth_request(signoz, client_id, redirect_uri, challenge))
    response = requests.post(
        signoz.self.host_configs["8080"].get("/oauth/token"),
        data={"grant_type": "authorization_code", "code": code, "code_verifier": verifier, "redirect_uri": redirect_uri, "client_id": client_id},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    return response.json()
