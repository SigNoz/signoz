package egress

import (
	"net/netip"
	"regexp"
	"slices"
	"strings"

	"github.com/SigNoz/signoz/pkg/errors"
)

// The last label cannot be all digits, so a malformed IPv4 address is not taken for a hostname.
var hostnameRegex = regexp.MustCompile(`^([a-z0-9_-]+\.)*[a-z0-9_-]*[a-z_][a-z0-9_-]*$`)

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

		if addr, err := netip.ParseAddr(entry); err == nil {
			addr = addr.Unmap().WithZone("")
			list.prefixes = append(list.prefixes, netip.PrefixFrom(addr, addr.BitLen()))
			continue
		}

		if prefix, err := netip.ParsePrefix(entry); err == nil && !prefix.Addr().Is4In6() {
			list.prefixes = append(list.prefixes, prefix.Masked())
			continue
		}

		host := normalizeHost(entry)
		if !hostnameRegex.MatchString(host) {
			return targetList{}, errors.NewInvalidInputf(ErrCodeInvalid, "invalid %s entry %q: must be a hostname, IP, or CIDR (IPv4-mapped CIDRs are not supported)", listName, raw)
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
	addr = addr.Unmap().WithZone("")
	return slices.ContainsFunc(list.prefixes, func(prefix netip.Prefix) bool {
		return prefix.Contains(addr)
	})
}

func normalizeHost(host string) string {
	return strings.ToLower(strings.TrimSuffix(strings.TrimSpace(host), "."))
}
