package egress

import (
	"context"
	"net"
	"net/http"
	"net/netip"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/errors"
)

func TestConfigValidate(t *testing.T) {
	testCases := []struct {
		name        string
		config      Config
		expectedErr bool
	}{
		{
			name:        "DefaultConfig_Valid",
			config:      NewDefaultConfig(),
			expectedErr: false,
		},
		{
			name: "AllowListFormats_Valid",
			config: Config{
				DenyList: []string{"10.0.0.0/8", "bad.example."},
				AllowList: []string{
					"10.1.2.3",
					"192.168.10.0/24",
					"::1",
					"::ffff:10.4.5.6",
					"fd12:3456::/32",
					"jira.corp.internal",
				},
			},
			expectedErr: false,
		},
		{
			name: "DenyList_InvalidCIDR_Rejected",
			config: Config{
				DenyList: []string{"10.0.0.0/33"},
			},
			expectedErr: true,
		},
		{
			name: "AllowList_WildcardHost_Rejected",
			config: Config{
				AllowList: []string{"*.corp.local"},
			},
			expectedErr: true,
		},
		{
			name: "AllowList_EmbeddedWhitespace_Rejected",
			config: Config{
				AllowList: []string{"a.local b.local"},
			},
			expectedErr: true,
		},
		{
			name: "DenyList_IPv4MappedCIDR_Rejected",
			config: Config{
				DenyList: []string{"::ffff:10.0.0.0/104"},
			},
			expectedErr: true,
		},
		{
			name: "DenyList_OutOfRangeIPv4_Rejected",
			config: Config{
				DenyList: []string{"10.0.0.256"},
			},
			expectedErr: true,
		},
		{
			name: "DenyList_LeadingZeroIPv4_Rejected",
			config: Config{
				DenyList: []string{"010.0.0.1"},
			},
			expectedErr: true,
		},
		{
			name: "DenyList_BackslashCIDR_Rejected",
			config: Config{
				DenyList: []string{`10.0.0.0\8`},
			},
			expectedErr: true,
		},
		{
			name: "DenyList_SpaceSeparatedCIDRs_Rejected",
			config: Config{
				DenyList: []string{"10.0.0.0/8 127.0.0.0/8"},
			},
			expectedErr: true,
		},
		{
			name: "DenyList_EmptyHostLabel_Rejected",
			config: Config{
				DenyList: []string{"a..b"},
			},
			expectedErr: true,
		},
		{
			name: "AllowList_HostWithPort_Rejected",
			config: Config{
				AllowList: []string{"hooks.internal:8443"},
			},
			expectedErr: true,
		},
		{
			name: "AllowList_IPWithPort_Rejected",
			config: Config{
				AllowList: []string{"10.1.2.3:9000"},
			},
			expectedErr: true,
		},
		{
			name: "AllowList_URL_Rejected",
			config: Config{
				AllowList: []string{"https://relay.example.local/alert"},
			},
			expectedErr: true,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := testCase.config.Validate()
			if testCase.expectedErr {
				require.Error(t, err)
				assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
				return
			}
			assert.NoError(t, err)
		})
	}
}

func TestGuardDialContext_DefaultDenyList(t *testing.T) {
	testCases := []struct {
		name     string
		target   string
		resolved []string
	}{
		{name: "IPv4Loopback_Denied", target: "127.0.0.1:8080"},
		{name: "IPv4LoopbackAlt_Denied", target: "127.0.1.1:80"},
		{name: "IPv6Loopback_Denied", target: "[::1]:8080"},
		{name: "IPv4Unspecified_Denied", target: "0.0.0.0:80"},
		{name: "IPv6Unspecified_Denied", target: "[::]:80"},
		{name: "RFC1918ClassA_Denied", target: "10.0.0.5:8123"},
		{name: "RFC1918ClassB_Denied", target: "172.16.4.2:9000"},
		{name: "RFC1918ClassC_Denied", target: "192.168.1.10:443"},
		{name: "CloudIMDSIPv4_Denied", target: "169.254.169.254:80"},
		{name: "CloudECSMetadata_Denied", target: "169.254.170.2:80"},
		{name: "AlibabaMetadata_Denied", target: "100.100.100.200:80"},
		{name: "CloudIMDSIPv6_Denied", target: "[fd00:ec2::254]:80"},
		{name: "IPv6LinkLocal_Denied", target: "[fe80::1]:80"},
		{name: "IPv6ULA_Denied", target: "[fc00::1]:80"},
		{name: "CGNAT_Denied", target: "100.64.0.1:80"},
		{name: "IPv4MappedLoopback_Denied", target: "[::ffff:127.0.0.1]:80"},
		{name: "IPv4MappedMetadata_Denied", target: "[::ffff:169.254.169.254]:80"},
		{name: "IPv4MappedRFC1918_Denied", target: "[::ffff:10.1.2.3]:80"},
		{name: "NAT64Metadata_Denied", target: "[64:ff9b::169.254.169.254]:80"},
		{name: "SixToFourLoopback_Denied", target: "[2002:7f00:0001::1]:80"},
		{
			name:     "HostnameResolvingToPrivate_Denied",
			target:   "clickhouse.internal:8123",
			resolved: []string{"10.42.0.9"},
		},
		{
			name:     "HostnameDualHomedWithLoopback_Denied",
			target:   "rebind.example.com:80",
			resolved: []string{"93.184.216.34", "127.0.0.1"},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			guard, err := New(NewDefaultConfig())
			require.NoError(t, err)

			if len(testCase.resolved) > 0 {
				addrs := make([]netip.Addr, 0, len(testCase.resolved))
				for _, raw := range testCase.resolved {
					addrs = append(addrs, netip.MustParseAddr(raw))
				}
				guard.lookupIP = func(context.Context, string) ([]netip.Addr, error) {
					return addrs, nil
				}
			}

			conn, err := guard.DialContext(context.Background(), "tcp", testCase.target)
			require.Error(t, err)
			assert.Nil(t, conn)
			assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
			assert.Contains(t, err.Error(), "denied by egress policy")
		})
	}
}

