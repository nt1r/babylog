import { createFileRoute, Navigate, useNavigate } from '@tanstack/react-router';
import { KeyRound, LogOutIcon } from 'lucide-react';
import { useEffect } from 'react';
import { ThemeSwitcher } from '@/components/app-shell/theme-switcher';
import { ChangePasswordForm } from '@/components/auth/change-password-form';
import { useLogoutDialog } from '@/components/auth/use-logout-dialog';
import { BrandMark } from '@/components/brand/brand-mark';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { toast } from '@/components/ui/toast';
import { PASSWORD_MIN_LENGTH } from '@/lib/auth';
import { useAuthStore } from '@/stores/auth';

export const Route = createFileRoute('/change-password')({
  component: ChangePasswordPage,
});

function ChangePasswordPage() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const restoring = useAuthStore((state) => state.restoring);
  const { openLogout, logoutDialog } = useLogoutDialog();

  useEffect(() => {
    document.title = '修改初始密码 · BabyLog';
  }, []);

  if (restoring) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-background">
        <Spinner className="size-6 text-primary" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!user.must_change_password) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="mx-auto flex min-h-svh max-w-[1360px] flex-col px-5 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-[calc(env(safe-area-inset-bottom)+1.5rem)] sm:px-10 md:px-16 md:pt-9">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-primary">
          <BrandMark className="size-9" />
          <span className="text-xl leading-none font-bold tracking-tight text-foreground">
            Baby<span className="font-medium">Log</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <ThemeSwitcher showTooltip={false} />
          <Button type="button" variant="outline" size="sm" onClick={openLogout}>
            <LogOutIcon className="size-4" />
            退出登录
          </Button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center py-8">
        <Card className="gap-0 rounded-card border-border/75 p-6 shadow-card sm:p-8">
          <CardHeader className="mb-6 gap-2 p-0">
            <div className="flex items-center gap-2.5">
              <span className="flex size-10 items-center justify-center rounded-xl bg-primary/12 text-primary">
                <KeyRound className="size-5" strokeWidth={1.8} />
              </span>
              <div>
                <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">请先修改初始密码</h1>
                <p className="text-xs text-muted-foreground">当前账号：{user.username}</p>
              </div>
            </div>
            <CardDescription className="leading-relaxed">
              为保护宝宝和家人的隐私，请先设置一个不少于 {PASSWORD_MIN_LENGTH} 位的个人密码再继续使用。
            </CardDescription>
          </CardHeader>

          <CardContent className="p-0">
            <ChangePasswordForm
              mode="forced"
              onSuccess={async () => {
                toast.success('密码已更新', '欢迎进入 BabyLog。');
                await navigate({ to: '/dashboard', replace: true });
              }}
            />
          </CardContent>
        </Card>
      </main>

      {logoutDialog}
    </div>
  );
}
