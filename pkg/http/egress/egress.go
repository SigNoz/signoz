package egress

import (
	"context"
	"net"
	"net/netip"
	"net/url"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
)

var (
	ErrCodeInvalid = errors.MustNewCode("egress_invalid")
	ErrCodeDenied  = errors.MustNewCode("egress_denied")
)

type Guard struct {
	deny     targetList
	allow    targetList
	dialer   *net.Dialer
	lookupIP func(ctx context.Context, host string) ([]netip.Addr, error)
}

func New(cfg Config) (*Guard, error) {
	deny, err := newTargetList("deny_list", cfg.DenyList)
	if err != nil {
		return nil, err
	}

	allow, err := newTargetList("allow_list", cfg.AllowList)
	if err != nil {
		return nil, err
	}

	return &Guard{
		deny:  deny,
		allow: allow,
		dialer: &net.Dialer{
			Timeout:   30 * time.Second,
			KeepAlive: 30 * time.Second,
		},
		lookupIP: func(ctx context.Context, host string) ([]netip.Addr, error) {
			return net.DefaultResolver.LookupNetIP(ctx, "ip", host)
		},
	}, nil
}

// ErrIfInvalid parses rawURL, enforces http/https, and validates the host and
// its resolved IPs against the egress policy.
func (guard *Guard) ErrIfInvalid(ctx context.Context, rawURL string) error {
	parsed, err := url.Parse(rawURL)
	if err != nil {
		return errors.WrapInvalidInputf(err, ErrCodeInvalid, "invalid target URL")
	}

	if parsed.Scheme != "http" && parsed.Scheme != "https" {
		return errors.NewInvalidInputf(ErrCodeInvalid, "unsupported URL scheme %q: only http and https are allowed", parsed.Scheme)
	}

	host := parsed.Hostname()
	if host == "" {
		return errors.NewInvalidInputf(ErrCodeInvalid, "target URL must have a valid host")
	}

	if guard.deny.isEmpty() {
		return nil
	}

	if _, err := guard.validateHost(ctx, host); err != nil {
		if errors.Ast(err, errors.TypeInvalidInput) {
			return err
		}
		return errors.WrapInvalidInputf(err, ErrCodeInvalid, "failed to resolve target %q", host)
	}

	return nil
}

// DialContext resolves host once, validates every returned IP against the egress
// policy, and dials the validated IP directly so a second DNS answer cannot rebind.
func (guard *Guard) DialContext(ctx context.Context, network string, address string) (net.Conn, error) {
	if guard.deny.isEmpty() {
		return guard.dialer.DialContext(ctx, network, address)
	}

	host, port, err := net.SplitHostPort(address)
	if err != nil {
		return nil, errors.WrapInvalidInputf(err, ErrCodeInvalid, "invalid target address %q", address)
	}

	addrs, err := guard.validateHost(ctx, host)
	if err != nil {
		return nil, err
	}

	var lastErr error
	for _, addr := range addrs {
		conn, dialErr := guard.dialer.DialContext(ctx, network, net.JoinHostPort(addr.String(), port))
		if dialErr == nil {
			return conn, nil
		}
		lastErr = dialErr
	}

	return nil, lastErr
}

func (guard *Guard) validateHost(ctx context.Context, host string) ([]netip.Addr, error) {
	normalizedHost := normalizeHost(host)
	if normalizedHost == "" {
		return nil, errors.NewInvalidInputf(ErrCodeInvalid, "empty target host")
	}

	hostAllowed := guard.allow.matchesHost(normalizedHost)
	if !hostAllowed && guard.deny.matchesHost(normalizedHost) {
		return nil, errors.NewInvalidInputf(ErrCodeDenied, "target %q is denied by egress policy", host)
	}

	addrs, err := guard.resolveAddrs(ctx, normalizedHost)
	if err != nil {
		return nil, err
	}

	for _, addr := range addrs {
		if !guard.isAddrAllowed(addr, hostAllowed) {
			return nil, errors.NewInvalidInputf(ErrCodeDenied, "target %q is denied by egress policy", host)
		}
	}

	return addrs, nil
}

func (guard *Guard) resolveAddrs(ctx context.Context, normalizedHost string) ([]netip.Addr, error) {
	if literal, err := netip.ParseAddr(normalizedHost); err == nil {
		return []netip.Addr{literal}, nil
	}

	addrs, err := guard.lookupIP(ctx, normalizedHost)
	if err != nil {
		return nil, err
	}
	if len(addrs) == 0 {
		return nil, errors.NewInvalidInputf(ErrCodeInvalid, "no addresses found for target %q", normalizedHost)
	}

	return addrs, nil
}

func (guard *Guard) isAddrAllowed(rawAddr netip.Addr, hostAllowed bool) bool {
	addr := canonicalAddr(rawAddr)
	return hostAllowed || guard.allow.matchesAddr(addr) || !guard.deny.matchesAddr(addr)
}