func TestGuardDialContext_AllowList(t *testing.T) {
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	require.NoError(t, err)
	defer func() { _ = listener.Close() }()

	go func() {
		for {
			conn, acceptErr := listener.Accept()
			if acceptErr != nil {
				return
			}
			_ = conn.Close()
		}
	}()

	_, port, err := net.SplitHostPort(listener.Addr().String())
	require.NoError(t, err)

	testCases := []struct {
		name            string
		config          Config
		target          string
		resolved        []string
		expectedAllowed bool
	}{
		{
			name: "AllowListExactIP_PermitsLoopback",
			config: Config{
				DenyList:  NewDefaultConfig().DenyList,
				AllowList: []string{"127.0.0.1"},
			},
			target:          listener.Addr().String(),
			expectedAllowed: true,
		},
		{
			name: "AllowListCIDR_PermitsLoopback",
			config: Config{
				DenyList:  NewDefaultConfig().DenyList,
				AllowList: []string{"127.0.0.0/24"},
			},
			target:          listener.Addr().String(),
			expectedAllowed: true,
		},
		{
			name: "AllowListHost_PermitsResolvedLoopback",
			config: Config{
				DenyList:  NewDefaultConfig().DenyList,
				AllowList: []string{"internal-hook.corp"},
			},
			target:          net.JoinHostPort("internal-hook.corp", port),
			resolved:        []string{"127.0.0.1"},
			expectedAllowed: true,
		},
		{
			name: "DenyListCustomHost_BlockedEvenWhenPublic",
			config: Config{
				DenyList: []string{"blocked.example.org"},
			},
			target:          "blocked.example.org:443",
			resolved:        []string{"93.184.216.34"},
			expectedAllowed: false,
		},
		{
			name: "EmptyDenyList_PermitsLoopback",
			config: Config{
				DenyList: []string{},
			},
			target:          listener.Addr().String(),
			expectedAllowed: true,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			guard, err := New(testCase.config)
			require.NoError(t, err)

			if len(testCase.resolved) > 0 {
				addrs := make([]netip.Addr, 0, len(testCase.resolved))
				for _, raw := range testCase.resolved {
					addrs = append(addrs, netip.MustParseAddr(raw))
				}
				guard.lookupIP = func(context.Context, string) ([]netip.Addr, error) {
					return addrs, nil
				}
			}

			conn, err := guard.DialContext(context.Background(), "tcp", testCase.target)
			if testCase.expectedAllowed {
				require.NoError(t, err)
				require.NotNil(t, conn)
				_ = conn.Close()
				return
			}

			require.Error(t, err)
			assert.Nil(t, conn)
			assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
		})
	}
}

func TestGuardHTTPClient_RedirectToDeniedAddress_Blocked(t *testing.T) {
	redirectServer := &http.Server{
		Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			http.Redirect(w, r, "http://169.254.169.254/latest/meta-data/", http.StatusFound)
		}),
	}
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	require.NoError(t, err)
	go func() { _ = redirectServer.Serve(listener) }()
	defer func() { _ = redirectServer.Close() }()

	cfg := NewDefaultConfig()
	cfg.AllowList = []string{"127.0.0.1"}

	guard, err := New(cfg)
	require.NoError(t, err)

	client := &http.Client{
		Transport: &http.Transport{
			DialContext: guard.DialContext,
		},
	}

	resp, err := client.Get("http://" + listener.Addr().String() + "/start")
	if resp != nil {
		defer func() { _ = resp.Body.Close() }()
	}
	require.Error(t, err)
	assert.Nil(t, resp)
	assert.Contains(t, err.Error(), "denied by egress policy")
}

