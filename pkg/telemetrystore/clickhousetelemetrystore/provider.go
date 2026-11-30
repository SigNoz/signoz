package clickhousetelemetrystore

import (
	"context"

	chproto "github.com/ClickHouse/ch-go/proto"
	"github.com/ClickHouse/clickhouse-go/v2"
	"github.com/ClickHouse/clickhouse-go/v2/lib/driver"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/telemetrystore"
	"github.com/SigNoz/signoz/pkg/types/telemetrystoretypes"
	"go.opentelemetry.io/otel/metric"
)

var (
	ErrCodeSyntaxError       = errors.MustNewCode("syntax_error")
	ErrCodeUnknownTable      = errors.MustNewCode("unknown_table")
	ErrCodeUnknownDatabase   = errors.MustNewCode("unknown_database")
	ErrCodeUnknownIdentifier = errors.MustNewCode("unknown_identifier")
	ErrCodeIllegalArgument   = errors.MustNewCode("illegal_argument")

	ErrCodeDistributedSubqueryDenied = errors.MustNewCode("distributed_subquery_denied")
	ErrCodeDecimalOverflow           = errors.MustNewCode("decimal_overflow")
	ErrCodeNoCommonType              = errors.MustNewCode("no_common_type")
	ErrCodeNotAnAggregate            = errors.MustNewCode("not_an_aggregate")
	ErrCodeIllegalAggregation        = errors.MustNewCode("illegal_aggregation")
	ErrCodeInvalidRegexp             = errors.MustNewCode("invalid_regexp")
	ErrCodeSettingNotAllowed         = errors.MustNewCode("setting_not_allowed")
	ErrCodeSettingsProfileNotFound   = errors.MustNewCode("settings_profile_not_found")
	ErrCodeResultTooLarge            = errors.MustNewCode("result_too_large")
	ErrCodeReadTooLarge              = errors.MustNewCode("read_too_large")
	ErrCodeReadonlyMode              = errors.MustNewCode("readonly_mode")
	ErrCodeAccessDenied              = errors.MustNewCode("access_denied")

	ErrCodeQueryCanceled   = errors.MustNewCode("query_canceled")
	ErrCodeQueryTimeout    = errors.MustNewCode("query_timeout")
	ErrCodeExecutionFailed = errors.MustNewCode("execution_failed")
)

