package main

import (
	"context"
	"errors"
	"fmt"
	"io"
	"text/tabwriter"

	"github.com/spf13/cobra"

	"github.com/nt1r/babylog/backend/internal/auth"
	"github.com/nt1r/babylog/backend/internal/config"
)

const (
	userCreateUsage = "用法：babylog user create --username <用户名> --password-file <路径> [--force-change]"
	userListUsage   = "用法：babylog user list"
	userResetUsage  = "用法：babylog user reset-password --username <用户名> --password-file <路径> [--force-change]"
	userDisableUse  = "用法：babylog user disable --username <用户名>"
	userEnableUse   = "用法：babylog user enable --username <用户名>"
)

func newUserCommand() *cobra.Command {
	userCmd := &cobra.Command{
		Use:   "user",
		Short: "家庭用户账号维护命令",
	}
	userCmd.AddCommand(newUserCreateCommand())
	userCmd.AddCommand(newUserListCommand())
	userCmd.AddCommand(newUserResetPasswordCommand())
	userCmd.AddCommand(newUserSetDisabledCommand(true))
	userCmd.AddCommand(newUserSetDisabledCommand(false))
	return userCmd
}

func newUserCreateCommand() *cobra.Command {
	var username string
	var passwordFile string
	var forceChange bool

	cmd := newLeafCommand("create", "从本地密码文件创建普通家庭用户账号", userCreateUsage, func(cmd *cobra.Command) error {
		if username == "" || passwordFile == "" {
			return errors.New(userCreateUsage)
		}
		return runUserCreate(cmd.Context(), cmd.OutOrStdout(), username, passwordFile, forceChange)
	})
	cmd.Flags().StringVar(&username, "username", "", "用户登录名（1-128 字符）")
	cmd.Flags().StringVar(&passwordFile, "password-file", "", "包含初始密码的本地文件路径")
	cmd.Flags().BoolVar(&forceChange, "force-change", false, "是否强制用户首次登录后修改密码")
	return cmd
}

func runUserCreate(ctx context.Context, out io.Writer, username, passwordFile string, forceChange bool) error {
	if err := auth.ValidateUsername(username); err != nil {
		return err
	}
	password, err := readPasswordFile(config.ResolvePathFromWorkDir(passwordFile))
	if err != nil {
		return err
	}
	var created *auth.UserSummary
	if err := withCLIAuthStore("创建用户失败", func(store *auth.Store) error {
		var createErr error
		created, createErr = store.CreateUser(ctx, username, password, forceChange)
		return createErr
	}); err != nil {
		return err
	}
	_, _ = fmt.Fprintf(out, "用户创建成功：%s (id=%d, role=%s)\n", created.Username, created.ID, created.Role)
	return nil
}

func newUserListCommand() *cobra.Command {
	return newLeafCommand("list", "列出全部用户的非敏感账号元数据", userListUsage, func(cmd *cobra.Command) error {
		return runUserList(cmd.Context(), cmd.OutOrStdout())
	})
}

func runUserList(ctx context.Context, out io.Writer) error {
	var users []auth.UserSummary
	if err := withCLIAuthStore("查询用户列表失败", func(store *auth.Store) error {
		var listErr error
		users, listErr = store.ListUsers(ctx)
		return listErr
	}); err != nil {
		return err
	}

	w := tabwriter.NewWriter(out, 0, 0, 2, ' ', 0)
	_, _ = fmt.Fprintln(w, "ID\tUSERNAME\tROLE\tDISABLED\tCREATED_AT")
	for _, u := range users {
		_, _ = fmt.Fprintf(w, "%d\t%s\t%s\t%t\t%s\n", u.ID, u.Username, u.Role, u.Disabled, u.CreatedAt)
	}
	_ = w.Flush()
	return nil
}

func newUserResetPasswordCommand() *cobra.Command {
	var username string
	var passwordFile string
	var forceChange bool

	cmd := newLeafCommand("reset-password", "从本地密码文件重置指定用户（含唯一管理员）密码并吊销其全部会话", userResetUsage, func(cmd *cobra.Command) error {
		if username == "" || passwordFile == "" {
			return errors.New(userResetUsage)
		}
		return runUserResetPassword(cmd.Context(), cmd.OutOrStdout(), username, passwordFile, forceChange)
	})
	cmd.Flags().StringVar(&username, "username", "", "目标用户名")
	cmd.Flags().StringVar(&passwordFile, "password-file", "", "包含新密码的本地文件路径")
	cmd.Flags().BoolVar(&forceChange, "force-change", false, "是否要求该用户下次登录后立即修改密码")
	return cmd
}

func runUserResetPassword(ctx context.Context, out io.Writer, username, passwordFile string, forceChange bool) error {
	if err := auth.ValidateUsername(username); err != nil {
		return err
	}
	password, err := readPasswordFile(config.ResolvePathFromWorkDir(passwordFile))
	if err != nil {
		return err
	}
	var updated *auth.UserSummary
	if err := withCLIAuthStore("重置密码失败", func(store *auth.Store) error {
		var resetErr error
		updated, resetErr = store.ResetUserPasswordByUsername(ctx, username, password, forceChange)
		return resetErr
	}); err != nil {
		return err
	}
	_, _ = fmt.Fprintf(out, "密码已重置并吊销全部会话：%s\n", updated.Username)
	return nil
}

func newUserSetDisabledCommand(disable bool) *cobra.Command {
	var username string
	use := "enable"
	short := "启用已停用的普通用户账号"
	usage := userEnableUse
	if disable {
		use = "disable"
		short = "停用普通用户账号并立即吊销其全部会话"
		usage = userDisableUse
	}

	cmd := newLeafCommand(use, short, usage, func(cmd *cobra.Command) error {
		if username == "" {
			return errors.New(usage)
		}
		return runUserSetDisabled(cmd.Context(), cmd.OutOrStdout(), username, disable)
	})
	cmd.Flags().StringVar(&username, "username", "", "目标用户名")
	return cmd
}

func runUserSetDisabled(ctx context.Context, out io.Writer, username string, disable bool) error {
	if err := auth.ValidateUsername(username); err != nil {
		return err
	}
	fallbackMsg := "启用用户失败"
	if disable {
		fallbackMsg = "停用用户失败"
	}
	var updated *auth.UserSummary
	if err := withCLIAuthStore(fallbackMsg, func(store *auth.Store) error {
		var toggleErr error
		updated, toggleErr = store.SetUserDisabledByUsername(ctx, username, disable)
		return toggleErr
	}); err != nil {
		return err
	}
	if disable {
		_, _ = fmt.Fprintf(out, "用户已停用并吊销全部会话：%s\n", updated.Username)
	} else {
		_, _ = fmt.Fprintf(out, "用户已重新启用：%s\n", updated.Username)
	}
	return nil
}
