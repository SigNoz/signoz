package logpipelinetypes

// CollectorProcessor is the config of one signozlogspipeline processor.
type CollectorProcessor struct {
	Name      string           `yaml:"-"`
	Operators []StanzaOperator `yaml:"operators"`
}

// StanzaOperator is one operator as the collector reads it.
type StanzaOperator struct {
	Type    string `yaml:"type"`
	ID      string `yaml:"id"`
	Output  string `yaml:"output,omitempty"`
	OnError string `yaml:"on_error,omitempty"`
	If      string `yaml:"if,omitempty"`

	ParseTo    string           `yaml:"parse_to,omitempty"`
	Pattern    string           `yaml:"pattern,omitempty"`
	Regex      string           `yaml:"regex,omitempty"`
	ParseFrom  string           `yaml:"parse_from,omitempty"`
	TraceID    *StanzaParseFrom `yaml:"trace_id,omitempty"`
	SpanID     *StanzaParseFrom `yaml:"span_id,omitempty"`
	TraceFlags *StanzaParseFrom `yaml:"trace_flags,omitempty"`
	Field      string           `yaml:"field,omitempty"`
	Value      string           `yaml:"value,omitempty"`
	From       string           `yaml:"from,omitempty"`
	To         string           `yaml:"to,omitempty"`
	Routes     []StanzaRoute    `yaml:"routes,omitempty"`
	Default    string           `yaml:"default,omitempty"`

	Layout     string `yaml:"layout,omitempty"`
	LayoutType string `yaml:"layout_type,omitempty"`

	EnableFlattening   bool   `yaml:"enable_flattening,omitempty"`
	MaxFlatteningDepth int    `yaml:"max_flattening_depth,omitempty"`
	EnablePaths        bool   `yaml:"enable_paths,omitempty"`
	PathPrefix         string `yaml:"path_prefix,omitempty"`

	Mapping       map[string][]string `yaml:"mapping,omitempty"`
	OverwriteText bool                `yaml:"overwrite_text,omitempty"`
}

type StanzaParseFrom struct {
	ParseFrom string `yaml:"parse_from"`
}

type StanzaRoute struct {
	Output string `yaml:"output"`
	Expr   string `yaml:"expr,omitempty"`
	Filter string `yaml:"filter,omitempty"`
}
