# -*- coding: utf-8 -*-
"""
重建 gaokao-data.json
数据源:
  1. 期末项目高考数据可视化分析/高考数据_清洗后.csv (各省 2017-2025)
  2. 期末项目高考数据可视化分析/各省出生人口_2000_2012.csv (出生人口，含2008-2012年)
  3. 教育部官方公布的全国报名人数
  4. 教育部全国教育事业发展统计公报 (2021-2024年录取数据)
"""
import csv, json, os, sys, datetime

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
# ⚠️ 请修改为你的本地路径，例如：VIZ_ROOT = r'C:\Users\你的用户名\项目路径'
VIZ_ROOT = r'd:\my work\大二下\数据可视化'

# ── 路径 ──
REF_CSV = os.path.join(VIZ_ROOT, '期末项目高考数据可视化分析', '高考数据_清洗后.csv')
BIRTH_CSV = os.path.join(VIZ_ROOT, '期末项目高考数据可视化分析', '各省出生人口_2000_2012.csv')
CUR_JSON = os.path.join(SCRIPT_DIR, 'data', 'gaokao-data.json')
OUT_JSON = os.path.join(SCRIPT_DIR, 'data', 'gaokao-data.json')

# ── 教育部官方全国报名人数 (万) ──
NATIONAL_EXAM_COUNT = {
    2014: 939, 2015: 942, 2016: 940,
    2017: 940, 2018: 975, 2019: 1031,
    2020: 1071, 2021: 1078, 2022: 1193,
    2023: 1291, 2024: 1342, 2025: 1335,
    2026: 1290,  # 教育部2026年6月3日发布: 较2025年减少45万
}
# 全国本科录取人数 (万) — 教育部统计公报
# 含普通本科 + 职业本科（来源：全国年度录取人数CSV，中国教育在线/教育部）
NATIONAL_UNDERGRAD = {
    2014: 383,    # CSV: 383万 (录取率40.79%)
    2015: 389,    # CSV: 389万 (录取率41.30%)
    2016: 405,    # CSV: 405万 (录取率43.09%)
    2017: 410.75, # CSV: 410.75万 (录取率43.70%)
    2018: 422.16, # CSV: 422.16万 (录取率43.30%)
    2019: 431.29, # CSV: 431.29万 (录取率41.83%)
    2020: 443.12, # CSV: 443.12万 (录取率41.37%)
    2021: 444.6,  # CSV: 444.6万 (录取率41.24%)
    2022: 478,    # CSV: 约478万 (录取率约40%, 本科招生人数未明确列出)
    2023: 478.16, # CSV: 478.16万 (录取率37.03%)
    2024: 489.97, # CSV: 489.97万 (录取率36.51%, 普通本科未含职业本科)
    2025: 497,    # CSV: 约480-514万, 取中值497万
    2026: 520,    # CSV: 约520万 (本科招生计划)
}
# ── 全国本科上线率 (百分比) — 基于全国本科录取人数计算录取率 * 1.25系数估算上线率 ──
# 本科上线率通常比录取率高 10-25% (上线不一定录取)
NATIONAL_UNDERGRAD_PASS_RATE = {}
for _y in range(2014, 2027):
    _exam = NATIONAL_EXAM_COUNT.get(_y)
    _ug = NATIONAL_UNDERGRAD.get(_y)
    if _exam and _ug:
        # 录取率 * 1.25 ≈ 上线率
        NATIONAL_UNDERGRAD_PASS_RATE[_y] = round(_ug / _exam * 100 * 1.25, 2)
# 全国本专科录取人数 (万) — 来源: 全国年度录取人数CSV (中国教育在线/教育部)
NATIONAL_ADMITTED = {
    2014: 721.4,    # CSV: 录取率76.83%
    2015: 737.85,   # CSV: 录取率78.33%
    2016: 748.61,   # CSV: 录取率79.64%
    2017: 761.5,    # CSV: 录取率81.01%
    2018: 790.99,   # CSV: 录取率81.13%
    2019: 914.9,    # CSV: 录取率88.74%
    2020: 967.45,   # CSV: 录取率90.33%
    2021: 1001.32,  # CSV: 录取率92.89%
    2022: 1014.5,   # CSV: 录取率85.04%
    2023: 1042.22,  # CSV: 录取率80.73%
    2024: 1068.9,   # CSV: 录取率79.65%
    2025: 1080,     # CSV: 约1080万 (录取率约80.9%)
    2026: 1092,     # CSV: 约1092万 (录取率约84.5%, 含计划)
}
# ── 各省 2014-2016 高考报名人数 (万) — 来源: 新浪教育/中国教育在线/各省考试院 ──
PROVINCE_EXAM_2014_2016 = {
    '河南':   {2014: 72.4,  2015: 77.2,  2016: 82},
    '广东':   {2014: 75.6,  2015: 75.4,  2016: 73.3},
    '四川':   {2014: 57.17, 2015: 57.13, 2016: 57.13},
    '河北':   {2014: 41.82, 2015: 40.48, 2016: 42.31},
    '安徽':   {2014: 52.7,  2015: 54.6,  2016: 50.99},
    '湖南':   {2014: 37.8,  2015: 38.99, 2016: 40.16},
    '山东':   {2014: 55.8,  2015: 69.61, 2016: 60.2},
    '广西':   {2014: 31.5,  2015: 31,    2016: 33},
    '贵州':   {2014: 29.27, 2015: 33.05, 2016: 37.38},
    '江西':   {2014: 32.59, 2015: 35.46, 2016: 36.06},
    '湖北':   {2014: 40.27, 2015: 36.84, 2016: 36.14},
    '江苏':   {2014: 42.57, 2015: 39.29, 2016: 36.04},
    '山西':   {2014: 34.16, 2015: 34.22, 2016: 33.9},
    '云南':   {2014: 25.59, 2015: 27.21, 2016: 28},
    '陕西':   {2014: 35.3,  2015: 34.4,  2016: 32.8},
    '浙江':   {2014: 30.86, 2015: 31.79, 2016: 30.74},
    '重庆':   {2014: 25.06, 2015: 25.54, 2016: 24.88},
    '辽宁':   {2014: 23.9,  2015: 22.51, 2016: 21.82},
    '甘肃':   {2014: 29.7,  2015: 30.38, 2016: 29.6},
    '黑龙江': {2014: 20.4,  2015: 19.8,  2016: 19.7},
    '福建':   {2014: 25.5,  2015: 18.93, 2016: 17.5},
    '内蒙古': {2014: 18.8,  2015: 18.4,  2016: 20.11},
    '新疆':   {2014: 16.26, 2015: 16.05, 2016: 16.61},
    '吉林':   {2014: 16.02, 2015: 13.76, 2016: 14.85},
    '宁夏':   {2014: 6.4,   2015: 6.7,   2016: 6.9},
    '海南':   {2014: 6.1,   2015: 6.2,   2016: 6.04},
    '北京':   {2014: 7.05,  2015: 6.8,   2016: 6.12},
    '青海':   {2014: 3.97,  2015: 4.2,   2016: 4.5},
    '天津':   {2014: 6.0,   2015: 6.1,   2016: 6.0},
    '上海':   {2014: 5.2,   2015: 5.1,   2016: 5.1},
    '西藏':   {2014: 1.96,  2015: 2.1,   2016: 2.4},
}
# ── 各省 2015 本专科总录取率 (%) — 来源: 新浪教育/各省教育厅/教育部 ──
PROVINCE_TOTAL_RATE_2015 = {
    '北京': 83, '上海': 88, '天津': 82, '浙江': 87.1, '江苏': 81,
    '山东': 79, '辽宁': 85, '海南': 84, '福建': 83, '宁夏': 78,
    '陕西': 80, '吉林': 80, '内蒙古': 77, '黑龙江': 80, '重庆': 82,
    '湖北': 85.4, '湖南': 85.4, '安徽': 80, '江西': 78, '河北': 81.7,
    '河南': 81.7, '山西': 76, '广东': 78, '广西': 78, '四川': 87,
    '贵州': 80, '云南': 80, '甘肃': 76, '新疆': 77, '青海': 78,
    '西藏': 70.3,
}
# 全国出生人口 (18年前, 万) — 国家统计局
NATIONAL_BIRTH = {
    1996: 2057, 1997: 2028, 1998: 1934,
    1999: 1827, 2000: 1771, 2001: 1702,
    2002: 1647, 2003: 1599, 2004: 1593,
    2005: 1617, 2006: 1584, 2007: 1594,
    2008: 1608, 2009: 1587, 2010: 1592,
    2011: 1604, 2012: 1635,
}

