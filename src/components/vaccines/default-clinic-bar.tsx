import { PencilIcon, Pin, X } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { toast } from '@/components/ui/toast';
import { ClinicInputField } from '@/components/vaccines/clinic-input-field';
import { cn } from '@/lib/utils';
import { useUpdateDefaultClinicMutation } from '@/lib/vaccines';

interface DefaultClinicBarProps {
  readonly defaultClinicName: string;
  readonly recentClinics: readonly string[];
}

/**
 * 疫苗页常去接种门诊行内查看与快速设置条：
 * 复用 ClinicInputField 统一清空与历史门诊胶囊交互，并直接调用 ADR-0002 默认门诊更新变更。
 */
export function DefaultClinicBar({ defaultClinicName, recentClinics }: DefaultClinicBarProps) {
  const updateDefaultClinicMutation = useUpdateDefaultClinicMutation();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  const saving = updateDefaultClinicMutation.isPending;

  function startEdit() {
    setDraft(defaultClinicName);
    setEditing(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    try {
      const res = await updateDefaultClinicMutation.mutateAsync(draft.trim());
      toast.success(res.default_clinic_name ? `已将「${res.default_clinic_name}」设为常去门诊` : '已清除常去接种门诊');
      setEditing(false);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : '保存失败，请稍后重试');
    }
  }

  return (
    <div className="rounded-xl border border-border/75 bg-muted/25 px-3 py-2.5">
      {editing ? (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="inline-default-clinic"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground"
            >
              <Pin className="size-3.5 text-primary" />
              设置常去接种门诊
            </label>
            <button
              type="button"
              aria-label="取消编辑常去门诊"
              disabled={saving}
              onClick={() => setEditing(false)}
              className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          </div>
          <ClinicInputField
            id="inline-default-clinic"
            value={draft}
            defaultClinicName=""
            recentClinics={recentClinics}
            disabled={saving}
            compact
            placeholder="如 XX 街道社区卫生服务中心（留空清除）"
            clearAriaLabel="清空常去门诊"
            onChange={setDraft}
          />
          <div className="flex justify-end gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={saving}
              className="h-7 px-2 text-xs"
              onClick={() => setEditing(false)}
            >
              取消
            </Button>
            <Button type="submit" size="sm" disabled={saving} className="h-7 px-2.5 text-xs">
              {saving ? <Spinner className="size-3" aria-hidden="true" role="presentation" /> : null}
              {saving ? '保存中…' : '保存'}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5 text-xs">
            <Pin className="size-3.5 shrink-0 text-primary" />
            <span className="shrink-0 text-muted-foreground">常去门诊</span>
            <span
              className={cn('truncate font-medium', defaultClinicName ? 'text-foreground' : 'text-muted-foreground')}
              title={defaultClinicName || undefined}
            >
              {defaultClinicName || '首次预约后自动记住'}
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 shrink-0 px-2 text-xs text-muted-foreground hover:text-foreground"
            onClick={startEdit}
          >
            <PencilIcon className="size-3" />
            {defaultClinicName ? '修改' : '设置'}
          </Button>
        </div>
      )}
    </div>
  );
}
