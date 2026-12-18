import json
import re
import time
import uuid
from collections.abc import Callable
from datetime import UTC, datetime, timedelta

import pytest
from wiremock.client import HttpMethods, Mapping, MappingRequest, MappingResponse

from fixtures import types
from fixtures.alerts import (
    get_testdata_file_path,
    update_raw_channel_config,
    update_rule_channel_name,
    verify_notification_expectation,
)
from fixtures.logger import setup_logger
from fixtures.maildev import delete_all_mails
from fixtures.notification_channel import (
    email_default_config,
    msteams_custom_text_config,
    msteams_default_config,
    opsgenie_default_config,
    pagerduty_default_config,
    slack_default_config,
    webhook_default_config,
)

logger = setup_logger(__name__)

NOTIFIERS_TEST = [
    types.AlertManagerNotificationTestCase(
        name="slack_notifier_default_templating",
        rule_path="ruler/test_scenarios/threshold_above_at_least_once/rule.json",
        alert_data=[
            types.AlertData(
                type="metrics",
                data_path="ruler/test_scenarios/threshold_above_at_least_once/alert_data.jsonl",
            ),
        ],
        channel_config=slack_default_config,
        notification_expectation=types.AMNotificationExpectation(
            should_notify=True,
            # extra wait for alertmanager server setup
            wait_time_seconds=120,
            notification_validations=[
                types.NotificationValidation(
                    destination_type="webhook",
                    validation_data={
                        "path": "/services/TEAM_ID/BOT_ID/TOKEN_ID",
                        "json_body": {
                            "username": "Alertmanager",
                            "attachments": [
                                {
                                    "color": "danger",
                                    "mrkdwn_in": ["fallback", "pretext", "text"],
                                }
                            ],
                        },
                    },
                ),
            ],
        ),
    ),
    types.AlertManagerNotificationTestCase(
        name="msteams_notifier_default_templating",
        rule_path="ruler/test_scenarios/threshold_above_at_least_once/rule.json",
        alert_data=[
            types.AlertData(
                type="metrics",
                data_path="ruler/test_scenarios/threshold_above_at_least_once/alert_data.jsonl",
            ),
        ],
        channel_config=msteams_default_config,
        notification_expectation=types.AMNotificationExpectation(
            should_notify=True,
            wait_time_seconds=120,
            notification_validations=[
                types.NotificationValidation(
                    destination_type="webhook",
                    validation_data={
                        "path": "/msteams/webhook_url",
                        "json_body": {
                            "type": "message",
                            "attachments": [
                                {
                                    "contentType": "application/vnd.microsoft.card.adaptive",
                                    "content": {
                                        "$schema": "http://adaptivecards.io/schemas/adaptive-card.json",
                                        "type": "AdaptiveCard",
                                        "version": "1.2",
                                        "body": [
                                            {
                                                "type": "TextBlock",
                                                "text": "[FIRING:1] threshold_above_at_least_once",
                                                "weight": "Bolder",
                                                "size": "Medium",
                                                "wrap": True,
                                                "color": "Attention",
                                            },
                                            {
                                                "type": "TextBlock",
                                                "text": re.compile(
                                                    r"^\*\*Alert:\*\* threshold_above_at_least_once \(critical\) - firing\n\n"
                                                    r"\*\*Summary:\*\* This alert is fired when the defined metric \(current value: 15\) crosses the threshold \(10\)\n\n"
                                                    r"\*\*Description:\*\* This alert is fired when the defined metric \(current value: 15\) crosses the threshold \(10\)\n\n"
                                                    r"\*\*Details:\*\*\n\n- \*\*threshold\.name:\*\* critical"
                                                ),
                                                "wrap": True,
                                            },
                                        ],
                                        "msteams": {"width": "full"},
                                        "actions": [
                                            {
                                                "type": "Action.OpenUrl",
                                                "title": "View Alert",
                                            }
                                        ],
                                    },
                                }
                            ],
                        },
                    },
                ),
            ],
        ),
    ),
    types.AlertManagerNotificationTestCase(
        name="msteams_notifier_custom_channel_text",
        rule_path="ruler/test_scenarios/threshold_above_at_least_once/rule.json",
        alert_data=[
            types.AlertData(
                type="metrics",
                data_path="ruler/test_scenarios/threshold_above_at_least_once/alert_data.jsonl",
            ),
        ],
        channel_config=msteams_custom_text_config,
        notification_expectation=types.AMNotificationExpectation(
            should_notify=True,
            wait_time_seconds=120,
            notification_validations=[
                types.NotificationValidation(
                    destination_type="webhook",
                    validation_data={
                        "path": "/msteams/custom_text_webhook_url",
                        "json_body": {
                            "type": "message",
                            "attachments": [
                                {
                                    "contentType": "application/vnd.microsoft.card.adaptive",
                                    "content": {
                                        "type": "AdaptiveCard",
                                        "body": [
                                            {
                                                "type": "TextBlock",
                                                "text": "Teams custom title: threshold_above_at_least_once",
                                                "color": "Attention",
                                            },
                                            {
                                                "type": "TextBlock",
                                                "text": "Teams custom description for threshold_above_at_least_once (critical)",
                                                "wrap": True,
                                            },
                                        ],
                                    },
                                }
                            ],
                        },
                    },
                ),
            ],
        ),
    ),
    types.AlertManagerNotificationTestCase(
        name="msteams_notifier_rule_body_template",
        rule_path="alertmanager/rule_body_template_rule.json",
        alert_data=[
            types.AlertData(
                type="metrics",
                data_path="ruler/test_scenarios/threshold_above_at_least_once/alert_data.jsonl",
            ),
        ],
        channel_config=msteams_custom_text_config,
        notification_expectation=types.AMNotificationExpectation(
            should_notify=True,
            wait_time_seconds=120,
            notification_validations=[
                types.NotificationValidation(
                    destination_type="webhook",
                    validation_data={
                        "path": "/msteams/custom_text_webhook_url",
                        "json_body": {
                            "type": "message",
                            "attachments": [
                                {
                                    "contentType": "application/vnd.microsoft.card.adaptive",
                                    "content": {
                                        "type": "AdaptiveCard",
                                        "body": [
                                            {
                                                "type": "TextBlock",
                                                "text": "Teams custom title: rule_body_template",
                                            },
                                            {
                                                "type": "TextBlock",
                                                "text": "Rule body for rule_body_template at severity critical",
                                                "wrap": True,
                                                "color": "Attention",
                                            },
                                        ],
                                    },
                                }
                            ],
                        },
                    },
                ),
            ],
        ),
    ),
    types.AlertManagerNotificationTestCase(
        name="pagerduty_notifier_default_templating",
        rule_path="ruler/test_scenarios/threshold_above_at_least_once/rule.json",
        alert_data=[
            types.AlertData(
                type="metrics",
                data_path="ruler/test_scenarios/threshold_above_at_least_once/alert_data.jsonl",
            ),
        ],
        channel_config=pagerduty_default_config,
        notification_expectation=types.AMNotificationExpectation(
            should_notify=True,
            wait_time_seconds=120,
            notification_validations=[
                types.NotificationValidation(
                    destination_type="webhook",
                    validation_data={
                        "path": "/v2/enqueue",
                        "json_body": {
                            "routing_key": "PagerDutyRoutingKey",
                            "event_action": "trigger",
                            "payload": {
                                "source": "SigNoz Alert Manager",
                                "severity": "critical",
                                "custom_details": {
                                    "firing": {
                                        "Annotations": [
                                            {"description = This alert is fired when the defined metric (current value": "15) crosses the threshold (10)"},
                                        ],
                                        "Labels": [
                                            "alertname = threshold_above_at_least_once",
                                            "severity = critical",
                                            "threshold.name = critical",
                                        ],
                                    }
                                },
                            },
                            "client": "SigNoz Alert Manager",
                            "client_url": "https://enter-signoz-host-n-port-here/alerts",
                        },
                    },
                ),
            ],
        ),
    ),
    types.AlertManagerNotificationTestCase(
        name="opsgenie_notifier_default_templating",
        rule_path="ruler/test_scenarios/threshold_above_at_least_once/rule.json",
        alert_data=[
            types.AlertData(
                type="metrics",
                data_path="ruler/test_scenarios/threshold_above_at_least_once/alert_data.jsonl",
            ),
        ],
        channel_config=opsgenie_default_config,
        notification_expectation=types.AMNotificationExpectation(
            should_notify=True,
            wait_time_seconds=120,
            notification_validations=[
                types.NotificationValidation(
                    destination_type="webhook",
                    validation_data={
                        "path": "/v2/alerts",
                        "json_body": {
                            "message": "threshold_above_at_least_once",
                            "details": {
                                "alertname": "threshold_above_at_least_once",
                                "severity": "critical",
                                "threshold.name": "critical",
                            },
                            "priority": "P1",
                        },
                    },
                ),
            ],
        ),
    ),
    types.AlertManagerNotificationTestCase(
        name="webhook_notifier_default_templating",
        rule_path="ruler/test_scenarios/threshold_above_at_least_once/rule.json",
        alert_data=[
            types.AlertData(
                type="metrics",
                data_path="ruler/test_scenarios/threshold_above_at_least_once/alert_data.jsonl",
            ),
        ],
        channel_config=webhook_default_config,
        notification_expectation=types.AMNotificationExpectation(
            should_notify=True,
            wait_time_seconds=120,
            notification_validations=[
                types.NotificationValidation(
                    destination_type="webhook",
                    validation_data={
                        "path": "/webhook/webhook_url",
                        "json_body": {
                            "status": "firing",
                            "alerts": [
                                {
                                    "status": "firing",
                                    "labels": {
                                        "alertname": "threshold_above_at_least_once",
                                        "severity": "critical",
                                        "threshold.name": "critical",
                                    },
                                    "annotations": {
                                        "description": "This alert is fired when the defined metric (current value: 15) crosses the threshold (10)",
                                        "summary": "This alert is fired when the defined metric (current value: 15) crosses the threshold (10)",
                                    },
                                }
                            ],
                            "commonLabels": {
                                "alertname": "threshold_above_at_least_once",
                                "severity": "critical",
                                "threshold.name": "critical",
                            },
                            "commonAnnotations": {
                                "description": "This alert is fired when the defined metric (current value: 15) crosses the threshold (10)",
                                "summary": "This alert is fired when the defined metric (current value: 15) crosses the threshold (10)",
                            },
                        },
                    },
                ),
            ],
        ),
    ),
    types.AlertManagerNotificationTestCase(
        name="email_notifier_default_templating",
        rule_path="ruler/test_scenarios/threshold_above_at_least_once/rule.json",
        alert_data=[
            types.AlertData(
                type="metrics",
                data_path="ruler/test_scenarios/threshold_above_at_least_once/alert_data.jsonl",
            ),
        ],
        channel_config=email_default_config,
        notification_expectation=types.AMNotificationExpectation(
            should_notify=True,
            wait_time_seconds=120,
            notification_validations=[
                types.NotificationValidation(
                    destination_type="email",
                    validation_data={
                        "subject": re.compile(r'\[FIRING:1\] threshold_above_at_least_once for  \(alertname="threshold_above_at_least_once", ruleSource="http://localhost:8080/alerts/overview\?ruleId=[0-9a-f-]+", severity="critical", threshold\.name="critical"\)'),
                    },
                ),
            ],
        ),
    ),
]


