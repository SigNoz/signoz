package authclient

import (
	"strings"

	"k8s.io/apimachinery/pkg/util/validation"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory"
)

var ErrCodeAuthClientInvalidConfig = errors.MustNewCode("auth_client_invalid_config")

type Config struct {
	Domain string `mapstructure:"domain"`
}

func NewConfigFactory() factory.ConfigFactory {
	return factory.NewConfigFactory(factory.MustNewName("authclient"), newConfig)
}

func newConfig() factory.Config {
	return &Config{Domain: "signozauthclient.com"}
}

func (config Config) Validate() error {
	if errs := validation.IsDNS1123Subdomain(config.Domain); len(errs) > 0 {
		return errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidConfig, "domain %q is invalid: %s", config.Domain, strings.Join(errs, "; "))
	}

	return nil
}