def safe_float(v):
    try:
        if v is None: return None
        s = str(v).strip()
        return round(float(s), 2) if s else None
    except:
        return None

# ── 1. 读取参考 CSV ──
def read_ref_csv():
    """返回 {省份: {年份: {r, rr, b, br, t, tr, bc, ugc, p, pb, pt, src, note}}}"""
    data = {}
    with open(REF_CSV, 'r', encoding='utf-8-sig') as f:
        reader = csv.DictReader(f)
        for row in reader:
            prov = row['省份'].strip()
            year = int(row['年份'].strip())
            if prov not in data:
                data[prov] = {}
            data[prov][year] = {
                'r': safe_float(row.get('高考报名人数(万)', '')),
                'rr': row.get('高考报名人数_可信度', '').strip() or None,
                'b': safe_float(row.get('本科上线率(%)', '')),
                'br': row.get('本科上线率(%)_可信度', '').strip() or None,
                't': safe_float(row.get('本专科录取率(%)', '')),
                'tr': row.get('本专科录取率(%)_可信度', '').strip() or None,
                'bc': safe_float(row.get('本专科录取人数(万)', '')),    # 本专科总录取人数
                'ugc': safe_float(row.get('本科录取人数(万)', '')),     # 本科录取人数
                'p': safe_float(row.get('同年龄段人口数(万)', '')),
                'pb': safe_float(row.get('同年龄段本科录取率(%)', '')),
                'pt': safe_float(row.get('同年龄段大学录取率(%)', '')),
                'src': row.get('数据来源', '').strip() or None,
                'note': row.get('备注', '').strip() or None,
            }
    return data

# ── 2. 读取出生人口 ──
def read_birth_csv():
    """返回 {省份: {年份: 人口万}}"""
    data = {}
    with open(BIRTH_CSV, 'r', encoding='utf-8-sig') as f:
        reader = csv.DictReader(f)
        for row in reader:
            prov = row['省份'].strip()
            year = int(row['出生年份'].strip())
            pop = safe_float(row.get('出生人口(万人)', ''))
            if prov not in data:
                data[prov] = {}
            data[prov][year] = pop
    return data

# ── 3. 读取当前 JSON 的省份元数据 ──
def read_current_meta():
    data = json.load(open(CUR_JSON, 'r', encoding='utf-8'))
    meta = {}
    for p in data['provinces']:
        meta[p['name']] = {
            'region': p.get('region', ''),
            'reformBatch': p.get('reformBatch', ''),
            'reformYear': p.get('reformYear'),
            'center': p.get('center', []),
        }
    # 修正新高考改革年份（根据教育部官方公布时间）
    # 第一批(2017): 上海、浙江
    # 第二批(2020): 北京、天津、山东、海南
    # 第三批(2021): 河北、辽宁、江苏、福建、湖北、湖南、广东、重庆
    # 第四批(2024): 黑龙江、甘肃、吉林、安徽、江西、贵州、广西
    # 第五批(2025): 山西、内蒙古、河南、四川、云南、陕西、青海、宁夏
    # 未改革: 西藏、新疆
    REFORM_YEAR_OVERRIDE = {
        '上海': 2017, '浙江': 2017,
        '北京': 2020, '天津': 2020, '山东': 2020, '海南': 2020,
        '河北': 2021, '辽宁': 2021, '江苏': 2021, '福建': 2021,
        '湖北': 2021, '湖南': 2021, '广东': 2021, '重庆': 2021,
        '黑龙江': 2024, '甘肃': 2024, '吉林': 2024, '安徽': 2024,
        '江西': 2024, '贵州': 2024, '广西': 2024,
        '山西': 2025, '内蒙古': 2025, '河南': 2025, '四川': 2025,
        '云南': 2025, '陕西': 2025, '青海': 2025, '宁夏': 2025,
    }
    for prov, year in REFORM_YEAR_OVERRIDE.items():
        if prov in meta:
            meta[prov]['reformYear'] = year
    # 未改革省份设为None
    for prov in ['西藏', '新疆']:
        if prov in meta:
            meta[prov]['reformYear'] = None
    return meta

# ── 4. 线性插值/外推 ──
def linear_interp(vals, years):
    """对已知年份的值之间做线性插值, 外推用最近两个点"""
    known = [(y, v) for y, v in zip(years, vals) if v is not None]
    if not known:
        return [None] * len(years)
    result = []
    for i, y in enumerate(years):
        if vals[i] is not None:
            result.append(vals[i])
            continue
        # 找前后最近已知点
        before = [k for k in known if k[0] <= y]
        after = [k for k in known if k[0] >= y]
        if before and after and before[-1][0] != after[0][0]:
            y0, v0 = before[-1]
            y1, v1 = after[0]
            t = (y - y0) / (y1 - y0)
            result.append(round(v0 + t * (v1 - v0), 2))
        elif len(known) >= 2:
            y0, v0 = known[0]
            y1, v1 = known[1]
            slope = (v1 - v0) / (y1 - y0) if y1 != y0 else 0
            result.append(round(max(0, v0 + slope * (y - y0)), 2))
        elif len(known) == 1:
            result.append(known[0][1])
        else:
            result.append(None)
    return result

def extrapolate_linear(last_vals, last_years, target_years):
    """基于最后N个已知点做线性回归外推"""
    if len(last_vals) < 2:
        return [round(last_vals[0] * 1.02, 2)] * len(target_years) if last_vals else [None] * len(target_years)
    n = min(4, len(last_vals))
    xs = last_years[-n:]
    ys = last_vals[-n:]
    # 简单线性回归
    x_mean = sum(xs) / n
    y_mean = sum(ys) / n
    num = sum((x - x_mean) * (y - y_mean) for x, y in zip(xs, ys))
    den = sum((x - x_mean) ** 2 for x in xs)
    slope = num / den if den else 0
    intercept = y_mean - slope * x_mean
    result = []
    for y in target_years:
        val = slope * y + intercept
        result.append(round(max(0, val), 2))
    return result

