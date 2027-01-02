from collections.abc import Callable
from http import HTTPStatus

import requests

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD
from fixtures.logger import setup_logger

logger = setup_logger(__name__)


def test_large_response_is_gzipped_when_accepted(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    admin_token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    plain = requests.get(
        signoz.self.host_configs["8080"].get("/api/v1/user/preferences"),
        headers={"Authorization": f"Bearer {admin_token}", "Accept-Encoding": "identity"},
        timeout=2,
    )

    assert plain.status_code == HTTPStatus.OK
    assert "Content-Encoding" not in plain.headers
    assert "Accept-Encoding" in plain.headers["Vary"]
    assert len(plain.content) > 1024

    # requests decompresses the body, so .json() also proves it is valid gzip
    compressed = requests.get(
        signoz.self.host_configs["8080"].get("/api/v1/user/preferences"),
        headers={"Authorization": f"Bearer {admin_token}", "Accept-Encoding": "gzip"},
        timeout=2,
    )

    assert compressed.status_code == HTTPStatus.OK
    assert compressed.headers["Content-Encoding"] == "gzip"
    assert "Accept-Encoding" in compressed.headers["Vary"]
    assert sorted(compressed.json()["data"], key=lambda preference: preference["name"]) == sorted(plain.json()["data"], key=lambda preference: preference["name"])


def test_small_response_is_not_gzipped(signoz: types.SigNoz):
    response = requests.get(
        signoz.self.host_configs["8080"].get("/api/v1/health"),
        headers={"Accept-Encoding": "gzip"},
        timeout=2,
    )

    assert response.status_code == HTTPStatus.OK
    assert response.json() == {"status": "ok"}
    assert "Content-Encoding" not in response.headers
