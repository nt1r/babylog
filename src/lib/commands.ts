import type { LucideIcon } from 'lucide-react';

type CommandActionGroup = '快速记录' | '页面导航' | '外观主题';

export interface CommandActionItem {
  readonly id: string;
  readonly group: CommandActionGroup;
  readonly label: string;
  readonly hint?: string;
  readonly keywords: string;
  readonly icon: LucideIcon;
  readonly run: () => void;
}

const COMMAND_GROUP_ORDER: ReadonlyArray<CommandActionGroup> = ['快速记录', '页面导航', '外观主题'];

/** 按多关键词（空格分词，全部命中）实时过滤快捷命令列表。 */
export function filterCommandItems<T extends Pick<CommandActionItem, 'label' | 'hint' | 'keywords'>>(
  items: readonly T[],
  query: string,
): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...items];
  const terms = q.split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    const haystack = `${item.label} ${item.hint ?? ''} ${item.keywords}`.toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
}

/**
 * 将已过滤的命令按固定分组顺序聚合，并同步生成按展示顺序重排的扁平列表与连续索引，
 * 确保无论输入顺序如何，上下方向键导航索引始终与视觉分组严格一致。
 */
export function groupCommandItems<T extends Pick<CommandActionItem, 'id' | 'group'>>(
  filteredItems: readonly T[],
): {
  readonly sections: Array<{
    readonly group: CommandActionGroup;
    readonly items: Array<{ readonly item: T; readonly index: number }>;
  }>;
  readonly flatItems: T[];
} {
  const flatItems: T[] = [];
  const sections: Array<{
    readonly group: CommandActionGroup;
    readonly items: Array<{ readonly item: T; readonly index: number }>;
  }> = [];

  for (const group of COMMAND_GROUP_ORDER) {
    const groupItems: Array<{ readonly item: T; readonly index: number }> = [];
    for (const item of filteredItems) {
      if (item.group !== group) continue;
      const index = flatItems.length;
      flatItems.push(item);
      groupItems.push({ item, index });
    }
    if (groupItems.length > 0) {
      sections.push({ group, items: groupItems });
    }
  }

  return { sections, flatItems };
}

/** 判断事件目标是否处于文本输入控件内，防止在输入时误触发全局单键快捷键。 */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest('[contenteditable="true"], [role="textbox"]'));
}

/** 判断当前操作系统是否使用 ⌘ 修饰键，供头部触发按钮与命令面板底部提示保持一致。 */
export function getShortcutModifierSymbol(): string {
  if (typeof navigator === 'undefined') return 'Ctrl';
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent) ? '⌘' : 'Ctrl';
}
