# -*- coding: utf-8 -*-
"""
数据质量报告生成器
分析 gaokao-data.json 中所有字段的完整性、置信度分布、缺失情况
"""
import json, sys, os

sys.stdout.reconfigure(encoding='utf-8', errors='replace')

JSON_PATH = os.path.join(os.path.dirname(__file__), 'data', 'gaokao-data.json')

with open(JSON_PATH, 'r', encoding='utf-8') as f:
    data = json.load(f)

# 字段定义
FIELDS = [
    ('examCount', '高考报名人数(万)'),
    ('agePopulation', '同年龄段人口(万)'),
    ('universityAdmitted', '大学录取人数(万) [本专科]'),
    ('undergraduateAdmitted', '本科录取人数(万)'),
    ('participationRate', '高考参与率'),
    ('totalAdmissionRate', '总录取率'),
    ('undergraduateRate', '本科上线率'),
    ('ageUniversityRate', '适龄人口大学升学率'),
    ('ageUndergraduateRate', '适龄人口本科上线率'),
    ('difficultyIndex', '综合难度指数'),
    ('examYoY', '考生同比增速'),
]

HIST_YEARS = list(range(2014, 2027))  # 2014-2026

def analyze_scope(records, label, years_range):
    """分析一组记录的字段完整性"""
    total_years = len(years_range)
    print(f"\n{'='*70}")
    print(f"  {label} (年份范围: {years_range[0]}-{years_range[-1]}, 共{total_years}年)")
    print(f"{'='*70}")
    print(f"{'字段名称':<28} {'完整':>4} {'缺失':>4} {'完整率':>7} {'官方':>4} {'估算':>4} {'插补':>4} {'预测':>4}")
    print(f"{'-'*28} {'----':>4} {'----':>4} {'------':>7} {'----':>4} {'----':>4} {'----':>4} {'----':>4}")
    
    for field_key, field_label in FIELDS:
        filled = 0
        missing = 0
        conf_dist = {'官方': 0, '估算': 0, '线性插补': 0, '预测': 0}
        
        for rec in records:
            y = rec['year']
            if y not in years_range:
                continue
            val = rec.get(field_key)
            if val is not None:
                filled += 1
                c = rec.get('confidence', '官方')
                conf_dist[c] = conf_dist.get(c, 0) + 1
            else:
                missing += 1
        
        rate = f"{filled/total_years*100:.0f}%" if total_years > 0 else "N/A"
        print(f"  {field_label:<26} {filled:>4} {missing:>4} {rate:>7} {conf_dist.get('官方',0):>4} {conf_dist.get('估算',0):>4} {conf_dist.get('线性插补',0):>4} {conf_dist.get('预测',0):>4}")

# ── 1. 全国数据质量 ──
national = data['national']
analyze_scope(national, '全国数据', HIST_YEARS)

# ── 2. 省级数据质量 (汇总31省) ──
provinces = data['provinces']
all_prov_records = []
for p in provinces:
    for rec in p['data']:
        all_prov_records.append(rec)

# 省级 2014-2025
prov_hist = [r for r in all_prov_records if r['year'] in HIST_YEARS]
total_prov_hist = len(HIST_YEARS) * len(provinces)

print(f"\n{'='*70}")
print(f"  省级数据汇总 (31省 × 13年 = {total_prov_hist}条, 2014-2026)")
print(f"{'='*70}")
print(f"{'字段名称':<28} {'完整':>5} {'缺失':>5} {'完整率':>7} {'官方':>5} {'估算':>5} {'插补':>5} {'预测':>5}")
print(f"{'-'*28} {'-----':>5} {'-----':>5} {'------':>7} {'-----':>5} {'-----':>5} {'-----':>5} {'-----':>5}")

for field_key, field_label in FIELDS:
    filled = 0
    missing = 0
    conf_dist = {'官方': 0, '估算': 0, '线性插补': 0, '预测': 0}
    
    for rec in prov_hist:
        val = rec.get(field_key)
        if val is not None:
            filled += 1
            c = rec.get('confidence', '官方')
            conf_dist[c] = conf_dist.get(c, 0) + 1
        else:
            missing += 1
    
    rate = f"{filled/total_prov_hist*100:.1f}%" if total_prov_hist > 0 else "N/A"
    print(f"  {field_label:<26} {filled:>5} {missing:>5} {rate:>7} {conf_dist.get('官方',0):>5} {conf_dist.get('估算',0):>5} {conf_dist.get('线性插补',0):>5} {conf_dist.get('预测',0):>5}")

