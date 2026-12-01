import { useNavigate } from '@tanstack/react-router';
import { useCallback, useState } from 'react';
import { DeleteConfirmDialog } from '@/components/delete-confirm-dialog';
import { toast } from '@/components/ui/toast';
import { useAuthStore } from '@/stores/auth';

/**
 * 统一的退出登录确认弹窗 Hook：
 * 内部收口弹窗显隐、确认文案、提交锁定、会话清理与跳转登录页，
 * 调用方只需触发 `openLogout` 并渲染 `logoutDialog`。
 */
export function useLogoutDialog() {
  const logout = useAuthStore((state) => state.logout);
  const navigate = useNavigate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, setPending] = useState(false);

  const openLogout = useCallback(() => {
    setConfirmOpen(true);
  }, []);

  const confirmLogout = useCallback(async () => {
    if (pending) return;
    setPending(true);
    try {
      await logout();
      setConfirmOpen(false);
      toast.success('已退出登录');
      await navigate({ to: '/login', replace: true });
    } catch (error) {
      toast.error('退出失败', error instanceof Error ? error.message : '请稍后重试。');
    } finally {
      setPending(false);
    }
  }, [logout, navigate, pending]);

  const logoutDialog = (
    <DeleteConfirmDialog
      open={confirmOpen}
      onOpenChange={setConfirmOpen}
      title="确认退出登录？"
      description="退出后下次访问需要重新输入账号和密码。"
      confirmLabel={pending ? '正在退出…' : '确认退出'}
      pending={pending}
      onConfirm={confirmLogout}
    />
  );

  return { openLogout, logoutDialog };
}
