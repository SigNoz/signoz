package egress

import (
	"net"
	"net/netip"
	"net/url"
	"slices"
	"strings"

	"github.com/SigNoz/signoz/pkg/errors"
)

type targetList struct {
	hosts    []string
	prefixes []netip.Prefix
}

func newTargetList(listName string, entries []string) (targetList, error) {
	var list targetList
	for _, raw := range entries {
		entry := strings.TrimSpace(raw)
		if entry == "" {
			continue
		}

		if strings.ContainsAny(entry, "* \t\r\n") {
			return targetList{}, errors.NewInvalidInputf(ErrCodeInvalid, "%s entry %q contains unsupported characters", listName, raw)
		}

		if prefix, ok, err := parsePrefixOrIP(entry); err != nil {
			return targetList{}, errors.WrapInvalidInputf(err, ErrCodeInvalid, "invalid %s entry %q", listName, raw)
		} else if ok {
			list.prefixes = append(list.prefixes, prefix)
			continue
		}

		host, err := parseHostEntry(entry)
		if err != nil {
			return targetList{}, errors.WrapInvalidInputf(err, ErrCodeInvalid, "invalid %s entry %q", listName, raw)
		}

		if prefix, ok, err := parsePrefixOrIP(host); err != nil {
			return targetList{}, errors.WrapInvalidInputf(err, ErrCodeInvalid, "invalid %s entry %q", listName, raw)
		} else if ok {
			list.prefixes = append(list.prefixes, prefix)
			continue
		}

		list.hosts = append(list.hosts, host)
	}

	return list, nil
}

func (list targetList) isEmpty() bool {
	return len(list.hosts) == 0 && len(list.prefixes) == 0
}

func (list targetList) matchesHost(normalizedHost string) bool {
	return slices.Contains(list.hosts, normalizedHost)
}

func (list targetList) matchesAddr(addr netip.Addr) bool {
	for _, prefix := range list.prefixes {
		if prefix.Contains(addr) {
			return true
		}
	}
	return false
}

func (list targetList) matchesExactAddr(addr netip.Addr) bool {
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
			return "", errors.NewInvalidInputf(ErrCodeInvalid, "malformed URL %q", entry)
		}
		candidate = parsed.Hostname()
	} else if host, _, err := net.SplitHostPort(candidate); err == nil {
		candidate = host
	}

	normalized := normalizeHost(candidate)
	if normalized == "" || strings.ContainsAny(normalized, "/:") {
		return "", errors.NewInvalidInputf(ErrCodeInvalid, "malformed host %q", entry)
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
