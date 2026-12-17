package egress

import "slices"

var defaultDenyList = []string{
	"0.0.0.0/8",       // this network, RFC 791; 0.0.0.0 can reach the local host
	"127.0.0.0/8",     // loopback, RFC 1122
	"10.0.0.0/8",      // private, RFC 1918
	"172.16.0.0/12",   // private, RFC 1918
	"192.168.0.0/16",  // private, RFC 1918
	"169.254.0.0/16",  // link-local, RFC 3927; AWS, GCP, Azure and OCI metadata, ECS task credentials
	"100.64.0.0/10",   // carrier-grade NAT, RFC 6598; Alibaba Cloud metadata
	"192.0.0.0/24",    // IETF protocol assignments, RFC 6890
	"192.0.2.0/24",    // documentation, RFC 5737
	"198.18.0.0/15",   // benchmarking, RFC 2544; routable inside private networks
	"198.51.100.0/24", // documentation, RFC 5737
	"203.0.113.0/24",  // documentation, RFC 5737
	"224.0.0.0/4",     // multicast, RFC 5771
	"240.0.0.0/4",     // reserved, RFC 1112; includes limited broadcast
	"::/128",          // unspecified, RFC 4291; can reach the local host
	"::1/128",         // loopback, RFC 4291
	"fc00::/7",        // unique local, RFC 4193; AWS, GCP and OCI IPv6 metadata
	"fe80::/10",       // link-local, RFC 4291
	"ff00::/8",        // multicast, RFC 4291
	"2001:db8::/32",   // documentation, RFC 3849
	"2002::/16",       // 6to4, RFC 3056; embeds an IPv4 address
	"64:ff9b::/96",    // NAT64, RFC 6052; embeds an IPv4 address
}

type Config struct {
	DenyList  []string `mapstructure:"deny_list" yaml:"deny_list"`
	AllowList []string `mapstructure:"allow_list" yaml:"allow_list"`
}

func NewDefaultConfig() Config {
	return Config{
		DenyList:  slices.Clone(defaultDenyList),
		AllowList: []string{},
	}
}

func (cfg Config) Validate() error {
	_, err := New(cfg)
	return err
}
