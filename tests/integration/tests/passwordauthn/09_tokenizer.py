import threading
import time
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from http import HTTPStatus

import requests
from sqlalchemy import sql

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD


def test_last_observed_at_is_flushed(signoz: types.SigNoz, get_token: Callable[[str, str], str]) -> None:
    """Verify the tokenizer GC persists the cached last observed at of a used token to the sql store."""
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.get(
        signoz.self.host_configs["8080"].get("/api/v2/users/me"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK

    deadline = time.time() + 30
    while time.time() < deadline:
        with signoz.sqlstore.conn.connect() as conn:
            row = conn.execute(
                sql.text("SELECT last_observed_at FROM auth_token WHERE access_token = :access_token"),
                {"access_token": token},
            ).fetchone()

        if row is not None and row[0] is not None:
            return

        time.sleep(1)

    raise AssertionError("last_observed_at was not flushed to the sql store within 30s")


def test_concurrent_rotations(signoz: types.SigNoz, get_tokens: Callable[[str, str], tuple[str, str]]) -> None:
    """Verify concurrent rotations of one token pair all return the same rotated pair."""
    access_token, refresh_token = get_tokens(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    concurrency = 10
    barrier = threading.Barrier(concurrency)

    def rotate() -> requests.Response:
        barrier.wait()
        return requests.post(
            signoz.self.host_configs["8080"].get("/api/v2/sessions/rotate"),
            json={"refreshToken": refresh_token},
            headers={"Authorization": f"Bearer {access_token}"},
            timeout=10,
        )

    with ThreadPoolExecutor(max_workers=concurrency) as executor:
        responses = list(executor.map(lambda _: rotate(), range(concurrency)))

    assert [response.status_code for response in responses] == [HTTPStatus.OK] * concurrency

    pairs = {(response.json()["data"]["accessToken"], response.json()["data"]["refreshToken"]) for response in responses}
    assert len(pairs) == 1

    rotated_access_token, rotated_refresh_token = pairs.pop()
    assert rotated_access_token != access_token
    assert rotated_refresh_token != refresh_token

    with signoz.sqlstore.conn.connect() as conn:
        rows = conn.execute(
            sql.text("SELECT access_token, refresh_token, prev_access_token FROM auth_token WHERE refresh_token = :refresh_token OR prev_refresh_token = :refresh_token"),
            {"refresh_token": refresh_token},
        ).fetchall()

    assert [tuple(row) for row in rows] == [(rotated_access_token, rotated_refresh_token, access_token)]

    response = requests.get(
        signoz.self.host_configs["8080"].get("/api/v2/users/me"),
        headers={"Authorization": f"Bearer {rotated_access_token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK


def test_expired_token_is_deleted(signoz: types.SigNoz, get_token: Callable[[str, str], str]) -> None:
    """Verify the tokenizer GC deletes a token past its max lifetime from the sql store."""
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    with signoz.sqlstore.conn.begin() as conn:
        conn.execute(
            sql.text("UPDATE auth_token SET created_at = :created_at WHERE access_token = :access_token"),
            {"created_at": datetime.now(UTC) - timedelta(days=31), "access_token": token},
        )

    deadline = time.time() + 30
    while time.time() < deadline:
        with signoz.sqlstore.conn.connect() as conn:
            row = conn.execute(
                sql.text("SELECT id FROM auth_token WHERE access_token = :access_token"),
                {"access_token": token},
            ).fetchone()

        if row is None:
            return

        time.sleep(1)

    raise AssertionError("expired token was not deleted from the sql store within 30s")
