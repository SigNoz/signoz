import hashlib
import uuid
from collections.abc import Callable, Generator
from datetime import UTC, datetime
from http import HTTPStatus

import pytest
import requests
from sqlalchemy import sql

from fixtures import types
from fixtures.auth import (
    USER_ADMIN_EMAIL,
    USER_ADMIN_PASSWORD,
    USERS_BASE,
    change_user_role,
    create_active_user,
)


@pytest.fixture(name="seed_other_org_snip", scope="function")
def seed_other_org_snip(signoz: types.SigNoz) -> Generator[Callable[[str], str]]:
    seeded: list[tuple[str, str]] = []

    def _seed(target_path: str) -> str:
        org_id = str(uuid.uuid4())
        snip_id = str(uuid.uuid4())
        content_hash = hashlib.sha256(f"user\x00{target_path}\x00\x00".encode()).hexdigest()
        now = datetime.now(UTC)

        with signoz.sqlstore.conn.begin() as conn:
            conn.execute(
                sql.text("INSERT INTO organizations (id, name, alias, key, display_name, created_at, updated_at) VALUES (:id, :name, :alias, :key, :display_name, :created_at, :updated_at)"),
                {
                    "id": org_id,
                    "name": f"other-org-{org_id[:8]}",
                    "alias": f"other-{org_id[:8]}",
                    "key": 999999,
                    "display_name": "Other Org",
                    "created_at": now,
                    "updated_at": now,
                },
            )
            conn.execute(
                sql.text("INSERT INTO snip (id, org_id, source, content_hash, path, query, fragment, last_seen_at, created_at, updated_at) VALUES (:id, :org_id, :source, :content_hash, :path, NULL, NULL, :last_seen_at, :created_at, :updated_at)"),
                {
                    "id": snip_id,
                    "org_id": org_id,
                    "source": "user",
                    "content_hash": content_hash,
                    "path": target_path,
                    "last_seen_at": now,
                    "created_at": now,
                    "updated_at": now,
                },
            )

        seeded.append((org_id, snip_id))
        return snip_id

    yield _seed

    if seeded:
        with signoz.sqlstore.conn.begin() as conn:
            for org_id, snip_id in reversed(seeded):
                conn.execute(sql.text("DELETE FROM snip WHERE id = :id"), {"id": snip_id})
                conn.execute(sql.text("DELETE FROM organizations WHERE id = :id"), {"id": org_id})


@pytest.fixture(name="create_custom_role_user", scope="function")
def create_custom_role_user(
    signoz: types.SigNoz,
    get_token: Callable[[str, str], str],
    create_role: Callable[..., str],
) -> Generator[Callable[[str, str, str, str], tuple[str, str]]]:
    admin_token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    headers = {"Authorization": f"Bearer {admin_token}"}
    created: list[tuple[str, str]] = []

    def _create(role_name: str, email: str, password: str, display_name: str) -> tuple[str, str]:
        role_id = create_role(admin_token, role_name, [])
        user_id = create_active_user(signoz, admin_token, email=email, role="signoz-viewer", password=password, name=display_name)
        change_user_role(signoz, admin_token, user_id, "signoz-viewer", role_name)
        created.append((role_id, user_id))
        return role_id, user_id

    yield _create

    for role_id, user_id in reversed(created):
        delete_user_resp = requests.delete(
            signoz.self.host_configs["8080"].get(f"{USERS_BASE}/{user_id}"),
            headers=headers,
            timeout=5,
        )
        assert delete_user_resp.status_code == HTTPStatus.NO_CONTENT, delete_user_resp.text

        with signoz.sqlstore.conn.begin() as conn:
            conn.execute(sql.text("DELETE FROM users WHERE id = :id"), {"id": user_id})

        delete_role_resp = requests.delete(
            signoz.self.host_configs["8080"].get(f"/api/v1/roles/{role_id}"),
            headers=headers,
            timeout=5,
        )
        assert delete_role_resp.status_code == HTTPStatus.NO_CONTENT, delete_role_resp.text
