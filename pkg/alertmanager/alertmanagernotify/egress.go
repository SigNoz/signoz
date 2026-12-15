package alertmanagernotify

import (
	"context"
	"net"
	"net/netip"
	"net/url"
	"slices"
	"strings"
	"time"

	commoncfg "github.com/prometheus/common/config"

	"github.com/SigNoz/signoz/pkg/errors"
)

var (
	ErrCodeAlertmanagerEgressInvalid = errors.MustNewCode("alertmanager_egress_invalid")
	ErrCodeAlertmanagerEgressDenied  = errors.MustNewCode("alertmanager_egress_denied")

	defaultEgressDenyList = []string{
		"0.0.0.0/8",
		"127.0.0.0/8",
		"10.0.0.0/8",
		"172.16.0.0/12",
		"192.168.0.0/16",
		"169.254.0.0/16",
		"100.64.0.0/10",
		"100.100.100.200/32",
		"192.0.0.0/24",
		"192.0.2.0/24",
		"198.18.0.0/15",
		"198.51.100.0/24",
		"203.0.113.0/24",
		"224.0.0.0/4",
		"240.0.0.0/4",
		"::/128",
		"::1/128",
		"fc00::/7",
		"fe80::/10",
		"ff00::/8",
		"2001:db8::/32",
		"fd00:ec2::254/128",
		"fd00:ec2::23/128",
	}

	// Cloud metadata endpoints (IMDS, ECS task role, EKS Pod Identity, Alibaba).
	// Never bypassed by a hostname allowlist entry or a broad CIDR; only an
	// exact /32 or /128 entry in AllowList (or removal from DenyList) admits them.
	cloudMetadataAddrs = []netip.Addr{
		netip.MustParseAddr("169.254.169.254"),
		netip.MustParseAddr("169.254.170.2"),
		netip.MustParseAddr("169.254.170.23"),
		netip.MustParseAddr("100.100.100.200"),
		netip.MustParseAddr("fd00:ec2::254"),
		netip.MustParseAddr("fd00:ec2::23"),
	}
)

type EgressConfig struct {
	DenyList  []string `mapstructure:"deny_list" yaml:"deny_list"`
	AllowList []string `mapstructure:"allow_list" yaml:"allow_list"`
}

func NewDefaultEgressConfig() EgressConfig {
	return EgressConfig{
		DenyList:  slices.Clone(defaultEgressDenyList),
		AllowList: []string{},
	}
}

func (cfg EgressConfig) Validate() error {
	_, err := NewEgressGuard(cfg)
	return err
}

type EgressGuard struct {
	deny     egressList
	allow    egressList
	dialer   *net.Dialer
	lookupIP func(ctx context.Context, host string) ([]netip.Addr, error)
}

