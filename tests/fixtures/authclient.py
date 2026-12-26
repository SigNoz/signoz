from http import HTTPStatus

import requests

from fixtures import types

AUTH_CLIENT_BASE = "/api/v1/auth_clients"
AUTH_CLIENT_DOMAIN = "signozauthclient.integration"
MCP_URL = "https://mcp.example.com/mcp"


def create_auth_client(
    signoz: types.SigNoz,
    token: str,
    name: str,
    display_name: str = "Auth client integration test",
    redirect_uris: list[str] | None = None,
    grant_types: list[str] | None = None,
) -> str:
    response = requests.post(
        signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE),
        json={
            "name": name,
            "displayName": display_name,
            "redirectUris": redirect_uris if redirect_uris is not None else ["https://example.com/callback"],
            "grantTypes": grant_types if grant_types is not None else ["authorization_code"],
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.CREATED, response.text
    return response.json()["data"]["id"]


def get_auth_client(signoz: types.SigNoz, token: str, auth_client_id: str) -> dict:
    response = requests.get(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    return response.json()["data"]


def find_auth_client_by_name(signoz: types.SigNoz, token: str, name: str) -> dict:
    response = requests.get(
        signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE),
        params={"query": f"name = '{name}'"},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    return next(client for client in response.json()["data"]["authClients"] if client["name"] == name)


def delete_auth_client(signoz: types.SigNoz, token: str, auth_client_id: str) -> None:
    response = requests.delete(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.NO_CONTENT, response.text
