package logpipelinetypes

// CollectorProcessor is the config of one signozlogspipeline processor.
type CollectorProcessor struct {
	Name      string           `yaml:"-"`
	Operators []StanzaOperator `yaml:"operators"`
}

// StanzaOperator is one operator as the collector reads it.
type StanzaOperator interface {
	operatorID() string
	setOutput(id string)
}

// StanzaBase holds what every operator has; alone, it is a noop.
type StanzaBase struct {
	Type    string `yaml:"type"`
	ID      string `yaml:"id"`
	Output  string `yaml:"output,omitempty"`
	OnError string `yaml:"on_error,omitempty"`
	If      string `yaml:"if,omitempty"`
}

func (base *StanzaBase) operatorID() string {
	return base.ID
}

func (base *StanzaBase) setOutput(id string) {
	base.Output = id
}

type StanzaRouter struct {
	StanzaBase `yaml:",inline"`
	Routes     []StanzaRoute `yaml:"routes,omitempty"`
	Default    string        `yaml:"default,omitempty"`
}

// StanzaFromTo is a move or a copy operator.
type StanzaFromTo struct {
	StanzaBase `yaml:",inline"`
	From       string `yaml:"from,omitempty"`
	To         string `yaml:"to,omitempty"`
}

type StanzaParseFrom struct {
	ParseFrom string `yaml:"parse_from"`
}

type StanzaRoute struct {
	Output string `yaml:"output"`
	Expr   string `yaml:"expr,omitempty"`
	Filter string `yaml:"filter,omitempty"`
}
