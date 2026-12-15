package egress

import "slices"

var defaultDenyList = []string{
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
	"2002::/16",
	"64:ff9b::/96",
	"fd00:ec2::254/128",
	"fd00:ec2::23/128",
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