@pytest.mark.parametrize(
    "notifier_test_case",
    NOTIFIERS_TEST,
    ids=lambda notifier_test_case: notifier_test_case.name,
)
def test_notifier_templating(  # pylint: disable=too-many-arguments,too-many-positional-arguments
    notification_channel: types.TestContainerDocker,
    make_http_mocks: Callable[[types.TestContainerDocker, list[Mapping]], None],
    create_notification_channel: Callable[[dict], str],
    create_alert_rule: Callable[[dict], str],
    insert_alert_data: Callable[[list[types.AlertData], datetime], None],
    maildev: types.TestContainerDocker,
    notifier_test_case: types.AlertManagerNotificationTestCase,
):
    channel_name = str(uuid.uuid4())

    channel_config = update_raw_channel_config(notifier_test_case.channel_config, notification_channel)
    logger.info("Channel config: %s", {"channel_config": channel_config})

    webhook_validations = [v for v in notifier_test_case.notification_expectation.notification_validations if v.destination_type == "webhook"]
    if len(webhook_validations) > 0:
        mock_mappings = [
            Mapping(
                request=MappingRequest(method=HttpMethods.POST, url=v.validation_data["path"]),
                response=MappingResponse(status=200, json_body={}),
                persistent=False,
            )
            for v in webhook_validations
        ]

        make_http_mocks(notification_channel, mock_mappings)
        logger.info("Mock mappings created")

    if any(v.destination_type == "email" for v in notifier_test_case.notification_expectation.notification_validations):
        delete_all_mails(maildev)
        logger.info("Mails deleted")

    create_notification_channel({"name": channel_name, "config": channel_config})
    logger.info("Channel created with name: %s", {"channel_name": channel_name})

    time.sleep(12)

    insert_alert_data(
        notifier_test_case.alert_data,
        base_time=datetime.now(tz=UTC) - timedelta(minutes=5),
    )

    rule_path = get_testdata_file_path(notifier_test_case.rule_path)
    with open(rule_path, encoding="utf-8") as f:
        rule_data = json.loads(f.read())
    update_rule_channel_name(rule_data, channel_name)
    rule_id = create_alert_rule(rule_data)
    logger.info("rule created: %s", {"rule_id": rule_id, "rule_name": rule_data["alert"]})

    verify_notification_expectation(
        notification_channel,
        maildev,
        notifier_test_case.notification_expectation,
    )
