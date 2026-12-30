import time
import uuid
from collections.abc import Callable
from http import HTTPStatus

import pytest
import requests
from sqlalchemy import text

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD
from fixtures.maildev import (
    MAILDEV_INCOMING_PASS,
    SMTP_TEST_FROM,
    delete_all_mails,
    verify_email_received,
)
from fixtures.notification_channel import assert_email_channel_payload_clean, send_test_notification

TIMEOUT = 10

BASE_URL = "/api/v2/notification_channels"


@pytest.mark.parametrize(
    "kind,spec,updated_spec",
    [
        pytest.param("webhook", {"url": "https://webhook.test/crud-original"}, {"url": "https://webhook.test/crud-updated"}, id="webhook"),
        pytest.param(
            "slack",
            {"apiUrl": "https://hooks.slack.test/services/T/B/X", "channel": "#crud-original"},
            {"apiUrl": "https://hooks.slack.test/services/T/B/X", "channel": "#crud-updated"},
            id="slack",
        ),
        pytest.param("pagerduty", {"routingKey": "crud-original-routing-key"}, {"routingKey": "crud-updated-routing-key"}, id="pagerduty"),
        pytest.param(
            "opsgenie",
            {"apiKey": "crud-original-api-key", "message": "{{ .CommonLabels.alertname }}"},
            {"apiKey": "crud-updated-api-key", "message": "{{ .CommonLabels.alertname }}"},
            id="opsgenie",
        ),
        pytest.param("msteams", {"webhookUrl": "https://teams.test/crud-original"}, {"webhookUrl": "https://teams.test/crud-updated"}, id="msteams"),
        pytest.param("email", {"to": "crud-original@integration.test"}, {"to": "crud-updated@integration.test"}, id="email"),
    ],
)
def test_channel_crud(  # pylint: disable=too-many-arguments,too-many-positional-arguments
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    kind: str,
    spec: dict,
    updated_spec: dict,
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    name = f"crud-{kind}-{uuid.uuid4()}"

    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json={"name": name, "config": {"kind": kind, "spec": spec}},
        headers={"Authorization": f"Bearer {token}"},
        timeout=TIMEOUT,
    )
    assert response.status_code == HTTPStatus.CREATED, response.text
    created = response.json()["data"]
    channel_id = created["id"]
    assert created["name"] == name
    assert created["config"]["kind"] == kind

    response = requests.get(signoz.self.host_configs["8080"].get(BASE_URL), params={"query": name}, headers={"Authorization": f"Bearer {token}"}, timeout=TIMEOUT)
    assert response.status_code == HTTPStatus.OK, response.text
    assert [(channel["id"], channel["name"], channel["kind"]) for channel in response.json()["data"]["channels"]] == [(channel_id, name, kind)]

    response = requests.get(signoz.self.host_configs["8080"].get(f"{BASE_URL}/{channel_id}"), headers={"Authorization": f"Bearer {token}"}, timeout=TIMEOUT)
    assert response.status_code == HTTPStatus.OK, response.text
    fetched_spec = response.json()["data"]["config"]["spec"]
    for field, value in spec.items():
        assert fetched_spec[field] == value, field

    response = requests.put(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{channel_id}"),
        json={"config": {"kind": kind, "spec": updated_spec}},
        headers={"Authorization": f"Bearer {token}"},
        timeout=TIMEOUT,
    )
    assert response.status_code == HTTPStatus.OK, response.text

    response = requests.get(signoz.self.host_configs["8080"].get(f"{BASE_URL}/{channel_id}"), headers={"Authorization": f"Bearer {token}"}, timeout=TIMEOUT)
    assert response.status_code == HTTPStatus.OK, response.text
    fetched_spec = response.json()["data"]["config"]["spec"]
    for field, value in updated_spec.items():
        assert fetched_spec[field] == value, field

    response = requests.delete(signoz.self.host_configs["8080"].get(f"{BASE_URL}/{channel_id}"), headers={"Authorization": f"Bearer {token}"}, timeout=TIMEOUT)
    assert response.status_code == HTTPStatus.NO_CONTENT, response.text

    response = requests.get(signoz.self.host_configs["8080"].get(f"{BASE_URL}/{channel_id}"), headers={"Authorization": f"Bearer {token}"}, timeout=TIMEOUT)
    assert response.status_code == HTTPStatus.NOT_FOUND, response.text


def test_channels_require_authentication(signoz: types.SigNoz) -> None:
    response = requests.get(signoz.self.host_configs["8080"].get(BASE_URL), timeout=TIMEOUT)
    assert response.status_code == HTTPStatus.UNAUTHORIZED, response.text


@pytest.mark.parametrize(
    "transport_field",
    [
        pytest.param({"from": "spoofed@integration.test"}, id="from"),
        pytest.param({"smarthost": "smtp.attacker.test:2525"}, id="smarthost"),
        pytest.param({"authPassword": "tenant-posted-secret"}, id="auth_password"),
    ],
)
def test_email_channel_rejects_smtp_settings(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    transport_field: dict,
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json={"name": f"hostile-email-{uuid.uuid4()}", "config": {"kind": "email", "spec": {"to": "hostile@integration.test", **transport_field}}},
        headers={"Authorization": f"Bearer {token}"},
        timeout=TIMEOUT,
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text


def test_email_channel_never_stores_or_serves_smtp_settings(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    create_notification_channel: Callable[[dict], str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    channel_id = create_notification_channel(
        {
            "name": f"clean-email-{uuid.uuid4()}",
            "config": {"kind": "email", "spec": {"to": "clean@integration.test", "headers": {"Subject": "clean subject"}}},
        }
    )

    response = requests.get(signoz.self.host_configs["8080"].get(f"{BASE_URL}/{channel_id}"), headers={"Authorization": f"Bearer {token}"}, timeout=TIMEOUT)
    assert response.status_code == HTTPStatus.OK, response.text
    served = response.json()["data"]["config"]["spec"]
    assert set(served) == {"to", "html", "headers", "sendResolved"}
    assert served["to"] == "clean@integration.test"
    assert served["headers"] == {"Subject": "clean subject"}
    assert MAILDEV_INCOMING_PASS not in response.text
    assert SMTP_TEST_FROM not in response.text

    with signoz.sqlstore.conn.connect() as conn:
        stored = conn.execute(
            text("SELECT data FROM notification_channel WHERE id = :id"),
            {"id": channel_id},
        ).fetchone()
        assert stored is not None
        assert_email_channel_payload_clean(stored[0])

        configs = conn.execute(text("SELECT config FROM alertmanager_config")).fetchall()
        assert len(configs) > 0
        for (config_raw,) in configs:
            assert MAILDEV_INCOMING_PASS not in config_raw
            assert '"smtp_auth_password"' not in config_raw
            assert '"auth_password"' not in config_raw


def test_email_test_channel_delivers_via_env_transport(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    maildev: types.TestContainerDocker,
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    delete_all_mails(maildev)

    recipient = f"delivery-{uuid.uuid4()}@integration.test"
    send_test_notification(signoz, token, {"kind": "email", "spec": {"to": recipient}})

    deadline = time.time() + 30
    while time.time() < deadline:
        if verify_email_received(maildev, {"to": recipient, "from": SMTP_TEST_FROM}):
            return
        time.sleep(1)
    raise AssertionError(f"no email delivered to {recipient} from {SMTP_TEST_FROM}")
