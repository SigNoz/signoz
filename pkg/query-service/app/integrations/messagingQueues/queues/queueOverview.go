package queues

import (
	v3 "github.com/SigNoz/signoz/pkg/query-service/model/v3"
)

func BuildOverviewQuery(queueList *QueueListRequest) (*v3.ClickHouseQuery, error) {
	if err := queueList.Validate(); err != nil {
		return nil, err
	}

	var filterItems []v3.FilterItem
	if queueList.Filters != nil {
		filterItems = queueList.Filters.Items
	}

	query := generateOverviewSQL(queueList.Start, queueList.End, filterItems)

	return &v3.ClickHouseQuery{
		Query: query,
	}, nil
}
