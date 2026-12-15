package egress

import (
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

		hasScheme := strings.Contains(entry, "://")
		if !hasScheme && strings.Contains(entry, "/") {
			prefix, err := netip.ParsePrefix(entry)
			if err != nil {
				return targetList{}, errors.WrapInvalidInputf(err, ErrCodeInvalid, "invalid %s entry %q", listName, raw)
			}
			list.prefixes = append(list.prefixes, canonicalPrefix(prefix))
			continue
		}

		if addr, err := netip.ParseAddr(entry); err == nil {
			canonical := canonicalAddr(addr)
			list.prefixes = append(list.prefixes, netip.PrefixFrom(canonical, canonical.BitLen()))
			continue
		}

		rawURL := entry
		if !hasScheme {
			rawURL = "http://" + entry
		}
		parsed, err := url.Parse(rawURL)
		if err != nil || parsed.Hostname() == "" {
			return targetList{}, errors.NewInvalidInputf(ErrCodeInvalid, "invalid %s entry %q", listName, raw)
		}

		host := parsed.Hostname()
		if addr, err := netip.ParseAddr(host); err == nil {
			canonical := canonicalAddr(addr)
			list.prefixes = append(list.prefixes, netip.PrefixFrom(canonical, canonical.BitLen()))
			continue
		}

		list.hosts = append(list.hosts, normalizeHost(host))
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

func normalizeHost(host string) string {
	return strings.ToLower(strings.TrimSuffix(strings.TrimSpace(host), "."))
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
