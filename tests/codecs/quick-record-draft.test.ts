import { describe, expect, it } from 'vitest';
import {
  applySmartDefaultsToDraft,
  buildQuickRecordSubmission,
  createQuickRecordDraft,
  isDuplicateMatchingSourceTime,
} from '@/components/quick-record/codecs/draft';
import type { QuickRecordIntent } from '@/stores/overlays';
import { createFeedingRecord, createSleepRecord, createSmartDefaults, localDate, localIso } from '../helpers/fixtures';

describe('createQuickRecordDraft 新建、编辑与再记一笔锚定', () => {
  const now = localDate(2026, 11, 23, 15, 0);
  const defaults = createSmartDefaults({ sleep: { suggested_nap_min: 60, suggested_night_min: 480 } });

  it('新建态承接历史锚点并按分类区分睡眠 start/end 锚定；未来锚点自动钳位至 now', () => {
    // 历史睡眠入口使用 start 锚定正推 60 分钟，并锁定显式子类型
    const sleepIntent: QuickRecordIntent = {
      mode: 'create',
      category: 'sleep',
      initialSubtype: 'nap',
      initialAnchor: { dateStr: '2026-11-21', timeStr: '10:00' },
    };
    const sleepDraft = createQuickRecordDraft(sleepIntent, defaults, now, 100);
    expect(sleepDraft).toMatchObject({
      category: 'sleep',
      dateStr: '2026-11-21',
      timeStr: '10:00',
      sleepSubtypeLocked: true,
      userTouched: false,
      defaultsAppliedAt: 100,
      sleep: {
        subtype: 'nap',
        startDate: '2026-11-21',
        startTime: '10:00',
        endDate: '2026-11-21',
        endTime: '11:00',
      },
    });

    // 未来锚点自动钳位至 now
    const futureIntent: QuickRecordIntent = {
      mode: 'create',
      category: 'feeding',
      initialAnchor: { dateStr: '2026-11-24', timeStr: '09:00' },
    };
    const clamped = createQuickRecordDraft(futureIntent, defaults, now);
    expect(clamped.dateStr).toBe('2026-11-23');
    expect(clamped.timeStr).toBe('15:00');
  });

  it('编辑态保留备注，再记一笔清空备注并让四类 Tab 共享源记录锚定时间', () => {
    const srcFeeding = createFeedingRecord({
      id: 42,
      recorded_at: localIso(2026, 11, 20, 8, 30),
      note: '原记录备注',
    });

    const editDraft = createQuickRecordDraft(
      { mode: 'edit', target: { category: 'feeding', record: srcFeeding } },
      defaults,
      now,
    );
    expect(editDraft.note).toBe('原记录备注');
    expect(editDraft.dateStr).toBe('2026-11-20');
    expect(editDraft.timeStr).toBe('08:30');

    const dupDraft = createQuickRecordDraft(
      { mode: 'duplicate', target: { category: 'feeding', record: srcFeeding } },
      defaults,
      now,
    );
    expect(dupDraft.note).toBe('');
    expect(dupDraft.dateStr).toBe('2026-11-20');
    expect(dupDraft.timeStr).toBe('08:30');
    // 跨分类睡眠子表单同样锚定在源记录 11-20 08:30（end 模式倒推 60 分钟）
    expect(dupDraft.sleep).toMatchObject({ startDate: '2026-11-20', startTime: '07:30', endTime: '08:30' });
  });
});

describe('applySmartDefaultsToDraft 智能默认值双守卫', () => {
  const now = localDate(2026, 11, 23, 15, 0);

  it('仅在新建态、未编辑且版本号变更时回填，同时保留历史 initialAnchor 不重置回今天', () => {
    const intent: QuickRecordIntent = {
      mode: 'create',
      category: 'sleep',
      initialAnchor: { dateStr: '2026-11-20', timeStr: '10:00' },
    };
    const initial = createQuickRecordDraft(intent, undefined, now, null);
    const freshDefaults = createSmartDefaults({
      feeding: { last_milk_ml: 160 },
      sleep: { suggested_nap_min: 75 },
    });

    const updated = applySmartDefaultsToDraft(initial, intent, freshDefaults, 200, now);
    expect(updated.defaultsAppliedAt).toBe(200);
    expect(updated.feeding.amountMLText).toBe('160');
    // 睡眠锚点仍停留在 2026-11-20 10:00，仅按新中位数 75 分钟推算醒来时间
    expect(updated.sleep).toMatchObject({
      startDate: '2026-11-20',
      startTime: '10:00',
      endDate: '2026-11-20',
      endTime: '11:15',
    });

    // 同版本不重复覆写
    const sameVersion = applySmartDefaultsToDraft(
      updated,
      intent,
      createSmartDefaults({ feeding: { last_milk_ml: 200 } }),
      200,
      now,
    );
    expect(sameVersion).toBe(updated);

    // 用户已编辑时锁定不覆写
    const touched = { ...updated, userTouched: true };
    expect(applySmartDefaultsToDraft(touched, intent, freshDefaults, 300, now)).toBe(touched);

    // 编辑态或再记一笔态永不触发异步回填
    const editIntent: QuickRecordIntent = {
      mode: 'edit',
      target: { category: 'feeding', record: createFeedingRecord() },
    };
    const editDraft = createQuickRecordDraft(editIntent, undefined, now, null);
    expect(applySmartDefaultsToDraft(editDraft, editIntent, freshDefaults, 400, now)).toBe(editDraft);
  });
});

describe('isDuplicateMatchingSourceTime 与 buildQuickRecordSubmission', () => {
  const now = localDate(2026, 11, 23, 18, 0);

  it('精准识别再记一笔同品类同时间状态（含睡眠起止四字段），改时间或切品类后解除提示', () => {
    const sleepRec = createSleepRecord({
      id: 7,
      started_at: localIso(2026, 11, 23, 13, 0),
      ended_at: localIso(2026, 11, 23, 14, 15),
    });
    const dupSleepIntent: QuickRecordIntent = { mode: 'duplicate', target: { category: 'sleep', record: sleepRec } };
    const draft = createQuickRecordDraft(dupSleepIntent, undefined, now);

    expect(isDuplicateMatchingSourceTime(draft, dupSleepIntent)).toBe(true);
    expect(
      isDuplicateMatchingSourceTime({ ...draft, sleep: { ...draft.sleep, endTime: '14:30' } }, dupSleepIntent),
    ).toBe(false);
    expect(isDuplicateMatchingSourceTime({ ...draft, category: 'feeding' }, dupSleepIntent)).toBe(false);
  });

  it('编辑态仅在当前激活分类与源记录一致时携带 editId，切换分类转为新建提交', () => {
    const rec = createFeedingRecord({ id: 55, recorded_at: localIso(2026, 11, 23, 12, 0) });
    const editIntent: QuickRecordIntent = { mode: 'edit', target: { category: 'feeding', record: rec } };
    const draft = createQuickRecordDraft(editIntent, undefined, now);

    const sameCat = buildQuickRecordSubmission(draft, editIntent, now);
    expect(sameCat).toMatchObject({ ok: true, request: { category: 'feeding', id: 55 } });

    const switchedCat = buildQuickRecordSubmission({ ...draft, category: 'care' }, editIntent, now);
    expect(switchedCat).toMatchObject({ ok: true, request: { category: 'care', id: undefined } });
  });
});