// Codes absent from this map fall through to the raw driver error in castError.
var clickHouseExceptionWrappers = map[chproto.Error]func(cause error, ex *clickhouse.Exception) error{
	chproto.ErrSyntaxError: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeSyntaxError, "SQL syntax error: %s", ex.Message)
	},
	chproto.ErrUnknownTable: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapNotFoundf(cause, ErrCodeUnknownTable, "unknown table: %s", ex.Message)
	},
	chproto.ErrUnknownDatabase: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapNotFoundf(cause, ErrCodeUnknownDatabase, "unknown database: %s", ex.Message)
	},
	chproto.ErrUnknownIdentifier: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeUnknownIdentifier, "unknown identifier: %s", ex.Message)
	},
	chproto.ErrUnknownFunction: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeUnknownIdentifier, "unknown function: %s", ex.Message)
	},
	chproto.ErrUnknownAggregateFunction: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeUnknownIdentifier, "unknown aggregate function: %s", ex.Message)
	},
	chproto.ErrUnknownType: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeUnknownIdentifier, "unknown type: %s", ex.Message)
	},
	chproto.ErrUnknownStorage: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeUnknownIdentifier, "unknown storage engine: %s", ex.Message)
	},
	chproto.ErrIllegalColumn: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeUnknownIdentifier, "illegal column: %s", ex.Message)
	},
	chproto.ErrUnknownElementInAst: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeSyntaxError, "unknown element in SQL AST: %s", ex.Message)
	},
	chproto.ErrUnknownTypeOfQuery: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeSyntaxError, "unknown query type: %s", ex.Message)
	},
	chproto.ErrIllegalTypeOfArgument: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeIllegalArgument, "illegal argument type: %s", ex.Message)
	},
	chproto.ErrNumberOfArgumentsDoesntMatch: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeIllegalArgument, "wrong number of arguments: %s", ex.Message)
	},
	chproto.ErrTooManyArgumentsForFunction: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeIllegalArgument, "too many arguments to function: %s", ex.Message)
	},
	chproto.ErrTooLessArgumentsForFunction: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeIllegalArgument, "too few arguments to function: %s", ex.Message)
	},
	chproto.ErrBadGet: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeIllegalArgument, "parameter of the wrong type: %s", ex.Message).
			WithSuggestions("write numeric function parameters in the type the function expects, for example 1.0 rather than 1 where it takes a Float64")
	},
	chproto.ErrDistributedInJoinSubqueryDenied: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeDistributedSubqueryDenied, "IN or JOIN subquery over a distributed table is not allowed: %s", ex.Message).
			WithSuggestions("use GLOBAL IN or GLOBAL JOIN for the subquery")
	},
	chproto.ErrDecimalOverflow: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeDecimalOverflow, "decimal overflow: %s", ex.Message).
			WithSuggestions("cast the Decimal values to Float64, or to a wider Decimal such as Decimal128, before the arithmetic")
	},
	chproto.ErrNoCommonType: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeNoCommonType, "values have no common type: %s", ex.Message).
			WithSuggestions("cast the values to one type, for example with toInt64 or toFloat64, so that the branches of if or multiIf, the elements of an array, or the columns of a UNION share it; count() returns UInt64, which has no common type with Int64")
	},
	chproto.ErrNotAnAggregate: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeNotAnAggregate, "column is neither in GROUP BY nor inside an aggregate function: %s", ex.Message).
			WithSuggestions("add the column to GROUP BY, or wrap it in an aggregate function such as any()")
	},
	chproto.ErrIllegalAggregation: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeIllegalAggregation, "aggregate function in a place that does not allow one: %s", ex.Message).
			WithSuggestions("give an aggregate an alias that is not a column name, because ClickHouse reads the alias in WHERE; move a condition on an aggregate from WHERE to HAVING; compute a nested aggregate in a subquery")
	},
	chproto.ErrSizesOfArraysDontMatch: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeIllegalArgument, "arrays of different sizes: %s", ex.Message).
			WithSuggestions("pass arrays of the same length to a function that takes several arrays, such as arrayMap or arrayZip")
	},
	chproto.ErrCannotCompileRegexp: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeInvalidRegexp, "regular expression does not compile: %s", ex.Message).
			WithSuggestions("write the pattern in RE2 syntax, which has no lookaround or backreferences, and escape a backslash that is meant literally")
	},
	chproto.ErrTooManyRowsOrBytes: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeResultTooLarge, "query result too large: %s", ex.Message).
			WithSuggestions("add a LIMIT, narrow the time range or select fewer columns")
	},
	chproto.ErrTooManyRows: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeReadTooLarge, "query read too much data: %s", ex.Message).
			WithSuggestions("narrow the time range or add filters so the query reads less data")
	},
	chproto.ErrTooManyPartitions: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeReadTooLarge, "query read too much data: %s", ex.Message).
			WithSuggestions("narrow the time range or add filters so the query reads less data")
	},
	chproto.ErrTooManyBytes: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeReadTooLarge, "query read too much data: %s", ex.Message).
			WithSuggestions("narrow the time range or add filters so the query reads less data")
	},
	// A write, or a change to the readonly setting, under a read-only settings profile.
	chproto.ErrReadonly: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeReadonlyMode, "query not allowed in read-only mode: %s", ex.Message).
			WithSuggestions("run only SELECT queries and remove readonly from the SETTINGS clause")
	},
	// A query on a table outside the grants of the ClickHouse user it runs as.
	chproto.ErrAccessDenied: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapForbiddenf(cause, ErrCodeAccessDenied, "query not allowed: %s", ex.Message).
			WithSuggestions("query only the telemetry tables")
	},
	chproto.ErrThereIsNoProfile: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapNotFoundf(cause, ErrCodeSettingsProfileNotFound, "settings profile not found: %s", ex.Message)
	},
	// A SETTINGS clause went past a constraint of the query's settings profile.
	chproto.ErrSettingConstraintViolation: func(cause error, ex *clickhouse.Exception) error {
		return errors.WrapInvalidInputf(cause, ErrCodeSettingNotAllowed, "setting not allowed: %s", ex.Message).
			WithSuggestions("remove the setting from the SETTINGS clause of the query")
	},
}

type provider struct {
	settings       factory.ScopedProviderSettings
	clickHouseConn clickhouse.Conn
	user           string
	users          map[string]*provider
	cluster        string
	hooks          []telemetrystore.TelemetryStoreHook
}

func NewFactory(hookFactories ...factory.ProviderFactory[telemetrystore.TelemetryStoreHook, telemetrystore.Config]) factory.ProviderFactory[telemetrystore.TelemetryStore, telemetrystore.Config] {
	return factory.NewProviderFactory(factory.MustNewName("clickhouse"), func(ctx context.Context, providerSettings factory.ProviderSettings, config telemetrystore.Config) (telemetrystore.TelemetryStore, error) {
		return New(ctx, providerSettings, config, hookFactories...)
	})
}

