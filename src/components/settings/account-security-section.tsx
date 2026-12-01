import { ChevronDown, KeyRound, LogOutIcon, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { ChangePasswordForm } from '@/components/auth/change-password-form';
import { useLogoutDialog } from '@/components/auth/use-logout-dialog';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { toast } from '@/components/ui/toast';
import { cn, getInitials } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth';

export function SettingsAccountSection() {
  const user = useAuthStore((state) => state.user);
  const { openLogout, logoutDialog } = useLogoutDialog();
  const [passwordSectionOpen, setPasswordSectionOpen] = useState(false);
  const [passwordPending, setPasswordPending] = useState(false);

  const username = user?.username ?? '当前账号';

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>账号与安全</CardTitle>
          <CardDescription>管理当前登录账号与密码安全。</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border/80 bg-muted/30 p-4">
            <div className="flex items-center gap-3">
              <Avatar className="size-10 rounded-2xl bg-primary/15 text-primary">
                <AvatarFallback className="text-sm">{getInitials(username)}</AvatarFallback>
              </Avatar>
              <div className="flex items-center gap-2">
                <p className="font-semibold text-foreground">{username}</p>
                {user?.role === 'admin' ? (
                  <Badge variant="default" className="gap-1 font-normal">
                    <ShieldCheck className="size-3" />
                    管理员
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="font-normal">
                    家庭成员
                  </Badge>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={passwordPending}
                aria-expanded={passwordSectionOpen}
                onClick={() => setPasswordSectionOpen((open) => !open)}
              >
                <KeyRound className="size-4" />
                修改密码
                <ChevronDown
                  className={cn('size-3.5 transition-transform duration-200', passwordSectionOpen && 'rotate-180')}
                  aria-hidden="true"
                />
              </Button>
              <Button variant="destructive" size="sm" disabled={passwordPending} onClick={openLogout}>
                <LogOutIcon className="size-4" />
                退出登录
              </Button>
            </div>
          </div>

          <Collapsible
            open={passwordSectionOpen}
            onOpenChange={(nextOpen) => {
              if (!passwordPending) setPasswordSectionOpen(nextOpen);
            }}
          >
            <CollapsibleTrigger className="sr-only">展开或收起修改密码表单</CollapsibleTrigger>
            <CollapsibleContent>
              <div className="rounded-2xl border border-border/80 bg-background/60 p-4">
                <p className="mb-4 text-xs leading-relaxed text-muted-foreground">
                  改密后当前设备不受影响，其他设备需使用新密码重新登录。
                </p>
                <ChangePasswordForm
                  mode="settings"
                  onPendingChange={setPasswordPending}
                  onCancel={() => setPasswordSectionOpen(false)}
                  onSuccess={() => {
                    setPasswordSectionOpen(false);
                    toast.success('密码已修改', '其他设备需使用新密码重新登录。');
                  }}
                />
              </div>
            </CollapsibleContent>
          </Collapsible>
        </CardContent>
      </Card>

      {logoutDialog}
    </>
  );
}
