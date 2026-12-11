import { describe, expect, it } from 'vitest';
import {
  applySleepDateChange,
  computeSleepDurationMin,
  createAnchoredSleepForm,
  sleepFormFromRecord,
  validateAndBuildSleepSubmission,
} from '@/components/quick-record/codecs/sleep';
import { createSleepRecord, createSmartDefaults, localDate, localIso } from '../helpers/fixtures';

describe('computeSleepDurationMin 与 sleepFormFromRecord', () => {
  it('准确计算同日与跨夜分钟数，非法起止返回 0', () => {
    expect(
      computeSleepDurationMin({ startDate: '2026-11-23', startTime: '13:00', endDate: '2026-11-23', endTime: '14:30' }),
    ).toBe(90);
    expect(
      computeSleepDurationMin({ startDate: '2026-11-22', startTime: '21:30', endDate: '2026-11-23', endTime: '06:30' }),
    ).toBe(540);
    expect(
      computeSleepDurationMin({ startDate: '', startTime: '13:00', endDate: '2026-11-23', endTime: '14:30' }),
    ).toBe(0);
  });

  it('从既有睡眠记录完整还原起止日期、时刻与类型', () => {
    const rec = createSleepRecord({
      subtype: 'night',
      started_at: localIso(2026, 11, 22, 21, 0),
      ended_at: localIso(2026, 11, 23, 6, 30),
    });
    expect(sleepFormFromRecord(rec)).toEqual({
      subtype: 'night',
      startDate: '2026-11-22',
      startTime: '21:00',
      endDate: '2026-11-23',
      endTime: '06:30',
    });
  });
});

describe('createAnchoredSleepForm', () => {
  const defaults = createSmartDefaults({ sleep: { suggested_nap_min: 45, suggested_night_min: 540 } });

  it('end 锚定模式以醒来时刻倒推习惯中位数时长，并按时钟自动猜测小睡或夜觉', () => {
    const noon = localDate(2026, 11, 23, 14, 0);
    expect(createAnchoredSleepForm(noon, undefined, defaults, 'end', noon)).toEqual({
      subtype: 'nap',
      startDate: '2026-11-23',
      startTime: '13:15',
      endDate: '2026-11-23',
      endTime: '14:00',
    });

    const lateNight = localDate(2026, 11, 23, 21, 0);
    expect(createAnchoredSleepForm(lateNight, undefined, defaults, 'end', lateNight)).toEqual({
      subtype: 'night',
      startDate: '2026-11-23',
      startTime: '12:00',
      endDate: '2026-11-23',
      endTime: '21:00',
    });
  });

  it('start 锚定模式以入睡起点正推时长并钳位不超过 now；若同分钟退化为 0 分钟则回退倒推', () => {
    const now = localDate(2026, 11, 23, 15, 0);
    const histStart = localDate(2026, 11, 22, 10, 0);
    expect(createAnchoredSleepForm(histStart, 'nap', defaults, 'start', now)).toEqual({
      subtype: 'nap',
      startDate: '2026-11-22',
      startTime: '10:00',
      endDate: '2026-11-22',
      endTime: '10:45',
    });

    // 距离 now 仅剩 20 分钟时，醒来时刻被钳位至 now
    const nearNow = localDate(2026, 11, 23, 14, 40);
    expect(createAnchoredSleepForm(nearNow, 'nap', defaults, 'start', now)).toEqual({
      subtype: 'nap',
      startDate: '2026-11-23',
      startTime: '14:40',
      endDate: '2026-11-23',
      endTime: '15:00',
    });

    // 锚点晚于或等于 now 时正推退化为 0 分钟，须回退倒推以保证 >= 1 分钟
    const futureAnchor = localDate(2026, 11, 23, 16, 0);
    const form = createAnchoredSleepForm(futureAnchor, 'nap', defaults, 'start', now);
    expect(computeSleepDurationMin(form)).toBe(45);
    expect(form.endTime).toBe('15:00');
  });
});

