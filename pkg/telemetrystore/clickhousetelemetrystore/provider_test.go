package clickhousetelemetrystore

import (
	"testing"

	chproto "github.com/ClickHouse/ch-go/proto"
	"github.com/ClickHouse/clickhouse-go/v2"
	"github.com/DATA-DOG/go-sqlmock"
	cmock "github.com/SigNoz/clickhouse-go-mock"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/errors"
)

func TestCastError_ProfileErrors(t *testing.T) {
	testCases := []struct {
		name      string
		code      chproto.Error
		want      errors.Code
		notFound  bool
		forbidden bool
	}{
		{name: "SettingConstraintViolation_SettingNotAllowed", code: chproto.ErrSettingConstraintViolation, want: ErrCodeSettingNotAllowed},
		{name: "TooManyRowsOrBytes_ResultTooLarge", code: chproto.ErrTooManyRowsOrBytes, want: ErrCodeResultTooLarge},
		{name: "TooManyRows_ReadTooLarge", code: chproto.ErrTooManyRows, want: ErrCodeReadTooLarge},
		{name: "TooManyBytes_ReadTooLarge", code: chproto.ErrTooManyBytes, want: ErrCodeReadTooLarge},
		{name: "TooManyPartitions_ReadTooLarge", code: chproto.ErrTooManyPartitions, want: ErrCodeReadTooLarge},
		{name: "Readonly_ReadonlyMode", code: chproto.ErrReadonly, want: ErrCodeReadonlyMode},
		{name: "AccessDenied_AccessDenied", code: chproto.ErrAccessDenied, want: ErrCodeAccessDenied, forbidden: true},
		{name: "ThereIsNoProfile_SettingsProfileNotFound", code: chproto.ErrThereIsNoProfile, want: ErrCodeSettingsProfileNotFound, notFound: true},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := castError(&clickhouse.Exception{Code: int32(testCase.code), Message: testCase.name})

			require.Error(t, err)
			assert.True(t, errors.Asc(err, testCase.want), "got %v", err)
			assert.Equal(t, testCase.notFound, errors.Ast(err, errors.TypeNotFound), "got %v", err)
			assert.Equal(t, testCase.forbidden, errors.Ast(err, errors.TypeForbidden), "got %v", err)
			assert.Equal(t, !testCase.notFound && !testCase.forbidden, errors.Ast(err, errors.TypeInvalidInput), "got %v", err)
		})
	}
}

func TestProviderWithUser(t *testing.T) {
	conn, err := cmock.NewClickHouseWithQueryMatcher(&clickhouse.Options{}, sqlmock.QueryMatcherEqual)
	require.NoError(t, err)
	conn.ExpectClose()
	userConn, err := cmock.NewClickHouseWithQueryMatcher(&clickhouse.Options{}, sqlmock.QueryMatcherEqual)
	require.NoError(t, err)
	userConn.ExpectClose()

	p := &provider{clickHouseConn: conn, cluster: "cluster"}
	withUsers(p, map[string]clickhouse.Conn{"clickhouse_query": userConn})

	userStore, ok := p.WithUser("clickhouse_query").(*provider)
	require.True(t, ok)
	assert.NotSame(t, p, userStore)
	assert.Equal(t, "clickhouse_query", userStore.user)
	assert.Same(t, userConn, userStore.clickHouseConn)
	assert.Same(t, conn, p.clickHouseConn)
	assert.Equal(t, "cluster", userStore.Cluster())
	assert.Empty(t, p.user)

	assert.Same(t, p, p.WithUser("query_range"))
	assert.Same(t, userStore, userStore.WithUser("clickhouse_query"))

	require.NoError(t, userStore.Close())
	require.NoError(t, p.Close())
	assert.NoError(t, conn.ExpectationsWereMet())
	assert.NoError(t, userConn.ExpectationsWereMet())
}
