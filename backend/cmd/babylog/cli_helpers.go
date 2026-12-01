package main

import (
	"errors"
	"fmt"
	"io"
	"os"
	"strings"

	"github.com/spf13/cobra"

	"github.com/nt1r/babylog/backend/internal/auth"
	"github.com/nt1r/babylog/backend/internal/config"
	"github.com/nt1r/babylog/backend/internal/database"
)

// newLeafCommand 构建无位置参数的 CLI 叶子子命令，统一覆写非法位置参数与非法 Flag 报错为中文用法提示。
func newLeafCommand(use, short, usage string, run func(cmd *cobra.Command) error) *cobra.Command {
	cmd := &cobra.Command{
		Use:   use,
		Short: short,
		Args: func(_ *cobra.Command, args []string) error {
			if len(args) != 0 {
				return errors.New(usage)
			}
			return nil
		},
		RunE: func(cmd *cobra.Command, _ []string) error {
			return run(cmd)
		},
	}
	cmd.SetFlagErrorFunc(func(_ *cobra.Command, _ error) error {
		return errors.New(usage)
	})
	return cmd
}

// withCLIAuthStore 打开本地 SQLite 认证存储执行回调并确保关闭连接，统一翻译领域校验与状态冲突错误为中文 CLI 报错。
func withCLIAuthStore(fallbackMsg string, fn func(store *auth.Store) error) error {
	dataDir, err := config.ResolveDataDir()
	if err != nil {
		return errors.New("无法打开数据库，请检查数据目录及权限")
	}
	db, err := database.Open(dataDir)
	if err != nil {
		return errors.New("无法打开数据库，请检查数据目录及权限")
	}
	defer func() { _ = db.Close() }()

	if err := fn(auth.NewStore(db.Gorm())); err != nil {
		return mapCLIAuthError(err, fallbackMsg)
	}
	return nil
}

func mapCLIAuthError(err error, fallback string) error {
	var valErr *auth.ValidationError
	switch {
	case errors.As(err, &valErr):
		return valErr
	case errors.Is(err, auth.ErrUsernameExists),
		errors.Is(err, auth.ErrUserNotFound),
		errors.Is(err, auth.ErrAdminProtected),
		errors.Is(err, auth.ErrAdminExists):
		return err
	default:
		return errors.New(fallback)
	}
}

// readPasswordFile 读取本地密码文件并校验文件类型、字节上限与密码长度。
// 字节上限按 UTF-8 单字符最多 4 字节加上可选的单个尾部 CRLF（+2）计算，防止大文件读入内存。
func readPasswordFile(path string) (string, error) {
	file, err := os.Open(path)
	if err != nil {
		return "", errors.New("无法读取密码文件，请检查路径及权限")
	}
	defer func() { _ = file.Close() }()

	info, err := file.Stat()
	if err != nil {
		return "", errors.New("无法读取密码文件，请检查路径及权限")
	}
	// 仅允许普通文件，拒绝目录、命名管道（FIFO）或设备文件以防阻塞。
	if !info.Mode().IsRegular() {
		return "", errors.New("密码文件必须为普通文件")
	}

	const maxBytes = int64(auth.MaxPasswordLength*4 + 2)
	oversizeMsg := fmt.Sprintf("密码文件过大，密码最多为 %d 个字符", auth.MaxPasswordLength)
	if info.Size() > maxBytes {
		return "", errors.New(oversizeMsg)
	}

	// 除 Stat 预检外再套一层 LimitReader(maxBytes+1)：防止文件在 Stat 与 Read 之间被并发追加变大，
	// 最多多读 1 字节即可准确判断是否超限，同时避免一次性将超大内容读入内存。
	contents, err := io.ReadAll(io.LimitReader(file, maxBytes+1))
	if err != nil {
		return "", errors.New("无法读取密码文件，请检查路径及权限")
	}
	if int64(len(contents)) > maxBytes {
		return "", errors.New(oversizeMsg)
	}

	password := stripSingleTrailingNewline(string(contents))
	if err := auth.ValidatePassword(password); err != nil {
		return "", err
	}
	return password, nil
}

// stripSingleTrailingNewline 仅剥离文件末尾至多一个 LF 或 CRLF，其余前后空白与换行原样保留。
func stripSingleTrailingNewline(s string) string {
	if strings.HasSuffix(s, "\r\n") {
		return s[:len(s)-2]
	}
	if strings.HasSuffix(s, "\n") {
		return s[:len(s)-1]
	}
	return s
}