# ── 3. 按年份统计省级完整性 ──
print(f"\n{'='*70}")
print(f"  省级各年份数据完整性 (字段覆盖率)")
print(f"{'='*70}")
print(f"{'年份':<6}", end='')
for _, fl in FIELDS[:6]:  # 前6个核心字段
    short = fl.replace('(万)', '').replace('同年龄段', '').replace('大学录取', '录取')
    print(f" {short[:6]:>8}", end='')
print()

for y in HIST_YEARS:
    print(f"{y:<6}", end='')
    year_recs = [r for r in all_prov_records if r['year'] == y]
    total = len(year_recs)
    for field_key, _ in FIELDS[:6]:
        filled = sum(1 for r in year_recs if r.get(field_key) is not None)
        pct = f"{filled/total*100:.0f}%" if total > 0 else "N/A"
        print(f" {pct:>8}", end='')
    print()

# ── 4. 逐省数据缺失概况 ──
print(f"\n{'='*70}")
print(f"  各省数据缺失概况 (2014-2026, 核心字段)")
print(f"{'='*70}")
CORE_FIELDS = ['examCount', 'totalAdmissionRate', 'undergraduateRate', 'universityAdmitted', 'ageUndergraduateRate', 'difficultyIndex']
CORE_LABELS = {'examCount': '报名', 'totalAdmissionRate': '总录取率', 'undergraduateRate': '本科率', 
               'universityAdmitted': '录取人数', 'ageUndergraduateRate': '适龄本科率', 'difficultyIndex': '难度指数'}

print(f"{'省份':<8}", end='')
for fk in CORE_FIELDS:
    print(f" {CORE_LABELS[fk]:>8}", end='')
print(f" {'置信度':>8}")
print(f"{'-'*8}", end='')
for _ in CORE_FIELDS:
    print(f" {'--------':>8}", end='')
print(f" {'--------':>8}")

for p in provinces:
    print(f"{p['name']:<8}", end='')
    hist = [r for r in p['data'] if r['year'] in HIST_YEARS]
    conf_summary = {}
    for r in hist:
        c = r.get('confidence', '官方')
        conf_summary[c] = conf_summary.get(c, 0) + 1
    
    for fk in CORE_FIELDS:
        filled = sum(1 for r in hist if r.get(fk) is not None)
        total = len(hist)
        pct = f"{filled}/{total}"
        print(f" {pct:>8}", end='')
    
    # 主要置信度
    main_conf = max(conf_summary.items(), key=lambda x: x[1]) if conf_summary else ('未知', 0)
    print(f" {main_conf[0]}({main_conf[1]})")

# ── 5. 数据来源统计 ──
print(f"\n{'='*70}")
print(f"  数据来源(source)统计 (省级, 2014-2026)")
print(f"{'='*70}")
source_count = {}
for rec in prov_hist:
    src = rec.get('source') or '(无标注)'
    # 截断过长的
    if len(src) > 40:
        src = src[:37] + '...'
    source_count[src] = source_count.get(src, 0) + 1

for src, cnt in sorted(source_count.items(), key=lambda x: -x[1])[:15]:
    print(f"  [{cnt:>4}条] {src}")

# ── 6. 综合难度指数统计 ──
print(f"\n{'='*70}")
print(f"  综合难度指数分布 (2014-2026)")
print(f"{'='*70}")
for y in [2014, 2017, 2020, 2023, 2026]:
    nat = [r for r in national if r['year'] == y]
    if nat:
        d = nat[0].get('difficultyIndex')
        ur = nat[0].get('undergraduateRate')
        pr = nat[0].get('participationRate')
        print(f"  {y}年: 难度={d}, 本科上线率={ur}, 参与率={pr}")
    
    # 省级极值
    year_prov = [r for r in all_prov_records if r['year'] == y and r.get('difficultyIndex') is not None]
    if year_prov:
        hardest = max(year_prov, key=lambda r: r['difficultyIndex'])
        easiest = min(year_prov, key=lambda r: r['difficultyIndex'])
        # 需要找省份名
        for p in provinces:
            for r in p['data']:
                if r is hardest:
                    print(f"    最难: {p['name']} ({r['difficultyIndex']})")
                if r is easiest:
                    print(f"    最易: {p['name']} ({r['difficultyIndex']})")

print(f"\n{'='*70}")
print(f"  报告生成完毕")
print(f"{'='*70}")
