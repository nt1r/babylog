import { AlertCircle, KeyRound, LockKeyhole } from 'lucide-react';
import { type FormEvent, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PasswordInput } from '@/components/password-input';
import { PasswordLengthHint } from '@/components/password-length-hint';
import { Alert, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Spinner } from '@/components/ui/spinner';
import {
  type ChangePasswordValidationErrors,
  changePassword,
  PASSWORD_MIN_LENGTH,
  validateChangePasswordForm,
} from '@/lib/auth';
import { useAuthStore } from '@/stores/auth';

interface ChangePasswordFormProps {
  /** forced 用于首次登录强制改密页，settings 用于设置页内嵌折叠区。 */
  readonly mode: 'forced' | 'settings';
  /** 改密成功并同步用户态后的回调（跳转首页或收起折叠区并弹提示）。 */
  readonly onSuccess: () => void | Promise<void>;
  /** 仅 settings 模式使用：收起内嵌表单回调。 */
  readonly onCancel?: () => void;
  /** 同步提交态给外层容器（如设置页折叠按钮），防止请求进行中被误收起卸载导致错误丢失。 */
  readonly onPendingChange?: (pending: boolean) => void;
}

/**
 * 统一的密码修改表单模块，收口三项密码输入、显隐复位、长度提示、一致性校验与会话轮换逻辑，
 * 同时服务全屏强制改密页与设置页内嵌修改区。
 */
