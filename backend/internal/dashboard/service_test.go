package dashboard

import (
	"errors"
	"testing"
	"time"

	"github.com/nt1r/babylog/backend/internal/timeutil"
)

// 验证趋势回溯天数解析：省略默认 7 天，合法区间 [1, 90]，越界或非整数返回 ValidationError。
func TestParseTrendDays(t *testing.T) {
	valid := []struct {
		raw  string
		want int
	}{
		{"", 7},
		{"  ", 7},
		{"1", 1},
		{"14", 14},
		{"90", 90},
	}
	for _, tc := range valid {
		got, err := parseTrendDays(tc.raw)
		if err != nil || got != tc.want {
			t.Errorf("parseTrendDays(%q) = (%d, %v), 预期 (%d, nil)", tc.raw, got, err, tc.want)
		}
	}

	for _, bad := range []string{"0", "-3", "91", "abc"} {
		_, err := parseTrendDays(bad)
		var valErr *ValidationError
		if !errors.As(err, &valErr) {
			t.Errorf("parseTrendDays(%q) 预期 ValidationError，实际 %v", bad, err)
		}
	}
}

// 验证全天照护节律（Care Rhythm）5 个本地时段的分界时刻（05/09/12/18/21 时）。
func TestDaySlotLabel(t *testing.T) {
	shanghai, err := timeutil.LoadLocation("Asia/Shanghai")
	if err != nil {
		t.Fatalf("load shanghai: %v", err)
	}

	cases := []struct {
		hour int
		min  int
		want string
	}{
		{4, 59, "夜间"},
		{5, 0, "清晨"},
		{8, 59, "清晨"},
		{9, 0, "上午"},
		{11, 59, "上午"},
		{12, 0, "下午"},
		{17, 59, "下午"},
		{18, 0, "傍晚"},
		{20, 59, "傍晚"},
		{21, 0, "夜间"},
		{0, 30, "夜间"},
	}

	for _, tc := range cases {
		ts := time.Date(2026, 11, 23, tc.hour, tc.min, 0, 0, shanghai)
		if got := daySlotLabel(ts, shanghai); got != tc.want {
			t.Errorf("%02d:%02d expected %q, got %q", tc.hour, tc.min, tc.want, got)
		}
	}
}