func New(ctx context.Context, providerSettings factory.ProviderSettings, config telemetrystore.Config, hookFactories ...factory.ProviderFactory[telemetrystore.TelemetryStoreHook, telemetrystore.Config]) (telemetrystore.TelemetryStore, error) {
	settings := factory.NewScopedProviderSettings(providerSettings, "github.com/SigNoz/signoz/pkg/telemetrystore/clickhousetelemetrystore")

	chConn, err := open(config.Clickhouse.DSN, "", config.Connection)
	if err != nil {
		return nil, err
	}

	userConns := make(map[string]clickhouse.Conn, len(config.Clickhouse.Users))
	for _, user := range config.Clickhouse.Users {
		userConns[user], err = open(config.Clickhouse.DSN, user, config.Connection)
		if err != nil {
			return nil, err
		}
	}

	hooks := make([]telemetrystore.TelemetryStoreHook, len(hookFactories))
	for i, hookFactory := range hookFactories {
		hook, err := hookFactory.New(ctx, providerSettings, config)
		if err != nil {
			return nil, err
		}
		hooks[i] = hook
	}

	metrics, err := newMetrics(settings.Meter())
	if err != nil {
		return nil, err
	}

	_, err = settings.Meter().RegisterCallback(func(_ context.Context, observer metric.Observer) error {
		stats := chConn.Stats()
		observer.ObserveInt64(metrics.open, int64(stats.Open))
		observer.ObserveInt64(metrics.idle, int64(stats.Idle))
		observer.ObserveInt64(metrics.maxOpen, int64(stats.MaxOpenConns))
		observer.ObserveInt64(metrics.maxIdle, int64(stats.MaxIdleConns))
		return nil
	}, metrics.open, metrics.idle, metrics.maxOpen, metrics.maxIdle)
	if err != nil {
		return nil, err
	}

	p := &provider{
		settings:       settings,
		clickHouseConn: chConn,
		cluster:        config.Clickhouse.Cluster,
		hooks:          hooks,
	}

	withUsers(p, userConns)

	return p, nil
}

// open connects with the DSN, as user instead of the DSN's username when user is set.
func open(dsn string, user string, connection telemetrystore.ConnectionConfig) (clickhouse.Conn, error) {
	options, err := clickhouse.ParseDSN(dsn)
	if err != nil {
		return nil, err
	}
	if user != "" {
		options.Auth.Username = user
	}
	options.MaxIdleConns = connection.MaxIdleConns
	options.MaxOpenConns = connection.MaxOpenConns
	options.DialTimeout = connection.DialTimeout
	// Read JSON columns natively: the driver mis-decodes JSON(max_dynamic_paths=0) columns without
	// the flattened serialization, and reading them as a string collapses a key stored at both a
	// scalar and an object path.
	options.Settings["output_format_native_use_flattened_dynamic_and_json_serialization"] = 1

	return clickhouse.Open(options)
}

// withUsers gives main a store per user that runs its queries over the user's pool.
func withUsers(main *provider, conns map[string]clickhouse.Conn) {
	main.users = make(map[string]*provider, len(conns))
	for user, conn := range conns {
		main.users[user] = &provider{
			settings:       main.settings,
			clickHouseConn: conn,
			user:           user,
			cluster:        main.cluster,
			hooks:          main.hooks,
		}
	}
}

func (provider *provider) WithUser(user string) telemetrystore.TelemetryStore {
	if store, ok := provider.users[user]; ok {
		return store
	}
	return provider
}

func (provider *provider) ClickhouseDB() clickhouse.Conn {
	return provider
}

func (provider *provider) Estimate(ctx context.Context, stmt string, args ...any) ([]telemetrystoretypes.EstimateEntry, error) {
	return RunExplainEstimate(ctx, provider, stmt, args...)
}

func (provider *provider) Plan(ctx context.Context, stmt string, args ...any) error {
	return RunExplainPlan(ctx, provider, stmt, args...)
}

func (provider *provider) Indexes(ctx context.Context, stmt string, args ...any) (telemetrystoretypes.Granules, bool, error) {
	return RunExplainIndexes(ctx, provider, stmt, args...)
}

func (provider *provider) Cluster() string {
	return provider.cluster
}

// Close closes the user pools with the main one. A user store leaves its pool to the main store.
func (provider *provider) Close() error {
	if provider.user != "" {
		return nil
	}

	errs := make([]error, 0, len(provider.users)+1)
	for _, userStore := range provider.users {
		errs = append(errs, userStore.clickHouseConn.Close())
	}
	errs = append(errs, provider.clickHouseConn.Close())
	return errors.Join(errs...)
}

