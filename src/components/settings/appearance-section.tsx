import { CheckIcon } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from '@/components/ui/toast';
import { cn } from '@/lib/utils';
import { THEME_MODE_OPTIONS, usePreferencesStore } from '@/stores/preferences';

export function SettingsAppearanceSection() {
  const themeMode = usePreferencesStore((state) => state.themeMode);
  const setThemeMode = usePreferencesStore((state) => state.setThemeMode);

  return (
    <Card>
      <CardHeader>
        <CardTitle>外观模式</CardTitle>
        <CardDescription>夜间照护推荐使用深色护眼模式。</CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {THEME_MODE_OPTIONS.map((option) => {
          const Icon = option.icon;
          const active = themeMode === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setThemeMode(option.value);
                toast.success(`已切换为${option.label}`);
              }}
              className={cn(
                'relative flex cursor-pointer flex-col items-start gap-2 rounded-2xl border p-4 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                active
                  ? 'border-primary bg-accent/70 text-accent-foreground'
                  : 'border-border/80 bg-background/50 hover:bg-muted/50',
              )}
            >
              <div className="flex w-full items-center justify-between">
                <span className="flex size-9 items-center justify-center rounded-xl bg-primary/12 text-primary">
                  <Icon className="size-4.5" strokeWidth={1.8} />
                </span>
                {active ? (
                  <span className="flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <CheckIcon className="size-3.5" strokeWidth={2.4} />
                  </span>
                ) : null}
              </div>
              <span className="text-sm font-semibold text-foreground">{option.label}</span>
              <span className="text-xs leading-relaxed text-muted-foreground">{option.description}</span>
            </button>
          );
        })}
      </CardContent>
    </Card>
  );
}
