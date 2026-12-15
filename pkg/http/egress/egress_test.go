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
		name    string
		config  Config
		wantErr bool
	}{
		{
			name:    "DefaultConfig_Valid",
			config:  NewDefaultConfig(),
			wantErr: false,
		},
		{
			name: "AllowListFormats_Valid",
			config: Config{
				DenyList: []string{"10.0.0.0/8", "bad.example."},
				AllowList: []string{
					"10.1.2.3",
					"192.168.10.0/24",
					"[::1]",
					"jira.corp.internal",
					"hooks.internal:8443",
					"https://relay.example.local:9000/alert",
				},
			},
			wantErr: false,
		},
		{
			name: "DenyList_InvalidCIDR_Rejected",
			config: Config{
				DenyList: []string{"10.0.0.0/33"},
			},
			wantErr: true,
		},
		{
			name: "AllowList_WildcardHost_Rejected",
			config: Config{
				AllowList: []string{"*.corp.local"},
			},
			wantErr: true,
		},
		{
			name: "AllowList_EmbeddedWhitespace_Rejected",
			config: Config{
				AllowList: []string{"a.local b.local"},
			},
			wantErr: true,
		},
		{
			name: "DenyList_MalformedURL_Rejected",
			config: Config{
				DenyList: []string{"https:///no-host"},
			},
			wantErr: true,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := testCase.config.Validate()
			if testCase.wantErr {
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
		{name: "IPv4CompatiblePrivate_Denied", target: "[::10.0.0.1]:80"},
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

func TestGuardDialContext_AllowListAndMetadataHardening(t *testing.T) {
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
		name        string
		config      Config
		target      string
		resolved    []string
		wantAllowed bool
	}{
		{
			name: "AllowListExactIP_PermitsLoopback",
			config: Config{
				DenyList:  NewDefaultConfig().DenyList,
				AllowList: []string{"127.0.0.1"},
			},
			target:      listener.Addr().String(),
			wantAllowed: true,
		},
		{
			name: "AllowListCIDR_PermitsLoopback",
			config: Config{
				DenyList:  NewDefaultConfig().DenyList,
				AllowList: []string{"127.0.0.0/24"},
			},
			target:      listener.Addr().String(),
			wantAllowed: true,
		},
		{
			name: "AllowListURLHost_PermitsResolvedLoopback",
			config: Config{
				DenyList:  NewDefaultConfig().DenyList,
				AllowList: []string{"https://internal-hook.corp:9443/alerts"},
			},
			target:      net.JoinHostPort("internal-hook.corp", port),
			resolved:    []string{"127.0.0.1"},
			wantAllowed: true,
		},
		{
			name: "AllowListHost_DoesNotBypassCloudMetadata",
			config: Config{
				DenyList:  NewDefaultConfig().DenyList,
				AllowList: []string{"tricky.corp"},
			},
			target:      "tricky.corp:80",
			resolved:    []string{"169.254.169.254"},
			wantAllowed: false,
		},
		{
			name: "AllowListBroadCIDR_DoesNotBypassCloudMetadata",
			config: Config{
				DenyList:  NewDefaultConfig().DenyList,
				AllowList: []string{"169.254.0.0/16"},
			},
			target:      "169.254.169.254:80",
			wantAllowed: false,
		},
		{
			name: "DenyListCustomHost_BlockedEvenWhenPublic",
			config: Config{
				DenyList: []string{"blocked.example.org"},
			},
			target:      "blocked.example.org:443",
			resolved:    []string{"93.184.216.34"},
			wantAllowed: false,
		},
		{
			name: "EmptyDenyList_PermitsLoopback",
			config: Config{
				DenyList: []string{},
			},
			target:      listener.Addr().String(),
			wantAllowed: true,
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
			if testCase.wantAllowed {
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
	require.Error(t, err)
	assert.Nil(t, resp)
	assert.Contains(t, err.Error(), "denied by egress policy")
}

func TestGuardErrIfInvalid(t *testing.T) {
	testCases := []struct {
		name      string
		config    Config
		rawURL    string
		resolved  []string
		lookupErr error
		wantErr   bool
		wantCode  errors.Code
	}{
		{
			name:     "PublicHTTPS_Allowed",
			config:   NewDefaultConfig(),
			rawURL:   "https://hooks.slack.com/services/T000/B000/secret-token",
			resolved: []string{"54.192.10.20"},
			wantErr:  false,
		},
		{
			name:     "TemplatedPathPublicHost_Allowed",
			config:   NewDefaultConfig(),
			rawURL:   "https://hooks.example.com/{{ .CommonLabels.env }}/notify",
			resolved: []string{"93.184.216.34"},
			wantErr:  false,
		},
		{
			name:     "UnsupportedSchemeFile_Rejected",
			config:   NewDefaultConfig(),
			rawURL:   "file:///etc/passwd",
			wantErr:  true,
			wantCode: ErrCodeInvalid,
		},
		{
			name:     "UnsupportedSchemeGopher_Rejected",
			config:   NewDefaultConfig(),
			rawURL:   "gopher://example.com:70/1",
			wantErr:  true,
			wantCode: ErrCodeInvalid,
		},
		{
			name:     "MissingHost_Rejected",
			config:   NewDefaultConfig(),
			rawURL:   "https:///path-only",
			wantErr:  true,
			wantCode: ErrCodeInvalid,
		},
		{
			name:     "LoopbackLiteral_Denied",
			config:   NewDefaultConfig(),
			rawURL:   "http://127.0.0.1:8123/?query=SELECT+1",
			wantErr:  true,
			wantCode: ErrCodeDenied,
		},
		{
			name:     "CloudMetadataLiteral_Denied",
			config:   NewDefaultConfig(),
			rawURL:   "http://169.254.169.254/latest/meta-data/",
			wantErr:  true,
			wantCode: ErrCodeDenied,
		},
		{
			name:     "HostnameResolvingToPrivate_Denied",
			config:   NewDefaultConfig(),
			rawURL:   "http://clickhouse.internal:8123/secret-path",
			resolved: []string{"10.0.0.42"},
			wantErr:  true,
			wantCode: ErrCodeDenied,
		},
		{
			name: "AllowListHost_PermitsPrivate",
			config: Config{
				DenyList:  NewDefaultConfig().DenyList,
				AllowList: []string{"jira.corp.local"},
			},
			rawURL:   "https://jira.corp.local/rest/api/3/issue",
			resolved: []string{"10.20.30.40"},
			wantErr:  false,
		},
		{
			name: "AllowListHost_DoesNotBypassCloudMetadata",
			config: Config{
				DenyList:  NewDefaultConfig().DenyList,
				AllowList: []string{"meta.corp.local"},
			},
			rawURL:   "http://meta.corp.local/latest/meta-data/",
			resolved: []string{"169.254.169.254"},
			wantErr:  true,
			wantCode: ErrCodeDenied,
		},
		{
			name:      "DNSLookupFailure_RejectedAsInvalidInput",
			config:    NewDefaultConfig(),
			rawURL:    "https://nonexistent.invalid/hook",
			lookupErr: &net.DNSError{Err: "no such host", Name: "nonexistent.invalid"},
			wantErr:   true,
			wantCode:  ErrCodeInvalid,
		},
		{
			name:    "EmptyDenyList_AllowsLoopbackHTTP",
			config:  Config{DenyList: []string{}},
			rawURL:  "http://127.0.0.1:8080/webhook",
			wantErr: false,
		},
		{
			name:     "EmptyDenyList_StillRejectsUnsupportedScheme",
			config:   Config{DenyList: []string{}},
			rawURL:   "ftp://example.com/hook",
			wantErr:  true,
			wantCode: ErrCodeInvalid,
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
			if !testCase.wantErr {
				assert.NoError(t, err)
				return
			}

			require.Error(t, err)
			assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
			assert.True(t, errors.Asc(err, testCase.wantCode))
			assert.NotContains(t, err.Error(), "secret-path")
		})
	}
}