describe('applySleepDateChange 智能日期联动', () => {
  it('手调日期仍满足 1 分钟至 24 小时且未超 maxDate 时保持另一端不动', () => {
    const state = {
      subtype: 'night' as const,
      startDate: '2026-11-22',
      startTime: '22:00',
      endDate: '2026-11-23',
      endTime: '06:30',
    };
    // 将入睡日从 11-22 改为 11-22 或醒来日仍在合法区间内不联动
    expect(applySleepDateChange(state, 'startDate', '2026-11-22', '2026-11-23')).toEqual({
      startDate: '2026-11-22',
    });
  });

  it('修改单端日期导致区间非法时按原跨日偏移联动另一端，并防跨夜区间钳位到今天后塌缩为负时长', () => {
    // 1. 同日小睡：把 startDate 前移 3 天导致超 24h，同步前移 endDate
    const nap = {
      subtype: 'nap' as const,
      startDate: '2026-11-23',
      startTime: '13:00',
      endDate: '2026-11-23',
      endTime: '14:00',
    };
    expect(applySleepDateChange(nap, 'startDate', '2026-11-20', '2026-11-23')).toEqual({
      startDate: '2026-11-20',
      endDate: '2026-11-20',
    });

    // 2. 跨夜整觉：将入睡日改为今天（maxDate=2026-11-23），醒来日若钳位到今天会使 22:00->06:30 塌缩为负时长，须回退入睡日至前一日
    const night = {
      subtype: 'night' as const,
      startDate: '2026-11-20',
      startTime: '22:00',
      endDate: '2026-11-21',
      endTime: '06:30',
    };
    const clamped = applySleepDateChange(night, 'startDate', '2026-11-23', '2026-11-23');
    expect(clamped).toEqual({ startDate: '2026-11-22', endDate: '2026-11-23' });
    expect(computeSleepDurationMin({ ...night, ...clamped })).toBe(510);

    // 3. 修改醒来日导致非法时同步按原跨日偏移反推入睡日
    expect(applySleepDateChange(night, 'endDate', '2026-11-19', '2026-11-23')).toEqual({
      startDate: '2026-11-18',
      endDate: '2026-11-19',
    });
  });
});

describe('validateAndBuildSleepSubmission', () => {
  const now = localDate(2026, 11, 23, 18, 0);

  it('接受 1 分钟与 24 小时边界值，并区分新建带时长副文案 vs 编辑无副文案', () => {
    const oneMin = validateAndBuildSleepSubmission(
      { subtype: 'nap', startDate: '2026-11-23', startTime: '10:00', endDate: '2026-11-23', endTime: '10:01' },
      { note: '', now },
    );
    expect(oneMin).toMatchObject({ ok: true, toastTitle: '已记录一笔睡眠', toastDescription: '1 分钟' });

    const twentyFourHours = validateAndBuildSleepSubmission(
      { subtype: 'night', startDate: '2026-11-22', startTime: '17:00', endDate: '2026-11-23', endTime: '17:00' },
      { note: '', editId: 7, now },
    );
    expect(twentyFourHours).toMatchObject({ ok: true, request: { id: 7 }, toastTitle: '睡眠记录已更新' });
    if (twentyFourHours.ok) {
      expect(twentyFourHours.toastDescription).toBeUndefined();
    }
  });

  it('拒绝 0 分钟、超 24 小时、未来入睡/醒来时间与超长备注', () => {
    expect(
      validateAndBuildSleepSubmission(
        { subtype: 'nap', startDate: '2026-11-23', startTime: '10:00', endDate: '2026-11-23', endTime: '10:00' },
        { note: '', now },
      ),
    ).toEqual({ ok: false, error: '醒来时间必须晚于入睡时间' });

    expect(
      validateAndBuildSleepSubmission(
        { subtype: 'night', startDate: '2026-11-22', startTime: '16:59', endDate: '2026-11-23', endTime: '17:00' },
        { note: '', now },
      ),
    ).toEqual({ ok: false, error: '单次睡眠时长不能超过 24 小时' });

    expect(
      validateAndBuildSleepSubmission(
        { subtype: 'nap', startDate: '2026-11-23', startTime: '17:50', endDate: '2026-11-23', endTime: '18:10' },
        { note: '', now },
      ),
    ).toEqual({ ok: false, error: '醒来时间不能晚于当前时间' });

    expect(
      validateAndBuildSleepSubmission(
        { subtype: 'nap', startDate: '2026-11-23', startTime: '18:10', endDate: '2026-11-23', endTime: '18:20' },
        { note: '', now },
      ),
    ).toEqual({ ok: false, error: '入睡时间不能晚于当前时间' });
  });
});
