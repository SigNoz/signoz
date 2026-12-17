import pytest
from testcontainers.core.container import Network

from fixtures import types
from fixtures.signoz import create_signoz


@pytest.fixture(name="signoz", scope="package")
def signoz(  # pylint: disable=too-many-arguments,too-many-positional-arguments
    network: Network,
    zeus: types.TestContainerDocker,
    gateway: types.TestContainerDocker,
    sqlstore: types.TestContainerSQL,
    clickhouse: types.TestContainerClickhouse,
    tls: types.TLS,
    request: pytest.FixtureRequest,
    pytestconfig: pytest.Config,
    notification_channel: types.TestContainerDocker,
) -> types.SigNoz:
    return create_signoz(
        network=network,
        zeus=zeus,
        gateway=gateway,
        sqlstore=sqlstore,
        clickhouse=clickhouse,
        tls=tls,
        request=request,
        pytestconfig=pytestconfig,
        cache_key="signoz_ruler",
        env_overrides={
            "SIGNOZ_FLAGGER_CONFIG_BOOLEAN_ENABLE__LEGACY__CHANNEL__ENDPOINTS": True,
            "SIGNOZ_ALERTMANAGER_SIGNOZ_EGRESS_ALLOW__LIST": notification_channel.container_configs["8080"].address,
        },
    )
