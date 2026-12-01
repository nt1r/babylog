import { DownloadIcon, ShareIcon, SmartphoneIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { InfoPopover } from '@/components/ui/info-popover';
import { toast } from '@/components/ui/toast';
import { triggerPwaInstall, usePwaInstallState } from '@/lib/pwa';

export function SettingsPwaInstallSection() {
  const { standalone, canPromptInstall, isIOS } = usePwaInstallState();

  // 已从主屏幕独立打开时不再重复展示安装引导。
  if (standalone) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
              <SmartphoneIcon className="size-4.5" strokeWidth={1.8} />
            </span>
            <div>
              <CardTitle>添加到手机桌面</CardTitle>
              <CardDescription>像独立应用一样全屏打开，日常记录更顺手。</CardDescription>
            </div>
          </div>

          {canPromptInstall ? (
            <Button
              size="sm"
              onClick={async () => {
                try {
                  const outcome = await triggerPwaInstall();
                  if (outcome === 'accepted') {
                    toast.success('已开始添加 BabyLog');
                  }
                } catch {
                  toast.error('无法自动弹出安装窗口', '请通过浏览器菜单手动添加到桌面。');
                }
              }}
            >
              <DownloadIcon className="size-4" />
              添加到桌面
            </Button>
          ) : (
            <InfoPopover
              title="添加到主屏幕指南"
              label="查看步骤"
              triggerVariant="pill"
              align="end"
              triggerClassName="h-8 px-3"
            >
              {isIOS ? (
                <div className="space-y-2">
                  <p className="font-medium text-foreground">在 Safari 添加到主屏幕：</p>
                  <ol className="list-decimal space-y-1.5 pl-4">
                    <li>
                      点击底部工具栏的
                      <span className="mx-1 inline-flex items-center gap-0.5 font-medium text-foreground">
                        <ShareIcon className="size-3.5" />
                        分享
                      </span>
                      按钮；
                    </li>
                    <li>
                      向下滑动选择<span className="mx-1 font-medium text-foreground">「添加到主屏幕」</span>
                      ，再点击右上角「添加」即可。
                    </li>
                  </ol>
                </div>
              ) : (
                <p>
                  在手机浏览器菜单中选择「分享 →
                  添加到主屏幕」，或在桌面浏览器地址栏右侧点击安装图标，即可像独立应用一样打开。
                </p>
              )}
            </InfoPopover>
          )}
        </div>
      </CardHeader>
    </Card>
  );
}
