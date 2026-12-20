from collections.abc import Callable
from datetime import datetime, timedelta
from http import HTTPStatus

import pytest
import requests

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD
from fixtures.semconvfamilies import (
    BOTH,
    CURRENT_KEY,
    NEITHER,
    NEW,
    OLD,
    OLD_KEY,
    PREFIX,
)

# The Exists operators read no value, but the API drops a tag without one.
FAMILY_MATRIX = [
    pytest.param("In", ["production"], {OLD, NEW}, id="in_matches_either_spelling"),
    pytest.param("In", ["staging"], {BOTH}, id="in_current_wins_on_conflict"),
    pytest.param("In", ["production", "staging"], {OLD, NEW, BOTH}, id="in_matches_merged_value"),
    pytest.param("NotIn", ["production"], {BOTH, NEITHER}, id="not_in_keeps_keyless_and_conflict"),
    pytest.param("Equals", ["production"], {OLD, NEW}, id="eq_matches_either_spelling"),
    pytest.param("NotEquals", ["production"], {BOTH, NEITHER}, id="neq_keeps_keyless_and_conflict"),
    pytest.param("NotEquals", ["production", "staging"], {NEITHER}, id="neq_two_values_matches_neither"),
    pytest.param("Contains", ["PROD"], {OLD, NEW}, id="contains_matches_merged_value"),
    pytest.param("NotContains", ["prod"], {BOTH, NEITHER}, id="not_contains_keeps_keyless"),
    pytest.param("Exists", ["any"], {OLD, NEW, BOTH}, id="exists_is_any_member"),
    pytest.param("NotExists", ["any"], {NEITHER}, id="not_exists_is_no_member"),
]

LITERAL_MATRIX = [
    pytest.param("In", ["production"], {NEW}, id="literal_in_reads_one_spelling"),
    pytest.param("NotIn", ["production"], {OLD, BOTH, NEITHER}, id="literal_not_in_reads_one_spelling"),
]


@pytest.mark.parametrize("operator,values,expected", FAMILY_MATRIX)
@pytest.mark.parametrize("requested_key", [CURRENT_KEY, OLD_KEY], ids=["current", "old"])
def test_exceptions_filter_on_family(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    family_exceptions: datetime,
    requested_key: str,
    operator: str,
    values: list[str],
    expected: set[str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    window = {
        "start": str(int((family_exceptions - timedelta(minutes=2)).timestamp() * 1e9)),
        "end": str(int((family_exceptions + timedelta(minutes=1)).timestamp() * 1e9)),
        "tags": [{"key": requested_key, "tagType": "ResourceAttribute", "stringValues": values, "operator": operator}],
    }

    listed = requests.post(
        signoz.self.host_configs["8080"].get("/api/v1/listErrors"),
        headers={"authorization": f"Bearer {token}"},
        json={**window, "limit": 100, "offset": 0},
        timeout=30,
    )
    assert listed.status_code == HTTPStatus.OK, listed.text
    assert {row["serviceName"] for row in listed.json() or [] if row["serviceName"].startswith(PREFIX)} == expected

    counted = requests.post(
        signoz.self.host_configs["8080"].get("/api/v1/countErrors"),
        headers={"authorization": f"Bearer {token}"},
        json=window,
        timeout=30,
    )
    assert counted.status_code == HTTPStatus.OK, counted.text
    assert counted.json() == len(expected)


@pytest.mark.parametrize("operator,values,expected", LITERAL_MATRIX)
def test_exceptions_flag_off_stays_literal(
    signoz_families_off: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    family_exceptions: datetime,
    operator: str,
    values: list[str],
    expected: set[str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    listed = requests.post(
        signoz_families_off.self.host_configs["8080"].get("/api/v1/listErrors"),
        headers={"authorization": f"Bearer {token}"},
        json={
            "start": str(int((family_exceptions - timedelta(minutes=2)).timestamp() * 1e9)),
            "end": str(int((family_exceptions + timedelta(minutes=1)).timestamp() * 1e9)),
            "tags": [{"key": CURRENT_KEY, "tagType": "ResourceAttribute", "stringValues": values, "operator": operator}],
            "limit": 100,
            "offset": 0,
        },
        timeout=30,
    )
    assert listed.status_code == HTTPStatus.OK, listed.text
    assert {row["serviceName"] for row in listed.json() or [] if row["serviceName"].startswith(PREFIX)} == expected