func NewEgressGuard(cfg EgressConfig) (*EgressGuard, error) {
	deny, err := parseEgressList("deny_list", cfg.DenyList)
	if err != nil {
		return nil, err
	}

	allow, err := parseEgressList("allow_list", cfg.AllowList)
	if err != nil {
		return nil, err
	}

	return &EgressGuard{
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

func (guard *EgressGuard) HTTPClientOption() commoncfg.HTTPClientOption {
	return commoncfg.WithDialContextFunc(guard.DialContext)
}

// DialContext resolves host once, validates every returned IP against the egress
// policy, and dials the validated IP directly so a second DNS answer cannot rebind.
func (guard *EgressGuard) DialContext(ctx context.Context, network string, address string) (net.Conn, error) {
	if guard.deny.isEmpty() {
		return guard.dialer.DialContext(ctx, network, address)
	}

	host, port, err := net.SplitHostPort(address)
	if err != nil {
		return nil, errors.WrapInvalidInputf(err, ErrCodeAlertmanagerEgressInvalid, "invalid target address %q", address)
	}

	normalizedHost := normalizeHost(host)
	if normalizedHost == "" {
		return nil, errors.NewInvalidInputf(ErrCodeAlertmanagerEgressInvalid, "empty target host in %q", address)
	}

	hostAllowed := guard.allow.matchesHost(normalizedHost)
	if !hostAllowed && guard.deny.matchesHost(normalizedHost) {
		return nil, errors.NewInvalidInputf(ErrCodeAlertmanagerEgressDenied, "notification target %q is denied by egress policy", host)
	}

	addrs, err := guard.resolveAddrs(ctx, normalizedHost)
	if err != nil {
		return nil, err
	}

	for _, addr := range addrs {
		if !guard.isAddrAllowed(addr, hostAllowed) {
			return nil, errors.NewInvalidInputf(ErrCodeAlertmanagerEgressDenied, "notification target %q is denied by egress policy", host)
		}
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

func (guard *EgressGuard) resolveAddrs(ctx context.Context, normalizedHost string) ([]netip.Addr, error) {
	if literal, err := netip.ParseAddr(normalizedHost); err == nil {
		return []netip.Addr{literal}, nil
	}

	addrs, err := guard.lookupIP(ctx, normalizedHost)
	if err != nil {
		return nil, err
	}
	if len(addrs) == 0 {
		return nil, errors.NewInvalidInputf(ErrCodeAlertmanagerEgressInvalid, "no addresses found for notification target %q", normalizedHost)
	}

	return addrs, nil
}

func (guard *EgressGuard) isAddrAllowed(rawAddr netip.Addr, hostAllowed bool) bool {
	addr := canonicalAddr(rawAddr)
	if !guard.deny.matchesAddr(addr) {
		return true
	}
	if isCloudMetadataAddr(addr) {
		return guard.allow.matchesExactAddr(addr)
	}
	return hostAllowed || guard.allow.matchesAddr(addr)
}

type egressList struct {
	hosts    []string
	prefixes []netip.Prefix
}

func parseEgressList(listName string, entries []string) (egressList, error) {
	var list egressList
	for _, raw := range entries {
		entry := strings.TrimSpace(raw)
		if entry == "" {
			continue
		}

		if strings.ContainsAny(entry, "* \t\r\n") {
			return egressList{}, errors.NewInvalidInputf(ErrCodeAlertmanagerEgressInvalid, "%s entry %q contains unsupported characters", listName, raw)
		}

		if prefix, ok, err := parsePrefixOrIP(entry); err != nil {
			return egressList{}, errors.WrapInvalidInputf(err, ErrCodeAlertmanagerEgressInvalid, "invalid %s entry %q", listName, raw)
		} else if ok {
			list.prefixes = append(list.prefixes, prefix)
			continue
		}

		host, err := parseHostEntry(entry)
		if err != nil {
			return egressList{}, errors.WrapInvalidInputf(err, ErrCodeAlertmanagerEgressInvalid, "invalid %s entry %q", listName, raw)
		}

		if prefix, ok, err := parsePrefixOrIP(host); err != nil {
			return egressList{}, errors.WrapInvalidInputf(err, ErrCodeAlertmanagerEgressInvalid, "invalid %s entry %q", listName, raw)
		} else if ok {
			list.prefixes = append(list.prefixes, prefix)
			continue
		}

		list.hosts = append(list.hosts, host)
	}

	return list, nil
}

func (list egressList) isEmpty() bool {
	return len(list.hosts) == 0 && len(list.prefixes) == 0
}

func (list egressList) matchesHost(normalizedHost string) bool {
	return slices.Contains(list.hosts, normalizedHost)
}

func (list egressList) matchesAddr(addr netip.Addr) bool {
	for _, prefix := range list.prefixes {
		if prefix.Contains(addr) {
			return true
		}
	}
	return false
}

func (list egressList) matchesExactAddr(addr netip.Addr) bool {
	for _, prefix := range list.prefixes {
		if prefix.IsSingleIP() && prefix.Addr() == addr {
			return true
		}
	}
	return false
}

func parsePrefixOrIP(entry string) (netip.Prefix, bool, error) {
	if strings.Contains(entry, "/") && !strings.Contains(entry, "://") {
		prefix, err := netip.ParsePrefix(entry)
		if err != nil {
			return netip.Prefix{}, false, err
		}
		return canonicalPrefix(prefix), true, nil
	}

	trimmed := strings.TrimPrefix(strings.TrimSuffix(entry, "]"), "[")
	if addr, err := netip.ParseAddr(trimmed); err == nil {
		canonical := canonicalAddr(addr)
		return netip.PrefixFrom(canonical, canonical.BitLen()), true, nil
	}

	return netip.Prefix{}, false, nil
}

func parseHostEntry(entry string) (string, error) {
	candidate := entry
	if strings.Contains(candidate, "://") {
		parsed, err := url.Parse(candidate)
		if err != nil || parsed.Hostname() == "" {
			return "", errors.NewInvalidInputf(ErrCodeAlertmanagerEgressInvalid, "malformed URL %q", entry)
		}
		candidate = parsed.Hostname()
	} else if host, _, err := net.SplitHostPort(candidate); err == nil {
		candidate = host
	}

	normalized := normalizeHost(candidate)
	if normalized == "" || strings.ContainsAny(normalized, "/:") {
		return "", errors.NewInvalidInputf(ErrCodeAlertmanagerEgressInvalid, "malformed host %q", entry)
	}

	return normalized, nil
}

func normalizeHost(host string) string {
	trimmed := strings.TrimSpace(host)
	trimmed = strings.TrimPrefix(strings.TrimSuffix(trimmed, "]"), "[")
	trimmed = strings.TrimSuffix(trimmed, ".")
	return strings.ToLower(trimmed)
}

func canonicalPrefix(prefix netip.Prefix) netip.Prefix {
	addr := prefix.Addr()
	if !addr.Is4In6() {
		return prefix.Masked()
	}
	v4Bits := prefix.Bits() - 96
	if v4Bits < 0 {
		v4Bits = 0
	}
	return netip.PrefixFrom(addr.Unmap(), v4Bits).Masked()
}

// canonicalAddr unwraps IPv4-mapped, NAT64, 6to4, and IPv4-compatible IPv6
// addresses back to IPv4 so IPv4 deny/allow rules match them uniformly.
func canonicalAddr(addr netip.Addr) netip.Addr {
	addr = addr.Unmap()
	if !addr.Is6() {
		return addr
	}

	b := addr.As16()
	// NAT64 well-known prefix 64:ff9b::/96.
	if b[0] == 0x00 && b[1] == 0x64 && b[2] == 0xff && b[3] == 0x9b &&
		b[4] == 0 && b[5] == 0 && b[6] == 0 && b[7] == 0 &&
		b[8] == 0 && b[9] == 0 && b[10] == 0 && b[11] == 0 {
		return netip.AddrFrom4([4]byte{b[12], b[13], b[14], b[15]})
	}
	// 6to4 prefix 2002::/16.
	if b[0] == 0x20 && b[1] == 0x02 {
		return netip.AddrFrom4([4]byte{b[2], b[3], b[4], b[5]})
	}
	// Deprecated IPv4-compatible IPv6 ::w.x.y.z (excluding :: and ::1).
	if !addr.IsUnspecified() && !addr.IsLoopback() &&
		b[0] == 0 && b[1] == 0 && b[2] == 0 && b[3] == 0 &&
		b[4] == 0 && b[5] == 0 && b[6] == 0 && b[7] == 0 &&
		b[8] == 0 && b[9] == 0 && b[10] == 0 && b[11] == 0 {
		return netip.AddrFrom4([4]byte{b[12], b[13], b[14], b[15]})
	}

	return addr
}

func isCloudMetadataAddr(addr netip.Addr) bool {
	return slices.Contains(cloudMetadataAddrs, addr)
}
