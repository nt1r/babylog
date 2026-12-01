import { Eye, EyeOff } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { cn } from '@/lib/utils';

interface PasswordInputProps extends Omit<ComponentProps<typeof InputGroupInput>, 'type'> {
  /** 输入框左侧装饰图标（如登录页与强制改密页的锁/钥匙图标）。 */
  readonly startIcon?: ReactNode;
  /** 外层 InputGroup 样式类（控制高度如 h-10 / h-11 / h-12）。 */
  readonly groupClassName?: string;
  /** 显隐按钮尺寸，默认 icon-sm，大输入框可传 icon。 */
  readonly toggleButtonSize?: 'icon-sm' | 'icon';
  readonly toggleButtonClassName?: string;
  readonly toggleIconClassName?: string;
  /** 无障碍标签中的字段名称，用于拼装「显示/隐藏{toggleLabel}」。 */
  readonly toggleLabel?: string;
  /** 受控明暗可见态（提交成功后由上层统一复位为 false）。 */
  readonly visible: boolean;
  readonly onVisibleChange: (nextVisible: boolean) => void;
}

/**
 * 统一的密码显隐输入原语，封装明暗切换与中文无障碍状态，
 * 供登录、自助/强制改密与管理员临时密码输入共用。
 */
export function PasswordInput({
  startIcon,
  groupClassName = 'h-10',
  toggleButtonSize = 'icon-sm',
  toggleButtonClassName,
  toggleIconClassName = 'size-4',
  toggleLabel = '密码',
  visible,
  onVisibleChange,
  disabled,
  className,
  ...inputProps
}: PasswordInputProps) {
  return (
    <InputGroup className={groupClassName}>
      {startIcon ? <InputGroupAddon align="inline-start">{startIcon}</InputGroupAddon> : null}
      <InputGroupInput {...inputProps} type={visible ? 'text' : 'password'} disabled={disabled} className={className} />
      <InputGroupAddon align="inline-end">
        <Button
          type="button"
          variant="ghost"
          size={toggleButtonSize}
          disabled={disabled}
          className={toggleButtonClassName}
          aria-label={visible ? `隐藏${toggleLabel}` : `显示${toggleLabel}`}
          aria-pressed={visible}
          onClick={() => onVisibleChange(!visible)}
        >
          {visible ? (
            <EyeOff className={cn(toggleIconClassName)} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Eye className={cn(toggleIconClassName)} strokeWidth={1.75} aria-hidden="true" />
          )}
        </Button>
      </InputGroupAddon>
    </InputGroup>
  );
}
