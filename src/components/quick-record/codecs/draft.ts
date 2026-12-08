import { parseISO } from 'date-fns';
import {
  type CareFormState,
  careFormFromRecord,
  createDefaultCareForm,
  validateAndBuildCareSubmission,
} from '@/components/quick-record/codecs/care';
import {
  createDefaultFeedingForm,
  type FeedingFormState,
  feedingFormFromRecord,
  validateAndBuildFeedingSubmission,
} from '@/components/quick-record/codecs/feeding';
import {
  createDefaultHealthForm,
  type HealthFormState,
  healthFormFromRecord,
  validateAndBuildHealthSubmission,
} from '@/components/quick-record/codecs/health';
import {
  createAnchoredSleepForm,
  type SleepFormState,
  sleepFormFromRecord,
  validateAndBuildSleepSubmission,
} from '@/components/quick-record/codecs/sleep';
import type { RecordCategory } from '@/lib/categories';
import type { CategoryBuildResult } from '@/lib/record-codecs';
import type { SmartDefaults } from '@/lib/records';
import { combineLocalDateTimeToISO, splitLocalDateTime } from '@/lib/time';
import type { ContextualDateTimeAnchor, QuickRecordIntent } from '@/stores/overlays';

export interface QuickRecordDraft {
  readonly category: RecordCategory;
  readonly dateStr: string;
  readonly timeStr: string;
  readonly note: string;
  readonly sleepSubtypeLocked: boolean;
  readonly feeding: FeedingFormState;
  readonly sleep: SleepFormState;
  readonly care: CareFormState;
  readonly health: HealthFormState;
  readonly userTouched: boolean;
  /** 已应用过的智能默认值版本号（对应 TanStack Query dataUpdatedAt；陈旧缓存尚在刷新时为 null）。 */
  readonly defaultsAppliedAt: number | null;
}

function resolveAnchorDate(anchor: ContextualDateTimeAnchor | undefined, fallback: Date): Date {
  if (!anchor) return fallback;
  const iso = combineLocalDateTimeToISO(anchor.dateStr, anchor.timeStr);
  if (!iso) return fallback;
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
}

function parseIsoOrFallback(isoStr: string, fallback: Date): Date {
  const parsed = parseISO(isoStr);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
}

/**
 * 按打开意图（新建 / 编辑 / 再记一笔）构造完整的快捷录入草稿，
 * 将上下文时间锚定、跨分类时间继承、备注清理与睡眠子类型锁定规则收敛为纯函数。
 */
export function createQuickRecordDraft(
  intent: QuickRecordIntent,
  defaults: SmartDefaults | undefined,
  now: Date,
  defaultsAppliedAt: number | null = defaults ? 1 : null,
): QuickRecordDraft {
  const nowParts = splitLocalDateTime(now);
  const initialSubtype = intent.mode === 'create' ? intent.initialSubtype : undefined;

  const baseFeeding = createDefaultFeedingForm(
    intent.mode === 'create' && intent.category === 'feeding' ? initialSubtype : undefined,
    defaults,
  );
  const baseCare = createDefaultCareForm(
    intent.mode === 'create' && intent.category === 'care' ? initialSubtype : undefined,
  );
  const baseHealth = createDefaultHealthForm(
    intent.mode === 'create' && intent.category === 'health' ? initialSubtype : undefined,
    defaults,
  );

  if (intent.mode === 'create') {
    const anchorDate = resolveAnchorDate(intent.initialAnchor, now);
    const dateParts = intent.initialAnchor
      ? { date: intent.initialAnchor.dateStr, time: intent.initialAnchor.timeStr }
      : nowParts;
    const sleepAnchorMode = intent.category === 'sleep' && intent.initialAnchor ? 'start' : 'end';
    const baseSleep = createAnchoredSleepForm(
      anchorDate,
      intent.category === 'sleep' ? initialSubtype : undefined,
      defaults,
      sleepAnchorMode,
      now,
    );
    return {
      category: intent.category,
      dateStr: dateParts.date,
      timeStr: dateParts.time,
      note: '',
      sleepSubtypeLocked: intent.category === 'sleep' && (initialSubtype === 'nap' || initialSubtype === 'night'),
      feeding: baseFeeding,
      sleep: baseSleep,
      care: baseCare,
      health: baseHealth,
      userTouched: false,
      defaultsAppliedAt,
    };
  }

  // 编辑态与「再记一笔」态均锚定源记录时间；「再记一笔」清空一次性备注并让四类 Tab 共享源时间锚点。
  const target = intent.target;
  const note = intent.mode === 'duplicate' ? '' : target.record.note;
  const anchorDate =
    target.category === 'sleep'
      ? parseIsoOrFallback(target.record.ended_at, now)
      : parseIsoOrFallback(target.record.recorded_at, now);
  const dt = splitLocalDateTime(anchorDate);
  const baseSleep = createAnchoredSleepForm(anchorDate, undefined, defaults, 'end', now);

  if (target.category === 'feeding') {
    return {
      category: 'feeding',
      dateStr: dt.date,
      timeStr: dt.time,
      note,
      sleepSubtypeLocked: false,
      feeding: feedingFormFromRecord(target.record, defaults),
      sleep: baseSleep,
      care: baseCare,
      health: baseHealth,
      userTouched: false,
      defaultsAppliedAt,
    };
  }

  if (target.category === 'sleep') {
    return {
      category: 'sleep',
      dateStr: dt.date,
      timeStr: dt.time,
      note,
      sleepSubtypeLocked: true,
      feeding: baseFeeding,
      sleep: sleepFormFromRecord(target.record),
      care: baseCare,
      health: baseHealth,
      userTouched: false,
      defaultsAppliedAt,
    };
  }

  if (target.category === 'care') {
    return {
      category: 'care',
      dateStr: dt.date,
      timeStr: dt.time,
      note,
      sleepSubtypeLocked: false,
      feeding: baseFeeding,
      sleep: baseSleep,
      care: careFormFromRecord(target.record),
      health: baseHealth,
      userTouched: false,
      defaultsAppliedAt,
    };
  }

  return {
    category: 'health',
    dateStr: dt.date,
    timeStr: dt.time,
    note,
    sleepSubtypeLocked: false,
    feeding: baseFeeding,
    sleep: baseSleep,
    care: baseCare,
    health: healthFormFromRecord(target.record, defaults),
    userTouched: false,
    defaultsAppliedAt,
  };
}

