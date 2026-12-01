package main

import (
	"fmt"

	"github.com/spf13/cobra"
)

const versionUsage = "用法：babylog version"

// 构建元信息通过 Go 链接器参数 `-ldflags "-X main.version=..."` 在发布构建时覆盖写入；
// 本地开发直接 `go run` 时保持默认占位值。
var (
	version   = "dev"
	commit    = "unknown"
	buildDate = "unknown"
)

func formatVersionString() string {
	return fmt.Sprintf("babylog %s (commit: %s, built: %s)", version, commit, buildDate)
}

func newVersionCommand() *cobra.Command {
	return newLeafCommand("version", "显示 BabyLog 版本与构建信息", versionUsage, func(cmd *cobra.Command) error {
		_, _ = fmt.Fprintln(cmd.OutOrStdout(), formatVersionString())
		return nil
	})
}