func (provider *provider) Ping(ctx context.Context) error {
	return provider.clickHouseConn.Ping(ctx)
}

func (provider *provider) Stats() driver.Stats {
	return provider.clickHouseConn.Stats()
}

func (provider *provider) Query(ctx context.Context, query string, args ...interface{}) (driver.Rows, error) {
	event := telemetrystore.NewQueryEvent(query, args)

	ctx = telemetrystore.WrapBeforeQuery(provider.hooks, ctx, event)
	rows, err := provider.clickHouseConn.Query(ctx, query, args...)
	if err != nil {
		event.Err = err
		telemetrystore.WrapAfterQuery(provider.hooks, ctx, event)
		return nil, castError(err)
	}

	return &rowsWithHooks{
		Rows:    telemetrystore.WrapRows(rows),
		ctx:     ctx,
		event:   event,
		onClose: func() { telemetrystore.WrapAfterQuery(provider.hooks, ctx, event) },
	}, nil
}

func (provider *provider) QueryRow(ctx context.Context, query string, args ...interface{}) driver.Row {
	event := telemetrystore.NewQueryEvent(query, args)

	ctx = telemetrystore.WrapBeforeQuery(provider.hooks, ctx, event)
	row := provider.clickHouseConn.QueryRow(ctx, query, args...)

	if row == nil {
		telemetrystore.WrapAfterQuery(provider.hooks, ctx, event)
		return nil
	}

	event.Err = row.Err()
	telemetrystore.WrapAfterQuery(provider.hooks, ctx, event)

	return &rowWithCastError{Row: row}
}

func (provider *provider) Select(ctx context.Context, dest interface{}, query string, args ...interface{}) error {
	event := telemetrystore.NewQueryEvent(query, args)

	ctx = telemetrystore.WrapBeforeQuery(provider.hooks, ctx, event)
	err := provider.clickHouseConn.Select(ctx, dest, query, args...)

	event.Err = err
	telemetrystore.WrapAfterQuery(provider.hooks, ctx, event)

	return castError(err)
}

func (provider *provider) Exec(ctx context.Context, query string, args ...interface{}) error {
	event := telemetrystore.NewQueryEvent(query, args)

	ctx = telemetrystore.WrapBeforeQuery(provider.hooks, ctx, event)
	err := provider.clickHouseConn.Exec(ctx, query, args...)

	event.Err = err
	telemetrystore.WrapAfterQuery(provider.hooks, ctx, event)

	return castError(err)
}

func (provider *provider) AsyncInsert(ctx context.Context, query string, wait bool, args ...interface{}) error {
	event := telemetrystore.NewQueryEvent(query, args)

	ctx = telemetrystore.WrapBeforeQuery(provider.hooks, ctx, event)
	err := provider.clickHouseConn.Exec(clickhouse.Context(ctx, clickhouse.WithAsync(wait)), query, args...)

	event.Err = err
	telemetrystore.WrapAfterQuery(provider.hooks, ctx, event)

	return castError(err)
}

func (provider *provider) PrepareBatch(ctx context.Context, query string, opts ...driver.PrepareBatchOption) (driver.Batch, error) {
	event := telemetrystore.NewQueryEvent(query, nil)

	ctx = telemetrystore.WrapBeforeQuery(provider.hooks, ctx, event)
	batch, err := provider.clickHouseConn.PrepareBatch(ctx, query, opts...)

	event.Err = err
	telemetrystore.WrapAfterQuery(provider.hooks, ctx, event)

	if batch == nil {
		return nil, castError(err)
	}
	return &batchWithCastError{Batch: batch}, castError(err)
}

func (provider *provider) ServerVersion() (*driver.ServerVersion, error) {
	return provider.clickHouseConn.ServerVersion()
}

func (provider *provider) Contributors() []string {
	return provider.clickHouseConn.Contributors()
}

func castError(err error) error {
	if err == nil {
		return nil
	}

	if errors.Is(err, context.Canceled) {
		return errors.WrapCanceledf(err, ErrCodeQueryCanceled, "query canceled")
	}
	if errors.Is(err, context.DeadlineExceeded) {
		return errors.WrapTimeoutf(err, ErrCodeQueryTimeout, "query timed out")
	}

	var ex *clickhouse.Exception
	if !errors.As(err, &ex) {
		return err
	}

	if wrap, ok := clickHouseExceptionWrappers[chproto.Error(ex.Code)]; ok {
		return wrap(err, ex)
	}

	return err
}
