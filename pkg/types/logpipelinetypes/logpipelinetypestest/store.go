package logpipelinetypestest

import (
	"database/sql/driver"
	"encoding/json"
	"regexp"
	"strconv"
	"strings"

	"github.com/DATA-DOG/go-sqlmock"

	"github.com/SigNoz/signoz/pkg/types/logpipelinetypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

var logPipelineColumns = []string{"id", "created_at", "updated_at", "created_by", "updated_by", "org_id", "name", "display_name", "description", "state", "filter", "data", "position"}

type StoreTest struct {
	store logpipelinetypes.Store
	mock  sqlmock.Sqlmock
}

func New(store logpipelinetypes.Store, mock sqlmock.Sqlmock) *StoreTest {
	return &StoreTest{store: store, mock: mock}
}

func (t *StoreTest) Store() logpipelinetypes.Store { return t.store }

func (t *StoreTest) Mock() sqlmock.Sqlmock { return t.mock }

// ExpectCreate returns pipeline as the inserted row.
func (t *StoreTest) ExpectCreate(pipeline *logpipelinetypes.LogPipeline) {
	t.mock.ExpectQuery(`INSERT INTO "log_pipeline"`).WillReturnRows(logPipelineRows(pipeline))
}

// ExpectCreateError fails the insert, e.g. on a UNIQUE(org_id, name) violation.
func (t *StoreTest) ExpectCreateError(err error) {
	t.mock.ExpectQuery(`INSERT INTO "log_pipeline"`).WillReturnError(err)
}

// ExpectGet returns pipeline, or no row when pipeline is nil.
func (t *StoreTest) ExpectGet(orgID valuer.UUID, id valuer.UUID, pipeline *logpipelinetypes.LogPipeline) {
	t.mock.ExpectQuery(`SELECT (.+) FROM "log_pipeline".+WHERE \(org_id = ` + quoted(orgID) + `\) AND \(id = ` + quoted(id) + `\)`).
		WillReturnRows(logPipelineRows(pipeline))
}

// ExpectListByOrgID returns pipelines as every pipeline of the org.
func (t *StoreTest) ExpectListByOrgID(orgID valuer.UUID, pipelines ...*logpipelinetypes.LogPipeline) {
	t.mock.ExpectQuery(`SELECT (.+) FROM "log_pipeline".+WHERE \(org_id = ` + quoted(orgID) + `\) ORDER BY "position" ASC, "id" ASC$`).
		WillReturnRows(logPipelineRows(pipelines...))
}

// ExpectList returns pipelines as a page whose filter matches total pipelines. where must match the
// compiled filter, or be empty for none.
func (t *StoreTest) ExpectList(orgID valuer.UUID, where string, total int64, pipelines ...*logpipelinetypes.LogPipeline) {
	rows := sqlmock.NewRows(append(logPipelineColumns, "total"))
	for _, pipeline := range pipelines {
		rows.AddRow(append(logPipelineRow(pipeline), total)...)
	}

	t.mock.ExpectQuery(`SELECT \*, COUNT\(\*\) OVER \(\) AS total FROM "log_pipeline".+WHERE \(org_id = ` + quoted(orgID) + `\)` + where + `.*ORDER BY position ASC, id ASC LIMIT`).
		WillReturnRows(rows)
}

// ExpectCount returns total as the number of pipelines the page's filter matches.
func (t *StoreTest) ExpectCount(total int64) {
	t.mock.ExpectQuery(`SELECT count\(\*\) FROM`).WillReturnRows(sqlmock.NewRows([]string{"count"}).AddRow(total))
}

// ExpectUpdate returns pipeline as the updated row, or no row when pipeline is nil, as for a stale
// updatedAt or an unknown id.
func (t *StoreTest) ExpectUpdate(orgID valuer.UUID, id valuer.UUID, pipeline *logpipelinetypes.LogPipeline) {
	t.mock.ExpectQuery(`UPDATE "log_pipeline".+WHERE \(org_id = ` + quoted(orgID) + `\) AND \(id = ` + quoted(id) + `\) AND \(updated_at = .+\) RETURNING \*`).
		WillReturnRows(logPipelineRows(pipeline))
}

// ExpectUpdatePositions expects moves in one statement and reports rowsAffected; fewer than the
// moves is a concurrent reorder.
func (t *StoreTest) ExpectUpdatePositions(orgID valuer.UUID, moves []*logpipelinetypes.LogPipelineMove, rowsAffected int64) {
	values := make([]string, len(moves))
	for index, move := range moves {
		values[index] = `\(` + quoted(move.ID) + `, ` + strconv.Itoa(move.From) + `, ` + strconv.Itoa(move.To) + `\)`
	}

	t.mock.ExpectExec(`WITH "moves" \("id", "from_position", "to_position"\) AS \(VALUES ` + strings.Join(values, ", ") + `\) UPDATE "log_pipeline" .+ SET position = moves.to_position FROM moves WHERE \(log_pipeline.org_id = ` + quoted(orgID) + `\) AND \(log_pipeline.id = moves.id\) AND \(log_pipeline.position = moves.from_position\)$`).
		WillReturnResult(sqlmock.NewResult(0, rowsAffected))
}

// ExpectDelete reports rowsAffected; 0 is an unknown id.
func (t *StoreTest) ExpectDelete(orgID valuer.UUID, id valuer.UUID, rowsAffected int64) {
	t.mock.ExpectExec(`DELETE FROM "log_pipeline".+WHERE \(org_id = ` + quoted(orgID) + `\) AND \(id = ` + quoted(id) + `\)`).
		WillReturnResult(sqlmock.NewResult(0, rowsAffected))
}

func (t *StoreTest) AssertExpectations() error {
	return t.mock.ExpectationsWereMet()
}

func logPipelineRows(pipelines ...*logpipelinetypes.LogPipeline) *sqlmock.Rows {
	rows := sqlmock.NewRows(logPipelineColumns)
	for _, pipeline := range pipelines {
		if pipeline != nil {
			rows.AddRow(logPipelineRow(pipeline)...)
		}
	}

	return rows
}

func logPipelineRow(pipeline *logpipelinetypes.LogPipeline) []driver.Value {
	data, _ := json.Marshal(pipeline.Spec)
	return []driver.Value{
		pipeline.ID.StringValue(),
		pipeline.CreatedAt,
		pipeline.UpdatedAt,
		pipeline.CreatedBy,
		pipeline.UpdatedBy,
		pipeline.OrgID.StringValue(),
		pipeline.Name,
		pipeline.DisplayName,
		pipeline.Description,
		pipeline.State.StringValue(),
		pipeline.Filter,
		string(data),
		pipeline.Position,
	}
}

func quoted(id valuer.UUID) string {
	return regexp.QuoteMeta(`'` + id.StringValue() + `'`)
}
