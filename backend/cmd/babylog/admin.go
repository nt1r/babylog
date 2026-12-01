package main

import (
	"context"
	"errors"
	"fmt"
	"io"

	"github.com/spf13/cobra"

	"github.com/nt1r/babylog/backend/internal/auth"
	"github.com/nt1r/babylog/backend/internal/config"
)

const initAdminUsage = "用法：babylog admin init --password-file <路径> [--username <用户名>]"

func newAdminCommand() *cobra.Command {
	adminCmd := &cobra.Command{
		Use:   "admin",
		Short: "管理员账户维护命令",
	}
	adminCmd.AddCommand(newAdminInitCommand())
	return adminCmd
}

// newAdminInitCommand 构建 `babylog admin init` 子命令。
// 通过本地密码文件（而非命令行参数）传入密码，避免密码暴露在进程列表或 shell 历史中。
func newAdminInitCommand() *cobra.Command {
	var passwordFile string
	var username string

	cmd := newLeafCommand("init", "从本地密码文件初始化唯一管理员账户", initAdminUsage, func(cmd *cobra.Command) error {
		if passwordFile == "" {
			return errors.New(initAdminUsage)
		}
		return runAdminInit(cmd.Context(), cmd.OutOrStdout(), passwordFile, username)
	})
	// StringVar 将命令行参数绑定到局部变量的内存地址（&passwordFile / &username）。
	cmd.Flags().StringVar(&passwordFile, "password-file", "", "包含管理员密码的本地文件路径")
	cmd.Flags().StringVar(&username, "username", "admin", "管理员用户名（默认 admin）")

	return cmd
}

// runAdminInit 先在开库前校验用户名与本地密码文件（防止非法输入误建 SQLite），再创建唯一管理员账户。
// 接收 io.Writer 而非直接写 os.Stdout，便于 CLI 单元测试直接捕获并断言输出内容。
func runAdminInit(ctx context.Context, out io.Writer, passwordFile, username string) error {
	if err := auth.ValidateUsername(username); err != nil {
		return err
	}

	resolvedFile := config.ResolvePathFromWorkDir(passwordFile)
	password, err := readPasswordFile(resolvedFile)
	if err != nil {
		return err
	}

	if err := withCLIAuthStore("管理员初始化失败", func(store *auth.Store) error {
		return store.InitializeAdministrator(ctx, username, password)
	}); err != nil {
		return err
	}

	_, _ = fmt.Fprintln(out, "管理员初始化成功")
	return nil
}
