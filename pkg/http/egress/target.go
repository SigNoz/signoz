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
			list.prefixes = append(list.prefixes, prefix.Masked())
			continue
		}

		if addr, err := netip.ParseAddr(entry); err == nil {
			addr = addr.Unmap().WithZone("")
			list.prefixes = append(list.prefixes, netip.PrefixFrom(addr, addr.BitLen()))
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
			addr = addr.Unmap().WithZone("")
			list.prefixes = append(list.prefixes, netip.PrefixFrom(addr, addr.BitLen()))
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
	addr = addr.Unmap().WithZone("")
	return slices.ContainsFunc(list.prefixes, func(prefix netip.Prefix) bool {
		return prefix.Contains(addr)
	})
}

func normalizeHost(host string) string {
	return strings.ToLower(strings.TrimSuffix(strings.TrimSpace(host), "."))
}