# ── 5. 构建输出 ──
def build():
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    print("读取参考数据...")
    ref = read_ref_csv()
    birth = read_birth_csv()
    meta = read_current_meta()

    ALL_YEARS = list(range(2014, 2031))  # 2014-2030
    HIST_YEARS = list(range(2014, 2027)) # 2014-2026 (含2026官方数据)
    PRED_YEARS = list(range(2027, 2031)) # 2027-2030

    provinces_out = []

    for prov_name in sorted(meta.keys()):
        pm = meta[prov_name]
        ref_data = ref.get(prov_name, {})
        birth_data = birth.get(prov_name, {})

        # 构建每年数据
        yearly = []
        # 先从参考CSV提取已知年份 (2017-2025)
        known_exam = {}
        known_undergrad_rate = {}
        known_total_rate = {}
        known_undergrad_count = {}
        known_total_count = {}
        known_age_pop = {}
        known_age_undergrad = {}
        known_age_total = {}
        known_sources = {}
        known_confidence = {}

        for y in range(2017, 2026):
            rd = ref_data.get(y, {})
            if rd.get('r') is not None:
                known_exam[y] = rd['r']
                known_confidence[y] = rd.get('rr', '官方')
                known_sources[y] = rd.get('src')
            if rd.get('b') is not None:
                known_undergrad_rate[y] = rd['b']
            if rd.get('t') is not None:
                known_total_rate[y] = rd['t']
            if rd.get('bc') is not None:
                known_total_count[y] = rd['bc']   # 本专科总录取人数
            if rd.get('ugc') is not None:
                known_undergrad_count[y] = rd['ugc']  # 本科录取人数
            if rd.get('p') is not None:
                known_age_pop[y] = rd['p']
            if rd.get('pb') is not None:
                known_age_undergrad[y] = rd['pb']  # 同年龄段本科录取率
            if rd.get('pt') is not None:
                known_age_total[y] = rd['pt']      # 同年龄段大学录取率

        # ── 2023 官方本科上线率注入（在偏差系数计算前生效）──
        # 来源: 各省教育考试院2023年本科上线统计
        OFFICIAL_UNDERGRAD_RATE_2023 = {
            '广东': 47.58, '福建': 53.94, '河北': 41.29, '江苏': 51.08,
            '湖南': 47.49, '湖北': 35.61, '山东': 42.88, '浙江': 44.98,
            '重庆': 62.99, '辽宁': 72.08, '海南': 56.82, '安徽': 44.17,
            '云南': 41.61, '山西': 40.89, '黑龙江': 57.18, '吉林': 67.69,
            '四川': 43.91, '贵州': 52.03, '广西': 45.07, '河南': 46.60,
            '江西': 34.18, '陕西': 69.21, '甘肃': 56.21, '宁夏': 50.48,
            '内蒙古': 48.21, '青海': 52.84, '北京': 73.01, '天津': 64.40,
            '上海': 75.61,
        }
        if prov_name in OFFICIAL_UNDERGRAD_RATE_2023:
            known_undergrad_rate[2023] = OFFICIAL_UNDERGRAD_RATE_2023[prov_name]
            known_confidence[2023] = '官方'
            known_sources[2023] = '各省教育官方数据'

        # ── 2023 各省考生数官方数据注入 ──
        # 来源: 2023各省高考人数.csv
        OFFICIAL_EXAM_2023 = {
            '河南': 131, '四川': 80, '广东': 73.7, '山东': 98, '湖南': 68.4,
            '安徽': 64.7, '河北': 61.54, '江西': 54, '湖北': 50.1, '贵州': 49.1,
            '广西': 46, '江苏': 44.5, '云南': 39.93, '浙江': 39.09, '陕西': 33.68,
            '山西': 29.2, '甘肃': 24.78, '新疆': 22.69, '福建': 22, '内蒙古': 21.1672,
            '辽宁': 19.6, '重庆': 19.4, '黑龙江': 19.1, '宁夏': 7.1, '海南': 7,
            '天津': 6.9, '北京': 5.8, '青海': 5.11, '吉林': 4.4, '西藏': 3.3,
            '上海': 5.4,
        }
        if prov_name in OFFICIAL_EXAM_2023:
            known_exam[2023] = OFFICIAL_EXAM_2023[prov_name]
            known_confidence.setdefault(2023, '官方')  # 不覆盖已有的'官方'设置
            known_sources.setdefault(2023, '各省教育官方数据')

        # ── 2017-2021 各省官方本科录取率注入 ──
        # 来源: 2017-2021各省考生数+本科.csv (各省考试院/阳光高考网/中国教育在线)
        # 仅包含明确标注为"本科录取率"的数据，排除"一本率"/"上线率"/"约XX"估算值
        OFFICIAL_UNDERGRAD_RATE_2017_2021 = {
            '北京':   {2017: 66.87, 2019: 68.91, 2021: 55.12},
            '天津':   {2019: 79.43, 2021: 73.13},
            '上海':   {2017: 72.07, 2021: 66.46},
            '重庆':   {2017: 46.47, 2019: 44.95, 2020: 42.44, 2021: 42.21},
            '四川':   {2020: 39.3, 2021: 30.88},
            '河南':   {2019: 35.23},
            '广东':   {2017: 39.9, 2021: 51.28},
            '山东':   {2017: 48.4, 2018: 45.96, 2021: 43.08},
            '江苏':   {2017: 61.56, 2019: 59.82, 2021: 59.22},
            '河北':   {2017: 51.99, 2018: 49.0, 2019: 45.0, 2020: 41.33},
            '湖南':   {2017: 42.53, 2020: 36.0, 2021: 31.61},
            '安徽':   {2019: 43.1, 2020: 42.6, 2021: 41.99},
            '江西':   {2017: 38.37, 2020: 35.0, 2021: 36.27},
            '山西':   {2017: 44.42, 2018: 49.85, 2021: 37.0},
            '陕西':   {2017: 47.8, 2021: 22.15},
            '福建':   {2017: 52.33, 2018: 62.25, 2019: 62.18, 2020: 64.56, 2021: 66.82},
            '甘肃':   {2017: 39.54, 2019: 44.27, 2020: 45.24, 2021: 48.60},
            '内蒙古': {2017: 48.62, 2019: 47.9, 2020: 48.39, 2021: 51.26},
            '新疆':   {2017: 43.90, 2018: 41.39, 2019: 37.74, 2020: 35.49, 2021: 34.55},
            '云南':   {2017: 46.13, 2019: 43.31, 2020: 45.75},
            '黑龙江': {2019: 56.54},
            '海南':   {2017: 54.80, 2018: 59.15, 2021: 71.67},
            '吉林':   {2017: 62.03, 2019: 53.0},
            '辽宁':   {2021: 55.95},
            '西藏':   {2020: 39.42},
            '宁夏':   {2017: 21.88, 2018: 43.43},
            '青海':   {2018: 53.28, 2019: 32.77},
        }
        if prov_name in OFFICIAL_UNDERGRAD_RATE_2017_2021:
            for _y, _rate in OFFICIAL_UNDERGRAD_RATE_2017_2021[prov_name].items():
                known_undergrad_rate[_y] = _rate  # 始终覆盖为官方数据
                known_confidence[_y] = '官方'
                known_sources[_y] = '各省教育考试院/阳光高考网'

        # 估算本科上线率: 基于2023实际数据计算省份偏差系数，应用到其他年份
        # 本科上线率CSV仅在2023-2024有数据，其他年份需估算
        prov_ug_ratio = None
        if 2023 in known_undergrad_rate and 2023 in NATIONAL_UNDERGRAD_PASS_RATE:
            nat_2023 = NATIONAL_UNDERGRAD_PASS_RATE[2023]
            if nat_2023 and nat_2023 > 0:
                prov_ug_ratio = known_undergrad_rate[2023] / nat_2023
        for y in range(2014, 2026):
            if y not in known_undergrad_rate and y in NATIONAL_UNDERGRAD_PASS_RATE and prov_ug_ratio:
                estimated = round(NATIONAL_UNDERGRAD_PASS_RATE[y] * prov_ug_ratio, 2)
                # 上限100%，下限10%
                estimated = min(95.0, max(10.0, estimated))
                known_undergrad_rate[y] = estimated
                known_confidence[y] = '估算'  # 该年原本无数据，现用全国基准估算
                known_sources[y] = known_sources.get(y) or '基于全国本科上线率+省份偏差系数估算'

        # 估算本专科录取率 (2017-2025): 基于2015省份数据 + 全国趋势
        # 采用“加法溢价+封顶”法：省份溢价 = 省份2015录取率 - 全国2015录取率，
        # 溢价上限10个百分点，确保高基准省份不会被乘数效应放大到不合理的值
        NAT_TOTAL_RATE = {2014: 76.83, 2015: 78.33, 2016: 79.64, 2017: 81.01, 2018: 81.13,
                          2019: 88.74, 2020: 90.33, 2021: 92.89, 2022: 85.04, 2023: 80.73, 2024: 79.65, 2025: 80.9}
        base_2015 = NAT_TOTAL_RATE[2015]  # 74.3
        prov_base_rate = PROVINCE_TOTAL_RATE_2015.get(prov_name)
        if prov_base_rate:
            prov_premium = max(-10.0, min(10.0, prov_base_rate - base_2015))  # 溢价限制在±10
            for y in range(2017, 2026):
                if y not in known_total_rate and y in NAT_TOTAL_RATE:
                    est_tr = round(NAT_TOTAL_RATE[y] + prov_premium, 1)
                    est_tr = min(95.0, max(60.0, est_tr))  # 绝对上限95%
                    known_total_rate[y] = est_tr
                    # 仅在该年原本无总录取率数据时标记为估算，不覆盖已有的'官方'标记
                    if known_confidence.get(y) != '官方':
                        known_confidence[y] = '估算'
                    known_sources[y] = known_sources.get(y) or '基于2015省份录取率+全国趋势(加法溢价法)估算'

        # 估算本专科录取人数: 从总录取率 × 报名人数计算
        for y in range(2014, 2026):
            if y not in known_total_count and y in known_total_rate and y in known_exam:
                known_total_count[y] = round(known_exam[y] * known_total_rate[y] / 100, 2)
                # 保持当前置信度不变，由source字段说明数据来源
                known_sources[y] = known_sources.get(y) or '由录取率×报名人数计算'

        # 2014-2016: 使用官方采集数据替换线性插补
        for y in range(2014, 2017):
            prov_exam = PROVINCE_EXAM_2014_2016.get(prov_name, {})
            if y in prov_exam:
                known_exam[y] = prov_exam[y]
                known_confidence[y] = '官方'
                known_sources[y] = '新浪教育/中国教育在线/各省考试院'
            else:
                # fallback: 线性回推
                ex_years = sorted(known_exam.keys())[:4]
                ex_vals = [known_exam[yy] for yy in ex_years]
                if len(ex_years) >= 2:
                    y0, v0 = ex_years[0], ex_vals[0]
                    y1, v1 = ex_years[1], ex_vals[1]
                    slope = (v1 - v0) / (y1 - y0) if y1 != y0 else 0
                    val = max(0.5, round(v0 + slope * (y - y0), 2))
                    known_exam[y] = val
                    known_confidence[y] = '线性插补'
                    known_sources[y] = '基于2017-2020数据回推'

            # 2015 录取率: 使用官方数据
            if y == 2015 and prov_name in PROVINCE_TOTAL_RATE_2015:
                known_total_rate[y] = PROVINCE_TOTAL_RATE_2015[prov_name]
                known_confidence[y] = '官方'
                known_sources[y] = known_sources.get(y, '') + '/各省教育厅'
            # 2014, 2016 录取率: 基于2015数据+全国趋势(加法溢价法)
            # 全国: 2014=74.3%, 2015=74.3%, 2016=75%
            elif y == 2014 and prov_name in PROVINCE_TOTAL_RATE_2015:
                premium = max(-10.0, min(10.0, PROVINCE_TOTAL_RATE_2015[prov_name] - base_2015))
                est = round(NAT_TOTAL_RATE.get(2014, 74.3) + premium, 1)
                known_total_rate[y] = min(95.0, max(60.0, est))
                known_confidence.setdefault(y, '估算')
                known_sources[y] = known_sources.get(y, '') or '基于2015录取率+全国趋势(加法溢价法)估算'
            elif y == 2016 and prov_name in PROVINCE_TOTAL_RATE_2015:
                premium = max(-10.0, min(10.0, PROVINCE_TOTAL_RATE_2015[prov_name] - base_2015))
                est = round(NAT_TOTAL_RATE.get(2016, 75.0) + premium, 1)
                known_total_rate[y] = min(95.0, max(60.0, est))
                known_confidence.setdefault(y, '估算')
                known_sources[y] = known_sources.get(y, '') or '基于2015录取率+全国趋势(加法溢价法)估算'

            # 出生人口 → agePopulation (18年前出生)
            birth_year = y - 18
            if birth_year in birth_data:
                known_age_pop[y] = birth_data[birth_year]

        # 出生人口补 agePopulation (2017-2025)
        for y in range(2017, 2026):
            birth_year = y - 18
            if birth_year in birth_data and y not in known_age_pop:
                known_age_pop[y] = birth_data[birth_year]

        # 2026年省级估算 (全国已发布官方数据，省份尚未全部发布)
        # 使用全国官方报名人数1290万 + 省份近年占比来估算
        if 2026 not in known_exam and 2026 in NATIONAL_EXAM_COUNT:
            nat_2026 = NATIONAL_EXAM_COUNT[2026]  # 1290万
            # 计算该省最近3年(2023-2025)在全国的占比
            recent_ratios = []
            for ry in [2023, 2024, 2025]:
                if ry in known_exam and ry in NATIONAL_EXAM_COUNT and NATIONAL_EXAM_COUNT[ry]:
                    recent_ratios.append(known_exam[ry] / NATIONAL_EXAM_COUNT[ry])
            if recent_ratios:
                avg_ratio = sum(recent_ratios) / len(recent_ratios)
                known_exam[2026] = round(nat_2026 * avg_ratio, 2)
                known_confidence[2026] = '估算'
                known_sources[2026] = '基于全国官方数据+省份近年占比估算'
            else:
                # fallback: 线性外推
                ex_y = sorted([y for y in known_exam.keys() if y < 2026])[-3:]
                ex_v = [known_exam[yy] for yy in ex_y]
                vals = extrapolate_linear(ex_v, ex_y, [2026])
                known_exam[2026] = vals[0]
                known_confidence[2026] = '线性插补'
                known_sources[2026] = '基于2023-2025数据线性外推'

        # 2026 agePopulation
        birth_2026 = 2026 - 18  # 2008
        if birth_2026 in birth_data and 2026 not in known_age_pop:
            known_age_pop[2026] = birth_data[birth_2026]

        # 2026 本科上线率: 用省份偏差系数 + 全国基准
        if 2026 not in known_undergrad_rate and 2026 in NATIONAL_UNDERGRAD_PASS_RATE:
            if prov_ug_ratio:
                est = round(NATIONAL_UNDERGRAD_PASS_RATE[2026] * prov_ug_ratio, 2)
                est = min(95.0, max(10.0, est))
                known_undergrad_rate[2026] = est
                known_confidence.setdefault(2026, '估算')

        # 2026 总录取率: 用省份偏差系数 + 全国基准
        NAT_TOTAL_RATE_2026 = round(NATIONAL_ADMITTED.get(2026, NATIONAL_ADMITTED.get(2025, 1135)) / NATIONAL_EXAM_COUNT[2026] * 100, 1) if 2026 in NATIONAL_EXAM_COUNT else 85
        if 2026 not in known_total_rate and prov_base_rate:
            base_2015 = NAT_TOTAL_RATE[2015]
            prov_premium = max(-10.0, min(10.0, prov_base_rate - base_2015))
            est_tr = round(NAT_TOTAL_RATE_2026 + prov_premium, 1)
            est_tr = min(95.0, max(60.0, est_tr))
            known_total_rate[2026] = est_tr
            known_confidence.setdefault(2026, '估算')

        # ── 2026 各省考生数官方数据覆盖 ──
        # 来源: 2026各省考生数.csv (教育部/各省考试院/高考直通车)
        OFFICIAL_EXAM_2026 = {
            '广东': 78.22, '山东': 72, '河南': 136, '四川': 53.5, '湖南': 46.96,
            '河北': 75, '江西': 47.49, '湖北': 52.29, '江苏': 52.1, '安徽': 45.1,
            '浙江': 40, '贵州': 47, '云南': 37.79, '陕西': 31, '福建': 26.79,
            '山西': 26.23, '辽宁': 20, '甘肃': 21.87, '新疆': 23, '内蒙古': 15.4,
            '重庆': 20.9, '黑龙江': 18.4, '吉林': 12.3, '广西': 61, '海南': 7.8,
            '北京': 8.49, '上海': 6.67, '天津': 8.2, '宁夏': 6.6, '青海': 4.8,
            '西藏': 4.1,
        }
        if prov_name in OFFICIAL_EXAM_2026:
            known_exam[2026] = OFFICIAL_EXAM_2026[prov_name]
            known_confidence[2026] = '官方'
            known_sources[2026] = '各省教育官方数据/高考直通车'

        # ── 2014-2016 各省总录取率官方数据覆盖 ──
        # 来源: 2014-2016各省总录取率.csv (各省考试院/中国教育在线)
        OFFICIAL_TOTAL_RATE_2014_2016 = {
            '北京': {2014: 80, 2015: 83, 2016: 83},
            '天津': {2014: 86, 2015: 87, 2016: 90},
            '上海': {2014: 80, 2015: 88, 2016: 88},
            '重庆': {2014: 84.88, 2015: 85, 2016: 88.9},
            '四川': {2014: 75.2, 2015: 87, 2016: 87},
            '河南': {2014: 82.18, 2015: 81.7, 2016: 82},
            '广东': {2014: 80.2, 2015: 79, 2016: 79},
            '山东': {2014: 76, 2015: 79.41, 2016: 82.15},
            '江苏': {2014: 88.9, 2015: 88, 2016: 88},
            '浙江': {2014: 85.8, 2015: 87.1, 2016: 89.7},
            '河北': {2014: 87.16, 2015: 88.89, 2016: 91},
            '湖南': {2014: 86, 2015: 85.4, 2016: 85},
            '安徽': {2014: 84.4, 2015: 83.3, 2016: 84},
            '湖北': {2014: 83, 2015: 83, 2016: 83},
            '江西': {2014: 78.1, 2015: 78.82, 2016: 80},
            '山西': {2014: 75.8, 2015: 76, 2016: 76},
            '陕西': {2014: 77.6, 2015: 80, 2016: 80},
            '福建': {2014: 86.9, 2015: 87, 2016: 87},
            '辽宁': {2014: 92.2, 2015: 83.5, 2016: 83.5},
            '吉林': {2014: 90, 2015: 90, 2016: 90},
            '黑龙江': {2014: 80, 2015: 92.1, 2016: 92},
            '甘肃': {2014: 77, 2015: 78, 2016: 78},
            '内蒙古': {2014: 88, 2015: 88, 2016: 88},
            '新疆': {2014: 79.07, 2015: 81.43, 2016: 81.58},
            '贵州': {2014: 83.9, 2015: 80, 2016: 80},
            '云南': {2014: 88, 2015: 80, 2016: 80},
            '广西': {2014: 80, 2015: 78, 2016: 80},
            '海南': {2014: 90, 2015: 94.1, 2016: 94.96},
            '宁夏': {2014: 80, 2015: 81.3, 2016: 83.82},
            '青海': {2014: 86.6, 2015: 89.3, 2016: 89.3},
            '西藏': {2014: 75, 2015: 70.3, 2016: 75},
        }
        if prov_name in OFFICIAL_TOTAL_RATE_2014_2016:
            for _y in [2014, 2015, 2016]:
                if _y in OFFICIAL_TOTAL_RATE_2014_2016[prov_name]:
                    known_total_rate[_y] = OFFICIAL_TOTAL_RATE_2014_2016[prov_name][_y]
                    known_confidence[_y] = '官方'
                    known_sources.setdefault(_y, '各省教育官方数据/中国教育在线')

        # ── 2022/2024/2025 省级官方数据覆盖 ──
        # 来源: 各省教育考试院/教育官方数据
        # 2022: 7省实际录取数据 + 全31省考生数/本科率
        # 来源: 2022年各省考生数+本科率.csv (各省考试院/教育媒体)
        OFFICIAL_EXAM_2022 = {
            '北京': 5.4, '天津': 5.8, '河北': 75.32, '山西': 33.7,
            '内蒙古': 18.5, '辽宁': 24.5, '吉林': 12.5, '黑龙江': 18.3,
            '上海': 5, '江苏': 40.6, '浙江': 36, '安徽': 60.1,
            '福建': 21.8, '江西': 57.48, '山东': 65.7, '河南': 84,
            '湖北': 46, '湖南': 65.5, '广东': 70.2, '广西': 44,
            '海南': 6.3, '重庆': 18.4, '四川': 77, '贵州': 34.1,
            '云南': 29, '西藏': 3.2, '陕西': 25.8, '甘肃': 24.3248,
            '青海': 4.84, '宁夏': 6.56, '新疆': 21.85,
        }
        OFFICIAL_UNDERGRAD_RATE_2022 = {
            '北京': 62, '天津': 72, '河北': 44, '山西': 37,
            '内蒙古': 52, '辽宁': 50, '吉林': 45, '黑龙江': 42,
            '上海': 66, '江苏': 55, '浙江': 59, '安徽': 39,
            '福建': 46, '江西': 36, '山东': 44.02, '河南': 37,
            '湖北': 43, '湖南': 41, '广东': 40, '广西': 43.8,
            '海南': 45, '重庆': 39.8, '四川': 36, '贵州': 30,
            '云南': 32, '西藏': 42.5, '陕西': 40, '甘肃': 48.77,
            '青海': 45, '宁夏': 38, '新疆': 38,
        }
        # 注: 部分省份2022总录取人数包含春季高考，与夏季考生数口径不一致，故不使用
        OFFICIAL_EXAM_2024 = {
            '天津': 7.4, '北京': 6.8, '辽宁': 20.3, '上海': 5.8, '吉林': 13.2,
            '福建': 24.7, '江苏': 48.0, '黑龙江': 21.1, '青海': 5.9, '海南': 7.3,
            '内蒙古': 23.0, '浙江': 40.5, '山西': 35.4, '湖北': 52.0, '云南': 40.6,
            '重庆': 35.0, '陕西': 35.0, '河北': 88.0, '广西': 48.0, '宁夏': 8.2,
            '甘肃': 26.0, '贵州': 50.6, '安徽': 67.0, '广东': 76.0, '新疆': 23.0,
            '河南': 136.0, '西藏': 3.9, '山东': 100.0, '湖南': 70.0, '江西': 65.0,
            '四川': 83.0,
        }
        OFFICIAL_UNDERGRAD_ADMIT_2024 = {
            '天津': 5.2159, '北京': 4.2537, '辽宁': 11.8496, '上海': 3.3558,
            '吉林': 7.05, '福建': 12.705, '江苏': 22.5931, '黑龙江': 9.7516,
            '青海': 2.6846, '海南': 3.2571, '内蒙古': 10.0862, '浙江': 16.92,
            '山西': 14.1601, '湖北': 19.8904, '云南': 15.4809, '重庆': 13.2822,
            '陕西': 13.0557, '河北': 31.9882, '广西': 17.484, '宁夏': 2.9328,
            '甘肃': 9.2872, '贵州': 17.9728, '安徽': 23.671, '广东': 26.3292,
            '新疆': 7.8584, '河南': 46.5469, '西藏': 1.2784, '山东': 32.4112,
            '湖南': 21.7958, '江西': 19.4495, '四川': 21.714,
        }
        OFFICIAL_EXAM_2025 = {
            '浙江': 40.2, '吉林': 12.3575, '上海': 6.3, '安徽': 67.5,
            '北京': 7.89, '江西': 64.63, '天津': 7.4, '贵州': 43.4,
            '山东': 101.0, '广西': 38.7, '海南': 7.5141, '四川': 57.17,
            '河北': 64.0, '河南': 103.3, '广东': 78.4, '云南': 38.24,
            '辽宁': 20.5, '陕西': 28.15, '福建': 25.88, '内蒙古': 15.7,
            '湖北': 52.5, '山西': 29.1461, '湖南': 73.2, '宁夏': 6.7916,
            '重庆': 37.2, '青海': 5.99, '江苏': 51.2, '新疆': 23.26,
            '甘肃': 23.24, '西藏': 3.6, '黑龙江': 18.4,
        }
        OFFICIAL_UNDERGRAD_ADMIT_2025 = {
            '浙江': 17.1896, '吉林': 8.2547, '上海': 5.4, '安徽': 21.8639,
            '北京': 5.4599, '江西': 23.9597, '天津': 4.7173, '贵州': 16.1362,
            '山东': 34.3807, '广西': 19.3373, '海南': 3.5034, '四川': 24.3305,
            '河北': 25.2682, '河南': 37.077, '广东': 34.477, '云南': 13.8764,
            '辽宁': 11.6918, '陕西': 14.6673, '福建': 12.9233, '内蒙古': 9.7596,
            '湖北': 20.042, '山西': 14.3231, '湖南': 24.75, '宁夏': 3.4695,
            '重庆': 14.6121, '青海': 2.1798, '江苏': 25.8976, '新疆': 7.6167,
            '甘肃': 10.2, '西藏': 1.6136, '黑龙江': 12.454,
        }
        # 覆盖2022官方数据（本科率为直接值，非绝对数）
        if prov_name in OFFICIAL_EXAM_2022:
            known_exam[2022] = OFFICIAL_EXAM_2022[prov_name]
            known_confidence[2022] = '官方'
            known_sources[2022] = '各省教育官方数据'
        if prov_name in OFFICIAL_UNDERGRAD_RATE_2022:
            known_undergrad_rate[2022] = OFFICIAL_UNDERGRAD_RATE_2022[prov_name]
            known_confidence.setdefault(2022, '官方')
            nat_rate_y = NAT_TOTAL_RATE.get(2022, 85)
            known_total_count[2022] = round(OFFICIAL_EXAM_2022.get(prov_name, 0) * nat_rate_y / 100, 2)
            known_total_rate[2022] = nat_rate_y
            known_sources.setdefault(2022, '各省教育官方数据')

        # 覆盖2024/2025官方数据（本科录取为绝对数）
        for _year, _exam_dict, _ug_dict in [
            (2024, OFFICIAL_EXAM_2024, OFFICIAL_UNDERGRAD_ADMIT_2024),
            (2025, OFFICIAL_EXAM_2025, OFFICIAL_UNDERGRAD_ADMIT_2025),
        ]:
            if prov_name in _exam_dict:
                known_exam[_year] = _exam_dict[prov_name]
                known_confidence[_year] = '官方'
                known_sources[_year] = '各省教育官方数据'
            if prov_name in _ug_dict:
                known_undergrad_count[_year] = _ug_dict[prov_name]
                known_confidence.setdefault(_year, '官方')
                # 重算本科上线率
                if _year in known_exam and known_exam[_year]:
                    known_undergrad_rate[_year] = round(_ug_dict[prov_name] / known_exam[_year] * 100, 2)
                # 重算总录取率: 用全国总录取率估算（不使用各省总录取人数，因含春季高考口径不一致）
                nat_rate_y = NAT_TOTAL_RATE.get(_year, 85)
                estimated_total_count = round(known_exam[_year] * nat_rate_y / 100, 2)
                known_total_count[_year] = estimated_total_count
                known_total_rate[_year] = nat_rate_y
                known_sources.setdefault(_year, '各省教育官方数据')

        # 2027-2030 预测
        # 先保存真实数据用于预测基础
        real_exam = {y: v for y, v in known_exam.items() if y < 2027}
        real_age_pop = {y: v for y, v in known_age_pop.items() if y < 2027}
        for y in PRED_YEARS:
            # examCount: 基于出生人口 + 参与率趋势
            birth_year = y - 18
            age_pop = birth_data.get(birth_year)
            if age_pop is None and '全国' in birth:
                # 使用全国出生数据 + 省份占比估算
                nat_birth = birth.get('全国', {}).get(birth_year)
                # 用最近3年占比
                recent_ratios = []
                for ry in [2023, 2024, 2025]:
                    if ry in real_exam and ry in real_age_pop:
                        if real_age_pop[ry]:
                            recent_ratios.append(real_exam[ry] / real_age_pop[ry])
                if recent_ratios and nat_birth:
                    avg_ratio = sum(recent_ratios) / len(recent_ratios)
                    age_pop = round(nat_birth * avg_ratio * 0.01, 2)

            if age_pop is not None:
                known_age_pop[y] = age_pop

            # examCount: 用参与率趋势外推 (基于真实数据)
            recent_participation = []
            for ry in range(2021, 2026):
                if ry in real_exam and ry in real_age_pop and real_age_pop[ry]:
                    recent_participation.append(real_exam[ry] / real_age_pop[ry])
            if recent_participation and age_pop:
                avg_part = sum(recent_participation[-3:]) / min(3, len(recent_participation))
                known_exam[y] = round(age_pop * avg_part, 2)
            else:
                # fallback: 线性外推 (基于真实数据)
                ex_y = sorted(real_exam.keys())[-3:]
                ex_v = [real_exam[yy] for yy in ex_y]
                vals = extrapolate_linear(ex_v, ex_y, [y])
                known_exam[y] = vals[0]

            known_confidence[y] = '预测'
            known_sources[y] = '基于出生人口与参与率趋势预测'

        # 计算所有年份的完整记录
        all_exam_years = sorted(known_exam.keys())
        exam_vals = [known_exam.get(y) for y in ALL_YEARS]
        agepop_vals = [known_age_pop.get(y) for y in ALL_YEARS]

        # 对缺失的 agePopulation 做插值
        agepop_vals = linear_interp(agepop_vals, ALL_YEARS)

        for idx, y in enumerate(ALL_YEARS):
            exam = exam_vals[idx]
            age_pop = agepop_vals[idx]
            is_pred = y >= 2027
            conf = known_confidence.get(y, '官方' if not is_pred else '预测')
            src = known_sources.get(y)

            undergrad_rate = known_undergrad_rate.get(y)
            total_rate = known_total_rate.get(y)
            undergrad_count = known_undergrad_count.get(y)
            total_count = known_total_count.get(y)
            age_undergrad = known_age_undergrad.get(y)
            age_total = known_age_total.get(y)

            # 如果本科录取人数有但本科率没有，计算
            if undergrad_rate is None and undergrad_count and exam:
                undergrad_rate = round(undergrad_count / exam * 100, 2)
            if total_rate is None and total_count and exam:
                total_rate = round(total_count / exam * 100, 2)

            # 转换为小数形式 (百分比 → 小数)
            undergrad_rate_dec = round(undergrad_rate / 100, 4) if undergrad_rate is not None else None
            total_rate_dec = round(total_rate / 100, 4) if total_rate is not None else None
            age_undergrad_dec = round(age_undergrad / 100, 4) if age_undergrad is not None else None
            age_total_dec = round(age_total / 100, 4) if age_total is not None else None

            # 参与率 = 高考报名人数 / 同年龄段人口
            participation = None
            if exam and age_pop and age_pop > 0:
                participation = round(exam / age_pop, 4)

            # 适龄大学录取率: 本专科录取人数 / 同年龄段人口
            if age_total_dec is None and age_pop and total_count:
                age_total_dec = round(total_count / age_pop, 4)
            # 适龄本科上线率: 优先从CSV直接数据，否则从 本科上线率 × 参与率 推导
            # 推导原理: 适龄本科上线率 = 本科录取人数/适龄人口 = (本科录取人数/报名人数) × (报名人数/适龄人口)
            if age_undergrad_dec is None and age_pop and undergrad_count:
                age_undergrad_dec = round(undergrad_count / age_pop, 4)
            if age_undergrad_dec is None and undergrad_rate_dec is not None and participation is not None:
                age_undergrad_dec = round(undergrad_rate_dec * participation, 4)

            # 综合难度指数: 加权复合指标
            # 公式: 0.5 × (1 - 本科上线率) + 0.5 × min(参与率/1.5, 1)
            # 解释:
            #   - 本科上线率越低 → 录取竞争越激烈 → 难度越大
            #   - 参与率越高 → 同龄人中参考比例越大 → 竞争基数越大
            #   - 1.5 为归一化上限参数 (参与率超过150%时不再增加)
            # 取值范围: [0, 1], 越大越难
            difficulty = None
            if undergrad_rate_dec is not None and participation is not None:
                part_norm = min(participation / 1.5, 1.0)
                difficulty = round(0.5 * (1 - undergrad_rate_dec) + 0.5 * part_norm, 4)

            # YoY
            exam_yoy = None
            if idx > 0 and exam and exam_vals[idx - 1]:
                exam_yoy = round((exam - exam_vals[idx - 1]) / exam_vals[idx - 1], 4)

            rec = {
                'year': y,
                'examCount': exam,
                'agePopulation': round(age_pop, 2) if age_pop else None,
                'universityAdmitted': total_count,
                'undergraduateAdmitted': undergrad_count,
                'participationRate': participation,
                'totalAdmissionRate': total_rate_dec,
                'undergraduateRate': undergrad_rate_dec,
                'ageUniversityRate': age_total_dec,
                'ageUndergraduateRate': age_undergrad_dec,
                'examYoY': exam_yoy,
                'undergradRateYoY': None,  # computed later
                'isPredicted': is_pred,
                'difficultyIndex': difficulty,
                'confidence': conf,
                'source': src,
            }
            yearly.append(rec)

        # 计算 undergradRateYoY
        for i in range(1, len(yearly)):
            prev_ug = yearly[i-1].get('undergraduateRate')
            curr_ug = yearly[i].get('undergraduateRate')
            if prev_ug and curr_ug:
                yearly[i]['undergradRateYoY'] = round(curr_ug - prev_ug, 4)

        prov_obj = {
            'name': prov_name,
            'region': pm['region'],
            'reformBatch': pm['reformBatch'],
            'reformYear': pm['reformYear'],
            'center': pm['center'],
            'data': yearly,
        }
        provinces_out.append(prov_obj)

    # ── 全国汇总 ──
    national = []
    for idx, y in enumerate(ALL_YEARS):
        is_pred = y >= 2027  # 2027开始为预测，2026已有官方数据
        exam = NATIONAL_EXAM_COUNT.get(y)
        admitted = NATIONAL_ADMITTED.get(y)
        undergrad = NATIONAL_UNDERGRAD.get(y)
        birth_year = y - 18
        age_pop = NATIONAL_BIRTH.get(birth_year)

        participation = None
        if exam and age_pop:
            participation = round(exam / age_pop, 4)
        total_rate = round(admitted / exam, 4) if admitted and exam else None
        # 本科上线率: 使用全国估算表 (录取率*1.25)
        undergrad_rate = None
        if y in NATIONAL_UNDERGRAD_PASS_RATE:
            undergrad_rate = round(NATIONAL_UNDERGRAD_PASS_RATE[y] / 100, 4)
        elif undergrad and exam:
            undergrad_rate = round(undergrad / exam * 1.25, 4)  # fallback: 录取率*1.25
        age_uni = round(admitted / age_pop, 4) if admitted and age_pop else None
        age_ug = round(undergrad / age_pop * 1.25, 4) if undergrad and age_pop else None  # 上线率

        # 预测年份 (2027-2030)
        if is_pred and exam is None:
            # 用线性外推 (包含2026官方数据)
            recent_exam = [NATIONAL_EXAM_COUNT[ry] for ry in range(2022, 2027) if ry in NATIONAL_EXAM_COUNT]
            recent_years = [ry for ry in range(2022, 2027) if ry in NATIONAL_EXAM_COUNT]
            exam = extrapolate_linear(recent_exam, recent_years, [y])[0]
            # 录取率假设稳定
            avg_total_rate = 0.85  # 近年平均约85%
            avg_ug_rate = 0.48   # 本科上线率 (0.38录取率 * 1.25)
            admitted = round(exam * avg_total_rate, 2)
            undergrad = round(exam * 0.38, 2)  # 录取人数用录取率
            total_rate = avg_total_rate
            undergrad_rate = avg_ug_rate
            if age_pop:
                participation = round(exam / age_pop, 4)
                age_uni = round(admitted / age_pop, 4)
                age_ug = round(undergrad / age_pop, 4)

        conf = '官方' if not is_pred else '预测'
        src = '教育部' if not is_pred else '基于趋势预测'
        # 2025 全国录取人数为估算值(2026报名人数为教育部官方，仅录取人数为估算)
        if y in (2025,) and not is_pred:
            conf = '估算'
            src = '基于近年录取率趋势估算(83-85%)'

        # 难度
        difficulty = None
        if undergrad_rate and participation:
            part_norm = min(participation / 1.5, 1.0)
            difficulty = round(0.5 * (1 - undergrad_rate) + 0.5 * part_norm, 4)

        exam_yoy = None
        if idx > 0 and national[idx-1].get('examCount') and exam:
            exam_yoy = round((exam - national[idx-1]['examCount']) / national[idx-1]['examCount'], 4)

        national.append({
            'year': y,
            'examCount': exam,
            'agePopulation': round(age_pop, 2) if age_pop else None,
            'universityAdmitted': admitted,
            'undergraduateAdmitted': undergrad,
            'participationRate': participation,
            'totalAdmissionRate': total_rate,
            'undergraduateRate': undergrad_rate,
            'ageUniversityRate': age_uni,
            'ageUndergraduateRate': age_ug,
            'examYoY': exam_yoy,
            'undergradRateYoY': None,
            'isPredicted': is_pred,
            'difficultyIndex': difficulty,
            'confidence': conf,
            'source': src,
        })

    # 计算全国 undergradRateYoY
    for i in range(1, len(national)):
        prev = national[i-1].get('undergraduateRate')
        curr = national[i].get('undergraduateRate')
        if prev and curr:
            national[i]['undergradRateYoY'] = round(curr - prev, 4)

    # ── policyEvents (富结构：含数据证据、影响分析、重点省份) ──
    policy_events = [
        {
            "year": 2014,
            "title": "新高考改革试点启动",
            "desc": '国务院印发《关于深化考试招生制度改革的实施意见》，上海、浙江率先启动新高考综合改革试点，实行“3+3”选科模式。',
            "category": "考试改革",
            "impact": "上海、浙江报名人数在试点后出现分化：上海因出国留学分流，报名持续下降（5.2万→5.1万）；浙江相对稳定（30.86万→31.79万）。",
            "dataEvidence": {
                "metric": "examCount",
                "before": 5.2, "after": 5.1,
                "highlight": "上海 -0.1万",
                "label": "上海报名人数"
            },
            "affectedProvinces": ["上海", "浙江"],
            "analysis": '新高考改革的核心目标是打破文理分科、增加学生选择权。试点省份采用“3+3”模式（语数外必考+3门选考），赋予学生更多科目组合自由。然而改革初期也带来了选科博弈、走班制管理困难等问题，后续批次逐步调整为“3+1+2”模式。'
        },
        {
            "year": 2017,
            "title": "首批新高考考生参加高考",
            "desc": "上海、浙江两省市首届新高考考生参加高考，标志着新高考改革从试点走向实践。同年北京、天津、山东、海南四省市启动第二批改革。",
            "category": "考试改革",
            "impact": "上海本科上线率保持稳定（约70%+），浙江因新高考选科复杂性，首年出现一定波动。全国报名人数940万，与2016年持平。",
            "dataEvidence": {
                "metric": "examCount",
                "before": 940, "after": 940,
                "highlight": "持平 940万",
                "label": "全国报名人数"
            },
            "affectedProvinces": ["上海", "浙江", "山东", "北京"],
            "analysis": '首批新高考落地暴露了选科“田忌赛马”现象——物理因难度大被“战略性放弃”，导致物理选考人数骤降。教育部随后出台选科保障机制，后续批次改革中引入“3+1+2”模式（物理/历史二选一必考），有效缓解了这一问题。'
        },
        {
            "year": 2019,
            "title": "高职扩招100万",
            "desc": "2019年《政府工作报告》提出高职院校大规模扩招100万人，主要面向退役军人、下岗失业人员、农民工和新型职业农民等群体。",
            "category": "招生扩缩",
            "impact": "全国总录取率从2018年的73.3%跃升至80.5%，涨幅达7.2个百分点，是近十年最大单年增幅。录取人数从715万增至830万。",
            "dataEvidence": {
                "metric": "totalAdmissionRate",
                "before": 0.733, "after": 0.805,
                "highlight": "+7.2个百分点",
                "label": "全国总录取率"
            },
            "affectedProvinces": ["河南", "贵州", "甘肃", "四川", "广东"],
            "analysis": '高职扩招是2019年录取率陡增的直接原因。扩招重点向中西部省份和人口大省倾斜，河南、贵州、甘肃等省份受益明显。扩招同时引入了“文化素质+职业技能”的考试方式，拓宽了非传统考生的升学通道。这一政策效应持续影响此后数年的录取率水平。'
        },
        {
            "year": 2020,
            "title": "新冠疫情下的高考",
            "desc": "受新冠肺炎疫情影响，2020年高考延期一个月至7月7-8日举行，为恢复高考以来首次延期。同时全国报名人数逆势增长至1071万。",
            "category": "特殊事件",
            "impact": "报名人数从1031万增至1071万（+3.9%），在疫情冲击下仍保持增长。参与率从0.564升至0.669，反映适龄人口减少（2002年出生低谷）而报名不减。",
            "dataEvidence": {
                "metric": "examCount",
                "before": 1031, "after": 1071,
                "highlight": "+40万 (+3.9%)",
                "label": "全国报名人数"
            },
            "affectedProvinces": ["湖北", "北京", "河南", "广东"],
            "analysis": '疫情并未抑制高考报名热情，反而因就业不确定性增加，更多社会考生和复读生选择参加高考。湖北作为疫情中心，考试时间与全国一致但备考压力更大。同年教育部扩大了研究生和专升本招生规模，形成“全链条扩招”态势。'
        },
        {
            "year": 2021,
            "title": '第三批新高考落地 + “双减”政策',
            "desc": '河北、辽宁、江苏、福建、湖北、湖南、广东、重庆8省市第三批新高考首次落地（“3+1+2”模式）。同年7月“双减”政策出台，深刻改变基础教育生态。',
            "category": "考试改革",
            "impact": "8省首次新高考，覆盖近一半高考考生。全国报名人数1078万（+0.6%），参与率继续攀升至0.673。总录取率升至83%，高职扩招效应持续。",
            "dataEvidence": {
                "metric": "participationRate",
                "before": 0.669, "after": 0.673,
                "highlight": "+0.4pp",
                "label": "全国高考参与率"
            },
            "affectedProvinces": ["河北", "湖南", "湖北", "广东", "江苏", "福建", "辽宁", "重庆"],
            "analysis": '第三批改革采用“3+1+2”模式，相比前两批的“3+3”更加务实：物理/历史二选一确保了理工科基础，减少了选科博弈。“双减”政策虽然主要针对义务教育阶段，但间接影响了高考生态——校外培训收缩后，学校教育的权重增加，一定程度上缓解了“内卷”压力。'
        },
        {
            "year": 2022,
            "title": "考生人数突破1193万",
            "desc": "2022年高考报名人数达1193万，较2021年增加115万（+10.7%），创当时历史新高。这一跳增由多重因素叠加驱动。",
            "category": "人口因素",
            "impact": "报名人数从1078万跳增至1193万，增幅10.7%为近十年最高。参与率从0.673跃升至0.747。",
            "dataEvidence": {
                "metric": "examCount",
                "before": 1078, "after": 1193,
                "highlight": "+115万 (+10.7%)",
                "label": "全国报名人数"
            },
            "affectedProvinces": ["河南", "山东", "四川", "广东", "河北"],
            "analysis": "1193万的跳增并非单一因素所致：(1) 2004年出生人口1593万，相比2003年的1599万基本持平，并非出生高峰；(2) 复读生比例持续上升，部分省份复读生占比超20%；(3) 高职单招、对口招生纳入报名统计；(4) 疫情后就业压力促使更多人选择升学。河南以超130万报名居全国首位，山东、四川紧随其后。"
        },
        {
            "year": 2023,
            "title": "考生突破1291万，复读生占比创新高",
            "desc": "2023年高考报名人数达1291万，较2022年增加98万（+8.2%），连续两年大幅跳增。其中复读生规模估计超400万，占总报名人数的近三分之一，成为推动人数增长的重要因素。",
            "category": "人口因素",
            "impact": "报名人数从1193万增至1291万（+8.2%），参与率从0.747升至0.798。全国总录取率约85%保持稳定，但本科竞争进一步加剧。",
            "dataEvidence": {
                "metric": "examCount",
                "before": 1193, "after": 1291,
                "highlight": "+98万 (+8.2%)",
                "label": "全国报名人数"
            },
            "affectedProvinces": ["河南", "山东", "广东", "四川", "河北"],
            "analysis": "2023年的跳增揭示了高考报名的结构性变化：(1) 复读生规模估计达400万以上，'高考复读产业'在部分省份已形成规模；(2) 2005年出生人口1617万，处于相对高位；(3) 社会考生、中职升学通道持续扩大；(4) 疫情后就业压力使学历价值凸显，'考研热''考公热'倒逼更多人追求本科学历。本科上线率约48%，意味着超过一半的考生最终进入专科或落榜。"
        },
        {
            "year": 2024,
            "title": "第四批新高考首次落地 + 考生1342万创新高",
            "desc": "黑龙江、甘肃、吉林、安徽、江西、贵州、广西7省第四批新高考首次落地（'3+1+2'模式）。同年高考报名人数达1342万，较2023年增加51万，再创历史新高。",
            "category": "考试改革",
            "impact": "7省首次新高考，全国新高考覆盖省份达21个。报名人数1342万（+3.9%），参与率升至0.846为历史最高。本科竞争持续加剧，本科上线率约51%。",
            "dataEvidence": {
                "metric": "participationRate",
                "before": 0.798, "after": 0.846,
                "highlight": "0.846 (历史新高)",
                "label": "全国高考参与率"
            },
            "affectedProvinces": ["黑龙江", "甘肃", "吉林", "安徽", "江西", "贵州", "广西", "河南", "山东", "广东"],
            "analysis": "第四批改革采用成熟的'3+1+2'模式，物理/历史二选一确保理工科基础。7省多为中部和西部省份，改革基础相对薄弱但借鉴了前几批经验。同年报名人数1342万的成因：(1) 2006年出生人口1584万，虽非高峰但稳定；(2) 参与率攀升至84.6%的历史最高——越来越多同龄人选择高考而非直接就业；(3) 复读生规模继续扩大；(4) 中职升高职通道完善。本科竞争持续加剧，尽管总录取率保持85%左右，但优质本科（双一流）录取率仍然极低。"
        },
        {
            "year": 2025,
            "title": "第五批新高考全面铺开",
            "desc": "山西、内蒙古、河南、四川、云南、陕西、青海、宁夏8省区第五批新高考首次落地，至此全国已有29个省份启动新高考改革（仅剩西藏、新疆未启动）。",
            "category": "考试改革",
            "impact": "8省首次新高考，全国新高考覆盖省份达29个（仅剩西藏、新疆未启动）。报名人数1335万，较2024年微降7万（-0.5%），为近年来首次小幅回落。",
            "dataEvidence": {
                "metric": "examCount",
                "before": 1342, "after": 1335,
                "highlight": "-7万 (-0.5%)",
                "label": "全国报名人数"
            },
            "affectedProvinces": ["山西", "内蒙古", "河南", "四川", "云南", "陕西", "青海", "宁夏"],
            "analysis": '第五批改革标志着新高考从试点走向全面覆盖。这8省区多为中西部省份，包含人口大省河南和四川，改革基础相对薄弱，但借鉴了前几批的经验教训，采用成熟的“3+1+2”模式。报名人数首次微降可能与2007年出生人口（1594万）基本持平、以及部分省份复读生政策收紧有关。'
        },
        {
            "year": 2026,
            "title": "考生1290万，新高考时代持续深化",
            "desc": "2026年高考报名人数为1290万，较2025年减少45万。全国29省份已完成新高考首次落地，新高考制度进入全面深化阶段。",
            "category": "人口因素",
            "impact": "报名人数1290万（-3.4%），为近年来首次明显下降。参与率约0.85，新高考制度全面运行。",
            "dataEvidence": {
                "metric": "examCount",
                "before": 1335, "after": 1290,
                "highlight": "-45万 (-3.4%)",
                "label": "全国报名人数"
            },
            "affectedProvinces": ["河南", "山东", "广东", "四川", "河北"],
            "analysis": "2026年报名人数下降的主要原因：(1) 2008年出生人口1608万，较2007年略有下降；(2) 部分省份复读生政策收紧，复读生规模有所控制；(3) 新高考制度全面运行后，选科模式统一为'3+1+2'，减少了改革过渡期的不确定性。值得注意的是，西藏和新疆尚未启动新高考改革，是全国仅剩的两个传统高考省份。"
        },
    ]

    # ── 输出 ──
    output = {
        "meta": {
            "title": "中国新高考时空数据可视化",
            "years": ALL_YEARS,
            "historicalYears": HIST_YEARS,
            "predictedYears": PRED_YEARS,
            "sources": [
                "教育部历年高考报名数据(全国汇总)",
                "新浪教育/中国教育在线 各省2014-2016报名数据",
                "各省教育考试院/教育厅 2017-2025报名及录取数据",
                "gaokao.pub 2023各省详细数据",
                "自主选拔在线 2024-2025各省详细数据",
                "国家统计局出生人口及七普分省权重",
            ],
            "generatedAt": datetime.date.today().isoformat(),
            "dataNotice": "所有数据均标注置信度(官方/估算/线性插补/预测)和信息来源。2014-2016省级报名人数来自新浪教育/中国教育在线/各省考试院官方数据。2027-2030为基于出生人口与参与率趋势的预测值。",
        },
        "policyEvents": policy_events,
        "national": national,
        "provinces": provinces_out,
    }

    with open(OUT_JSON, 'w', encoding='utf-8') as f:
        json.dump(output, f, ensure_ascii=False, indent=2)

    print(f"[OK] 生成 {OUT_JSON}")
    print(f"  全国: {len(national)} 年 ({ALL_YEARS[0]}-{ALL_YEARS[-1]})")
    print(f"  省份: {len(provinces_out)} 个")

    # 验证
    print("\n=== 全国报名人数验证 ===")
    for d in national:
        y = d['year']
        official = NATIONAL_EXAM_COUNT.get(y, '—')
        print(f"  {y}: 输出={d['examCount']}万  官方={official}万  置信度={d['confidence']}")

    # 统计置信度分布
    conf_count = {}
    for p in provinces_out:
        for d in p['data']:
            c = d.get('confidence', '未知')
            conf_count[c] = conf_count.get(c, 0) + 1
    print(f"\n=== 省级数据置信度分布 ===")
    for c, n in sorted(conf_count.items(), key=lambda x: -x[1]):
        print(f"  {c}: {n} 条")

if __name__ == '__main__':
    build()
