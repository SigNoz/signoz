package logstelemetryschema

import (
	"math/big"
	"strings"
	"time"
)

// The tables the template miner exporter writes. A log's pattern is in
// LogPatternMapTableName, keyed by the log's ID.
const (
	LogPatternMapTableName  = "log_pattern_map"
	LogPatternsTableName    = "log_patterns"
	PatternChangesTableName = "pattern_changes"
	PatternBucketSeconds    = 1800
)

const (
	logIDEpochNs      = 1400000000000000000
	logIDTimeBytes    = 8
	logIDPayloadBytes = 12
	logIDLength       = 27
	logIDAlphabet     = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
)

// LogIDBound returns the smallest log ID of time t, or the largest when upper
// is set. Log IDs are KSUIDs whose first bytes hold the nanoseconds since the
// KSUID epoch, so they sort by the time they were made for.
func LogIDBound(t time.Time, upper bool) string {
	raw := make([]byte, logIDTimeBytes+logIDPayloadBytes)
	ns := uint64(max(t.UnixNano()-logIDEpochNs, 0))
	for i := logIDTimeBytes - 1; i >= 0; i-- {
		raw[i] = byte(ns)
		ns >>= 8
	}
	if upper {
		for i := logIDTimeBytes; i < len(raw); i++ {
			raw[i] = 0xff
		}
	}

	n := new(big.Int).SetBytes(raw)
	base := big.NewInt(int64(len(logIDAlphabet)))
	digit := new(big.Int)
	var b strings.Builder
	out := make([]byte, 0, logIDLength)
	for n.Sign() > 0 {
		n.DivMod(n, base, digit)
		out = append(out, logIDAlphabet[digit.Int64()])
	}
	for len(out) < logIDLength {
		out = append(out, '0')
	}
	for i := len(out) - 1; i >= 0; i-- {
		b.WriteByte(out[i])
	}
	return b.String()
}