func TestGuardErrIfInvalid(t *testing.T) {
	testCases := []struct {
		name         string
		config       Config
		rawURL       string
		resolved     []string
		lookupErr    error
		expectedErr  bool
		expectedCode errors.Code
	}{
		{
			name:        "PublicHTTPS_Allowed",
			config:      NewDefaultConfig(),
			rawURL:      "https://hooks.slack.com/services/T000/B000/secret-token",
			resolved:    []string{"54.192.10.20"},
			expectedErr: false,
		},
		{
			name:        "TemplatedPathPublicHost_Allowed",
			config:      NewDefaultConfig(),
			rawURL:      "https://hooks.example.com/{{ .CommonLabels.env }}/notify",
			resolved:    []string{"93.184.216.34"},
			expectedErr: false,
		},
		{
			name:         "UnsupportedSchemeFile_Rejected",
			config:       NewDefaultConfig(),
			rawURL:       "file:///etc/passwd",
			expectedErr:  true,
			expectedCode: ErrCodeInvalid,
		},
		{
			name:         "UnsupportedSchemeGopher_Rejected",
			config:       NewDefaultConfig(),
			rawURL:       "gopher://example.com:70/1",
			expectedErr:  true,
			expectedCode: ErrCodeInvalid,
		},
		{
			name:         "MissingHost_Rejected",
			config:       NewDefaultConfig(),
			rawURL:       "https:///path-only",
			expectedErr:  true,
			expectedCode: ErrCodeInvalid,
		},
		{
			name:         "LoopbackLiteral_Denied",
			config:       NewDefaultConfig(),
			rawURL:       "http://127.0.0.1:8123/?query=SELECT+1",
			expectedErr:  true,
			expectedCode: ErrCodeDenied,
		},
		{
			name:         "CloudMetadataLiteral_Denied",
			config:       NewDefaultConfig(),
			rawURL:       "http://169.254.169.254/latest/meta-data/",
			expectedErr:  true,
			expectedCode: ErrCodeDenied,
		},
		{
			name:         "HostnameResolvingToPrivate_Denied",
			config:       NewDefaultConfig(),
			rawURL:       "http://clickhouse.internal:8123/secret-path",
			resolved:     []string{"10.0.0.42"},
			expectedErr:  true,
			expectedCode: ErrCodeDenied,
		},
		{
			name: "AllowListHost_PermitsPrivate",
			config: Config{
				DenyList:  NewDefaultConfig().DenyList,
				AllowList: []string{"jira.corp.local"},
			},
			rawURL:      "https://jira.corp.local/rest/api/3/issue",
			resolved:    []string{"10.20.30.40"},
			expectedErr: false,
		},
		{
			name:         "DNSLookupFailure_RejectedAsInvalidInput",
			config:       NewDefaultConfig(),
			rawURL:       "https://nonexistent.invalid/hook",
			lookupErr:    &net.DNSError{Err: "no such host", Name: "nonexistent.invalid"},
			expectedErr:  true,
			expectedCode: ErrCodeInvalid,
		},
		{
			name:        "EmptyDenyList_AllowsLoopbackHTTP",
			config:      Config{DenyList: []string{}},
			rawURL:      "http://127.0.0.1:8080/webhook",
			expectedErr: false,
		},
		{
			name:         "EmptyDenyList_StillRejectsUnsupportedScheme",
			config:       Config{DenyList: []string{}},
			rawURL:       "ftp://example.com/hook",
			expectedErr:  true,
			expectedCode: ErrCodeInvalid,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			guard, err := New(testCase.config)
			require.NoError(t, err)

			if testCase.lookupErr != nil || len(testCase.resolved) > 0 {
				addrs := make([]netip.Addr, 0, len(testCase.resolved))
				for _, raw := range testCase.resolved {
					addrs = append(addrs, netip.MustParseAddr(raw))
				}
				guard.lookupIP = func(context.Context, string) ([]netip.Addr, error) {
					if testCase.lookupErr != nil {
						return nil, testCase.lookupErr
					}
					return addrs, nil
				}
			}

			err = guard.ErrIfInvalid(context.Background(), testCase.rawURL)
			if !testCase.expectedErr {
				assert.NoError(t, err)
				return
			}

			require.Error(t, err)
			assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
			assert.True(t, errors.Asc(err, testCase.expectedCode))
			assert.NotContains(t, err.Error(), "secret-path")
		})
	}
}
