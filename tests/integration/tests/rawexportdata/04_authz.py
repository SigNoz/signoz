from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from http import HTTPStatus

import pytest
import requests
from wiremock.resources.mappings import Mapping

from fixtures import types
from fixtures.auth import (
    USER_ADMIN_EMAIL,
    USER_ADMIN_PASSWORD,
    add_license,
    change_user_role,
    create_active_user,
)
from fixtures.logs import Logs
from fixtures.querier import BuilderQuery, QueryRangeRequest
from fixtures.role import transaction_group

user_password = "password123Z$"
viewer_email = "export-viewer@authz.test"
scoped_role = "export-scope-key-a"
scoped_email = "export-scope-key-a@authz.test"


def test_setup(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    make_http_mocks: Callable[[types.TestContainerDocker, list[Mapping]], None],
    get_token: Callable[[str, str], str],
    create_role: Callable[..., str],
) -> None:
    add_license(signoz, make_http_mocks, get_token)

    admin_token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    create_active_user(signoz, admin_token, email=viewer_email, role="signoz-viewer", password=user_password)

    create_role(
        admin_token,
        scoped_role,
        [transaction_group("read", "telemetryresource", "logs", ["builder_query/signoz.workspace.key.id/key-a"])],
    )
    user_id = create_active_user(signoz, admin_token, email=scoped_email, role="signoz-viewer", password=user_password)
    change_user_role(signoz, admin_token, user_id, "signoz-viewer", scoped_role)


@pytest.mark.parametrize(
    "email,password,query,expected",
    [
        pytest.param(viewer_email, user_password, BuilderQuery(signal="logs"), HTTPStatus.OK, id="viewer_logs"),
        pytest.param(viewer_email, user_password, BuilderQuery(signal="traces"), HTTPStatus.OK, id="viewer_traces"),
        pytest.param(viewer_email, user_password, BuilderQuery(signal="logs", source="audit"), HTTPStatus.FORBIDDEN, id="viewer_audit_logs"),
        pytest.param(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD, BuilderQuery(signal="logs", source="audit"), HTTPStatus.OK, id="admin_audit_logs"),
        pytest.param(scoped_email, user_password, BuilderQuery(signal="logs", filter_expression="signoz.workspace.key.id = 'key-a'"), HTTPStatus.OK, id="scoped_granted_key"),
        pytest.param(scoped_email, user_password, BuilderQuery(signal="logs"), HTTPStatus.FORBIDDEN, id="scoped_no_filter"),
        pytest.param(scoped_email, user_password, BuilderQuery(signal="logs", filter_expression="signoz.workspace.key.id = 'key-b'"), HTTPStatus.FORBIDDEN, id="scoped_other_key"),
        pytest.param(scoped_email, user_password, BuilderQuery(signal="traces", filter_expression="signoz.workspace.key.id = 'key-a'"), HTTPStatus.FORBIDDEN, id="scoped_ungranted_signal"),
    ],
)
def test_export_authz(
    signoz: types.SigNoz,
    get_token: Callable[[str, str], str],
    insert_logs: Callable[[list[Logs]], None],
    email: str,
    password: str,
    query: BuilderQuery,
    expected: HTTPStatus,
) -> None:
    now = datetime.now(tz=UTC)
    # Without an ingested key-a log the querier rejects the key filter as unknown.
    insert_logs([Logs(timestamp=now - timedelta(seconds=1), resources={"signoz.workspace.key.id": "key-a"}, body="key-a-0")])

    response = requests.post(
        signoz.self.host_configs["8080"].get("/api/v1/export_raw_data"),
        json=QueryRangeRequest(
            start=int((now - timedelta(minutes=5)).timestamp() * 1e9),
            end=int(now.timestamp() * 1e9),
            queries=[query],
        ).to_dict(),
        timeout=30,
        headers={"authorization": f"Bearer {get_token(email, password)}"},
    )

    assert response.status_code == expected, response.text