/**
 * 仅在「新建态 + 用户尚未编辑任何字段 + 当前版本默认值尚未应用」时回填智能默认值；
 * 当历史日期分组传入 initialAnchor 时，睡眠默认值仍锚定在该历史时刻，防止异步返回把历史补录重置回今天。
 */
export function applySmartDefaultsToDraft(
  draft: QuickRecordDraft,
  intent: QuickRecordIntent,
  defaults: SmartDefaults,
  defaultsUpdatedAt: number,
  now: Date = new Date(),
): QuickRecordDraft {
  if (intent.mode !== 'create' || draft.userTouched || draft.defaultsAppliedAt === defaultsUpdatedAt) {
    return draft;
  }
  const anchorDate = resolveAnchorDate(intent.initialAnchor, now);
  const sleepAnchorMode = intent.category === 'sleep' && intent.initialAnchor ? 'start' : 'end';
  return {
    ...draft,
    defaultsAppliedAt: defaultsUpdatedAt,
    feeding: createDefaultFeedingForm(intent.category === 'feeding' ? intent.initialSubtype : undefined, defaults),
    sleep: createAnchoredSleepForm(
      anchorDate,
      intent.category === 'sleep' ? intent.initialSubtype : undefined,
      defaults,
      sleepAnchorMode,
      now,
    ),
    health: createDefaultHealthForm(intent.category === 'health' ? intent.initialSubtype : undefined, defaults),
  };
}

/** 判断「再记一笔」当前草稿是否与源记录同品类且时间完全一致，用于渲染非阻塞防误重提提示。 */
export function isDuplicateMatchingSourceTime(draft: QuickRecordDraft, intent: QuickRecordIntent): boolean {
  if (intent.mode !== 'duplicate' || draft.category !== intent.target.category) {
    return false;
  }
  if (intent.target.category === 'sleep') {
    const srcStart = splitLocalDateTime(parseISO(intent.target.record.started_at));
    const srcEnd = splitLocalDateTime(parseISO(intent.target.record.ended_at));
    return (
      draft.sleep.startDate === srcStart.date &&
      draft.sleep.startTime === srcStart.time &&
      draft.sleep.endDate === srcEnd.date &&
      draft.sleep.endTime === srcEnd.time
    );
  }
  const srcTime = splitLocalDateTime(parseISO(intent.target.record.recorded_at));
  return draft.dateStr === srcTime.date && draft.timeStr === srcTime.time;
}

/** 对当前激活分类的草稿执行纯前端校验，并生成供外层 mutation 消费的保存请求与提示文案。 */
export function buildQuickRecordSubmission(
  draft: QuickRecordDraft,
  intent: QuickRecordIntent,
  now: Date = new Date(),
): CategoryBuildResult {
  const editId =
    intent.mode === 'edit' && intent.target.category === draft.category ? intent.target.record.id : undefined;

  if (draft.category === 'feeding') {
    return validateAndBuildFeedingSubmission(draft.feeding, {
      dateStr: draft.dateStr,
      timeStr: draft.timeStr,
      note: draft.note,
      editId,
      now,
    });
  }
  if (draft.category === 'sleep') {
    return validateAndBuildSleepSubmission(draft.sleep, {
      note: draft.note,
      editId,
      now,
    });
  }
  if (draft.category === 'care') {
    return validateAndBuildCareSubmission(draft.care, {
      dateStr: draft.dateStr,
      timeStr: draft.timeStr,
      note: draft.note,
      editId,
      now,
    });
  }
  return validateAndBuildHealthSubmission(draft.health, {
    dateStr: draft.dateStr,
    timeStr: draft.timeStr,
    note: draft.note,
    editId,
    now,
  });
}
