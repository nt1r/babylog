import { MoonIcon, SunIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { THEME_MODE_LABELS, THEME_MODE_OPTIONS, usePreferencesStore } from '@/stores/preferences';

export function ThemeSwitcher({ showTooltip = true }: { showTooltip?: boolean }) {
  const themeMode = usePreferencesStore((state) => state.themeMode);
  const resolvedTheme = usePreferencesStore((state) => state.resolvedTheme);
  const setThemeMode = usePreferencesStore((state) => state.setThemeMode);

  const TriggerIcon = resolvedTheme === 'dark' ? MoonIcon : SunIcon;

  const trigger = (
    <DropdownMenuTrigger
      render={
        <Button
          variant="ghost"
          size="icon-sm"
          className="text-muted-foreground hover:text-foreground"
          aria-label={`切换外观主题（当前：${THEME_MODE_LABELS[themeMode]}）`}
        />
      }
    >
      <TriggerIcon className="size-4" strokeWidth={1.8} />
    </DropdownMenuTrigger>
  );

  return (
    <DropdownMenu>
      {showTooltip ? (
        <Tooltip>
          <TooltipTrigger render={trigger} />
          <TooltipContent>切换主题（{THEME_MODE_LABELS[themeMode]}）</TooltipContent>
        </Tooltip>
      ) : (
        trigger
      )}

      <DropdownMenuContent align="end" className="min-w-36">
        <DropdownMenuRadioGroup
          value={themeMode}
          onValueChange={(value) => {
            if (value === 'light' || value === 'dark' || value === 'system') {
              setThemeMode(value);
            }
          }}
        >
          {THEME_MODE_OPTIONS.map((option) => {
            const Icon = option.icon;
            return (
              <DropdownMenuRadioItem key={option.value} value={option.value}>
                <Icon className="size-4" />
                {option.label}
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
