package snipper

import (
	"github.com/SigNoz/signoz/pkg/factory"
)

type Config struct{}

func NewConfigFactory() factory.ConfigFactory {
	return factory.NewConfigFactory(factory.MustNewName("snipper"), newConfig)
}

func (c Config) Validate() error {
	return nil
}

func newConfig() factory.Config {
	return Config{}
}
