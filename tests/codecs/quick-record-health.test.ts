import { describe, expect, it } from 'vitest';
import {
  createDefaultHealthForm,
  HEALTH_BOUNDS,
  healthFormFromRecord,
  resolveHealthPresets,
  validateAndBuildHealthSubmission,
} from '@/components/quick-record/codecs/health';
import { createHealthRecord, createSmartDefaults, localDate, localIso } from '../helpers/fixtures';

describe('resolveHealthPresets、createDefaultHealthForm 与 healthFormFromRecord', () => {
  it('优先使用最近用药历史，空历史回退默认维生素建议', () => {
    expect(resolveHealthPresets(undefined)).toEqual([
      { name: '维生素 D3', dosage: '1 粒' },
      { name: '维生素 AD', dosage: '1 粒' },
    ]);
    const defaults = createSmartDefaults({ health: { recent_medicines: [{ name: '益生菌', dosage: '1 袋' }] } });
    expect(resolveHealthPresets(defaults)).toEqual([{ name: '益生菌', dosage: '1 袋' }]);
  });

  it('体温格式化保留 1 位小数并正确回填用药记录', () => {
    const defaults = createSmartDefaults({ health: { last_temperature_c: 37 } });
    expect(createDefaultHealthForm('medicine', defaults)).toEqual({
      subtype: 'medicine',
      temperatureText: '37.0',
      medicineName: '',
      medicineDosage: '',
    });

    const medRec = createHealthRecord({
      subtype: 'medicine',
      temperature_c: null,
      medicine_name: '维生素 D3',
      medicine_dosage: '1 粒',
    });
    expect(healthFormFromRecord(medRec, defaults)).toEqual({
      subtype: 'medicine',
      temperatureText: '37.0',
      medicineName: '维生素 D3',
      medicineDosage: '1 粒',
    });
  });
});

describe('validateAndBuildHealthSubmission', () => {
  const now = localDate(2026, 11, 23, 15, 0);
  const ctx = { dateStr: '2026-11-23', timeStr: '14:30', note: '', now };

  it('接受闭区间 [34.0, 43.0] ℃ 体温与有效用药载荷，隐藏字段不互相干扰', () => {
    const minTemp = validateAndBuildHealthSubmission(
      { subtype: 'temperature', temperatureText: String(HEALTH_BOUNDS.tempMin), medicineName: '', medicineDosage: '' },
      ctx,
    );
    expect(minTemp).toEqual({
      ok: true,
      request: {
        category: 'health',
        id: undefined,
        payload: {
          subtype: 'temperature',
          temperature_c: 34.0,
          recorded_at: localIso(2026, 11, 23, 14, 30),
          note: '',
        },
      },
      toastTitle: '已记录一笔健康数据',
    });

    const maxTemp = validateAndBuildHealthSubmission(
      { subtype: 'temperature', temperatureText: '43.0', medicineName: '', medicineDosage: '' },
      { ...ctx, editId: 18 },
    );
    expect(maxTemp).toMatchObject({ ok: true, request: { id: 18 }, toastTitle: '健康记录已更新' });

    // 用药模式下留空剂量转 null，且非法隐藏体温不阻塞提交
    const med = validateAndBuildHealthSubmission(
      { subtype: 'medicine', temperatureText: 'abc', medicineName: ' 益生菌 ', medicineDosage: '   ' },
      ctx,
    );
    expect(med).toMatchObject({
      ok: true,
      request: { payload: { subtype: 'medicine', medicine_name: '益生菌', medicine_dosage: null } },
    });
  });

  it('拒绝越界或非数值体温、空药名与未来时间', () => {
    for (const badTemp of ['', '33.9', '43.1', '36.6℃']) {
      const res = validateAndBuildHealthSubmission(
        { subtype: 'temperature', temperatureText: badTemp, medicineName: '', medicineDosage: '' },
        ctx,
      );
      expect(res.ok).toBe(false);
    }

    expect(
      validateAndBuildHealthSubmission(
        { subtype: 'medicine', temperatureText: '36.6', medicineName: '  ', medicineDosage: '1 粒' },
        ctx,
      ),
    ).toEqual({ ok: false, error: '请填写药品或营养剂名称' });

    expect(
      validateAndBuildHealthSubmission(
        { subtype: 'temperature', temperatureText: '36.6', medicineName: '', medicineDosage: '' },
        { ...ctx, timeStr: '15:06' },
      ),
    ).toEqual({ ok: false, error: '记录时间不能晚于当前时间' });
  });
});