export function ChangePasswordForm({ mode, onSuccess, onCancel, onPendingChange }: ChangePasswordFormProps) {
  const setUser = useAuthStore((state) => state.setUser);
  const isForced = mode === 'forced';
  const idPrefix = isForced ? 'force' : 'settings';

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<ChangePasswordValidationErrors>({});
  // 同步防重入锁：拦截 React 重渲染前的高频连点或连按回车重复触发会话轮换。
  const submitLockRef = useRef(false);
  const onPendingChangeRef = useRef(onPendingChange);
  useLayoutEffect(() => {
    onPendingChangeRef.current = onPendingChange;
  });
  useEffect(() => {
    return () => {
      onPendingChangeRef.current?.(false);
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLockRef.current || pending) return;

    const nextErrors = validateChangePasswordForm({
      currentPassword,
      newPassword,
      confirmPassword,
      currentEmptyMessage: isForced ? '请输入当前临时密码' : '请输入当前密码',
      rejectSameAsCurrent: isForced,
    });
    if (nextErrors.currentPassword || nextErrors.newPassword || nextErrors.confirmPassword) {
      setFieldErrors(nextErrors);
      return;
    }

    submitLockRef.current = true;
    setPending(true);
    onPendingChangeRef.current?.(true);
    setSubmitError('');
    setFieldErrors({});
    try {
      const updatedUser = await changePassword(currentPassword, newPassword);
      setUser(updatedUser);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrent(false);
      setShowNew(false);
      setShowConfirm(false);
      await onSuccess();
    } catch (cause) {
      setSubmitError(cause instanceof Error ? cause.message : '修改密码失败，请稍后重试。');
    } finally {
      submitLockRef.current = false;
      setPending(false);
      onPendingChangeRef.current?.(false);
    }
  }

  const groupClassName = isForced ? 'h-11' : 'h-10';
  const toggleButtonSize = isForced ? 'icon' : 'icon-sm';
  const toggleButtonClassName = isForced ? 'size-9 rounded-lg text-muted-foreground hover:text-foreground' : undefined;

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className={isForced ? 'flex flex-col gap-5' : 'space-y-4'}
      aria-label={isForced ? '修改初始密码' : undefined}
    >
      <FieldGroup className={isForced ? 'gap-4' : 'grid grid-cols-1 gap-4 md:grid-cols-3'}>
        <Field invalid={Boolean(fieldErrors.currentPassword)}>
          <FieldLabel htmlFor={`${idPrefix}-current-password`}>当前密码</FieldLabel>
          <PasswordInput
            id={`${idPrefix}-current-password`}
            name="current-password"
            value={currentPassword}
            visible={showCurrent}
            onVisibleChange={setShowCurrent}
            disabled={pending}
            autoComplete="current-password"
            placeholder={isForced ? '请输入当前临时密码' : '请输入当前密码'}
            aria-invalid={Boolean(fieldErrors.currentPassword)}
            groupClassName={groupClassName}
            toggleButtonSize={toggleButtonSize}
            toggleButtonClassName={toggleButtonClassName}
            toggleLabel="当前密码"
            startIcon={isForced ? <LockKeyhole className="size-4" strokeWidth={1.75} aria-hidden="true" /> : undefined}
            onChange={(event) => {
              setCurrentPassword(event.target.value);
              setSubmitError('');
              if (fieldErrors.currentPassword) {
                setFieldErrors((prev) => ({ ...prev, currentPassword: undefined }));
              }
            }}
          />
          <FieldError>{fieldErrors.currentPassword}</FieldError>
        </Field>

        <Field invalid={Boolean(fieldErrors.newPassword)}>
          <FieldLabel htmlFor={`${idPrefix}-new-password`}>新密码（至少 {PASSWORD_MIN_LENGTH} 位）</FieldLabel>
          <PasswordInput
            id={`${idPrefix}-new-password`}
            name="new-password"
            value={newPassword}
            visible={showNew}
            onVisibleChange={setShowNew}
            disabled={pending}
            autoComplete="new-password"
            placeholder={isForced ? `请输入至少 ${PASSWORD_MIN_LENGTH} 位新密码` : '请输入新密码'}
            aria-invalid={Boolean(fieldErrors.newPassword)}
            groupClassName={groupClassName}
            toggleButtonSize={toggleButtonSize}
            toggleButtonClassName={toggleButtonClassName}
            toggleLabel="新密码"
            startIcon={isForced ? <KeyRound className="size-4" strokeWidth={1.75} aria-hidden="true" /> : undefined}
            onChange={(event) => {
              setNewPassword(event.target.value);
              setSubmitError('');
              if (fieldErrors.newPassword) {
                setFieldErrors((prev) => ({ ...prev, newPassword: undefined }));
              }
            }}
          />
          <FieldError>{fieldErrors.newPassword}</FieldError>
          {!fieldErrors.newPassword ? <PasswordLengthHint value={newPassword} /> : null}
        </Field>

        <Field invalid={Boolean(fieldErrors.confirmPassword)}>
          <FieldLabel htmlFor={`${idPrefix}-confirm-password`}>确认新密码</FieldLabel>
          <PasswordInput
            id={`${idPrefix}-confirm-password`}
            name="confirm-password"
            value={confirmPassword}
            visible={showConfirm}
            onVisibleChange={setShowConfirm}
            disabled={pending}
            autoComplete="new-password"
            placeholder="请再次输入新密码"
            aria-invalid={Boolean(fieldErrors.confirmPassword)}
            groupClassName={groupClassName}
            toggleButtonSize={toggleButtonSize}
            toggleButtonClassName={toggleButtonClassName}
            toggleLabel="确认密码"
            startIcon={isForced ? <KeyRound className="size-4" strokeWidth={1.75} aria-hidden="true" /> : undefined}
            onChange={(event) => {
              setConfirmPassword(event.target.value);
              setSubmitError('');
              if (fieldErrors.confirmPassword) {
                setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
              }
            }}
          />
          <FieldError>{fieldErrors.confirmPassword}</FieldError>
          {!fieldErrors.confirmPassword && confirmPassword && confirmPassword !== newPassword ? (
            <p className="text-xs text-destructive">两次输入的新密码不一致</p>
          ) : null}
        </Field>
      </FieldGroup>

      {submitError ? (
        <Alert variant="destructive">
          <AlertCircle className="size-4" aria-hidden="true" />
          <AlertTitle>{submitError}</AlertTitle>
        </Alert>
      ) : null}

      {isForced ? (
        <Button type="submit" size="lg" disabled={pending} className="h-12 w-full rounded-xl">
          {pending ? <Spinner className="size-4" aria-hidden="true" role="presentation" /> : null}
          {pending ? '正在保存…' : '保存新密码并进入'}
        </Button>
      ) : (
        <div className="flex justify-end gap-2">
          {onCancel ? (
            <Button type="button" variant="outline" size="sm" disabled={pending} onClick={onCancel}>
              收起
            </Button>
          ) : null}
          <Button type="submit" size="sm" disabled={pending}>
            {pending ? (
              <Spinner className="size-4" aria-hidden="true" role="presentation" />
            ) : (
              <KeyRound className="size-4" />
            )}
            {pending ? '更新中…' : '更新密码'}
          </Button>
        </div>
      )}
    </form>
  );
}
