import pytest
from testcontainers.core.container import Network

from fixtures import types
from fixtures.authclient import AUTH_CLIENT_DOMAIN, MCP_URL
from fixtures.signoz import create_signoz


@pytest.fixture(name="signoz", scope="package")
def signoz_auth_client(
    network: Network,
    zeus: types.TestContainerDocker,
    gateway: types.TestContainerDocker,
    sqlstore: types.TestContainerSQL,
    clickhouse: types.TestContainerClickhouse,
    request: pytest.FixtureRequest,
    pytestconfig: pytest.Config,
) -> types.SigNoz:
    return create_signoz(
        network=network,
        zeus=zeus,
        gateway=gateway,
        sqlstore=sqlstore,
        clickhouse=clickhouse,
        request=request,
        pytestconfig=pytestconfig,
        cache_key="signoz-auth-client",
        env_overrides={
            "SIGNOZ_FLAGGER_CONFIG_BOOLEAN_USE__AUTH__CLIENT": True,
            "SIGNOZ_GLOBAL_EXTERNAL__URL": "http://localhost:8080",
            "SIGNOZ_GLOBAL_MCP__URL": MCP_URL,
            "SIGNOZ_AUTHCLIENT_DOMAIN": AUTH_CLIENT_DOMAIN,
        },
    )
