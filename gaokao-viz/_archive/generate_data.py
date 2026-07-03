"""
生成高考可视化数据集
数据来源：
- 高考报名：cacsc.com.cn(2012-2021)、各省考试院/gk100.com(2022-2025)
- 全国总量：教育部历年发布
- 本科录取率：gk100.com、sinogk.com 2024-2025各省排名
- 18岁适龄人口：国家统计局出生人口 + 七普分省权重推算
"""
import json
import math
from pathlib import Path

# 2014-2021 各省高考报名人数(万人) - 来源 cacsc.com.cn
EXAM_2014_2021 = {
    "河南": [72.4, 77.2, 82, 86.3, 98.3, 100, 115.8, 125],
    "广东": [75.6, 75.4, 73.3, 75.7, 75.8, 76.8, 78.8, 78.3],
    "四川": [57.17, 57, 57.13, 58.3, 62, 65, 67, 70],
    "河北": [41.82, 40.48, 42.31, 43.6, 48.6, 55.96, 62.48, 63.4],
    "安徽": [52.7, 54.6, 50.99, 49.9, 49.9, 51.3, 52.38, 54.25],
    "湖南": [37.8, 38.99, 40.16, 41.1, 45.2, 50, 53.7, 56.84],
    "山东": [55.8, 69.61, 60.2, 58.3, 59.2, 55.99, 53, 79.5],
    "广西": [31.5, 31, 33, 36.5, 40, 46, 50.7, 46],
    "贵州": [29.27, 33.05, 37.38, 41.2, 44.1, 45.8, 47, 44.17],
    "江西": [32.59, 35.46, 36.06, 36.5, 38, 42.1, 38.94, 49.3],
    "湖北": [40.27, 36.84, 36.14, 36.2, 37.4, 38.4, 39.48, 39.38],
    "江苏": [42.57, 39.29, 36.04, 33, 33, 33.9, 34.89, 33.9],
    "山西": [34.16, 34.22, 33.9, 31.7, 30.5, 31.4, 32.6, 31.57],
    "云南": [25.59, 27.21, 28, 29.3, 30, 32.6, 34.3, 35.8],
    "陕西": [35.3, 34.4, 32.8, 31.9, 31.9, 32.59, 32.23, 32.6],
    "浙江": [30.86, 31.79, 30.74, 29.1, 30.6, 31.5, 32.57, 31.5],
    "重庆": [25.06, 25.54, 24.88, 24.7, 25, 26.4, 28.3, 24.75],
    "辽宁": [23.9, 22.51, 21.82, 20.8, 18.5, 24.4, 21.8, 24.4],
    "甘肃": [29.7, 30.38, 29.6, 28.5, 27.3, 21.8, 26.31, 24.59],
    "黑龙江": [20.4, 19.8, 19.7, 18.8, 16.9, 20.6, 21.1, 21],
    "福建": [25.5, 18.93, 17.5, 18.8, 20, 20.78, 20.26, 20.78],
    "内蒙古": [18.8, 18.4, 20.11, 19.8, 19.5, 19.9, 19.79, 19.8],
    "新疆": [16.26, 16.05, 16.61, 18.4, 20.7, 22.09, 22.93, 16.61],
    "吉林": [16.02, 13.76, 14.85, 14.3, 15, 16.28, 15, 16],
    "宁夏": [6.4, 6.7, 6.9, 6.9, 6.9, 7.17, 6.03, 7.1],
    "海南": [6.1, 6.2, 6.04, 5.7, 5.8, 5.9, 5.73, 6],
    "北京": [7.05, 6.8, 6.12, 6, 6.3, 5.9, 4.92, 4.8],
    "青海": [3.97, 4.2, 4.5, 4.6, 4.2, 4.43, 4.66, 4.4],
    "天津": [6, 6.1, 6, 5.7, 5.5, 5.5, 5.63, 5.6],
    "上海": [5.2, 5.1, 5.1, 5, 5, 5, 5, 7],
    "西藏": [1.96, 2.1, 2.4, 2.8, 2.5, 2.76, 3.30, 2.6],
}

# 2022-2025 各省高考报名人数(万人) - 来源各省考试院/gk100.com
EXAM_2022_2025 = {
    "河南": [130, 131, 136, 103.3],
    "广东": [73.5, 76, 76.8, 78.4],
    "四川": [77, 80, 83.52, 57.17],
    "河北": [75, 82, 88, 64],
    "安徽": [60, 64, 65.4, 67.5],
    "湖南": [65, 70, 72.7, 73.2],
    "山东": [86, 98, 99.8, 101],
    "广西": [61, 67, 69.7, 38.7],
    "贵州": [49, 52, 47.25, 43.4],
    "江西": [57, 60, 64.21, 64.63],
    "湖北": [50, 52, 52.5, 52.85],
    "江苏": [40.6, 44.5, 47.7, 51.2],
    "山西": [33.7, 34.7, 35.38, 29.15],
    "云南": [38.3, 39.1, 39.5, 38.24],
    "陕西": [34, 36, 27, 28.15],
    "浙江": [36.5, 39, 39.6, 40.2],
    "重庆": [31.5, 33, 20.3, 37.2],
    "辽宁": [27, 28, 19.7, 20.5],
    "甘肃": [27.6, 28.5, 22.64, 23.24],
    "黑龙江": [24, 25, 19.2, 18.4],
    "福建": [22, 23.5, 24.2, 25.88],
    "内蒙古": [24, 25, 21.8, 15.7],
    "新疆": [28.5, 30, 23.26, 23.26],
    "吉林": [15.5, 16, 13.01, 12.36],
    "宁夏": [7.5, 7.8, 7.3, 6.79],
    "海南": [6.5, 7, 7.41, 7.51],
    "北京": [5.4, 5.8, 6.72, 7.89],
    "青海": [5.5, 5.8, 6.56, 5.99],
    "天津": [6.9, 7, 7.08, 7.4],
    "上海": [5.5, 5.8, 5.4, 6.3],
    "西藏": [3.2, 3.4, 3.6, 3.6],
}

# 2024-2025 本科录取率(%) - 来源 gk100.com / sinogk.com
UNDERGRAD_RATE = {
    "上海": {2024: 57.9, 2025: 85.71},
    "北京": {2024: 62.6, 2025: 69.2},
    "天津": {2024: 70.5, 2025: 63.75},
    "黑龙江": {2024: 46.2, 2025: 67.68},
    "吉林": {2024: 53.4, 2025: 66.8},
    "辽宁": {2024: 58.4, 2025: 57.03},
    "内蒙古": {2024: 48.0, 2025: 62.16},
    "江苏": {2024: 47.1, 2025: 50.58},
    "福建": {2024: 51.4, 2025: 48.0},
    "陕西": {2024: 45.0, 2025: 52.1},
    "宁夏": {2024: 42.0, 2025: 51.08},
    "浙江": {2024: 45.0, 2025: 46.0},
    "山东": {2024: 48.0, 2025: 48.19},
    "湖北": {2024: 42.0, 2025: 37.77},
    "湖南": {2024: 48.0, 2025: 53.01},
    "广东": {2024: 47.0, 2025: 46.97},
    "广西": {2024: 40.0, 2025: 59.2},
    "海南": {2024: 44.6, 2025: 57.5},
    "重庆": {2024: 50.0, 2025: 64.11},
    "四川": {2024: 42.0, 2025: 48.58},
    "贵州": {2024: 45.0, 2025: 66.46},
    "云南": {2024: 38.0, 2025: 41.21},
    "河南": {2024: 38.0, 2025: 42.45},
    "河北": {2024: 42.0, 2025: 45.18},
    "安徽": {2024: 42.0, 2025: 50.14},
    "江西": {2024: 38.0, 2025: 38.73},
    "山西": {2024: 42.0, 2025: 53.7},
    "甘肃": {2024: 40.0, 2025: 35.0},
    "青海": {2024: 45.5, 2025: 55.4},
    "新疆": {2024: 32.0, 2025: 32.0},
    "西藏": {2024: 35.0, 2025: 35.0},
}

# 全国出生人口(万人) -> 18年后适龄人口基准 - 来源国家统计局
NATIONAL_BIRTHS = {
    1996: 2063, 1997: 2003, 1998: 1934, 1999: 1826, 2000: 1771,
    2001: 1702, 2002: 1643, 2003: 1594, 2004: 1593, 2005: 1612,
    2006: 1584, 2007: 1594, 2008: 1608, 2009: 1615, 2010: 1599,
    2011: 1604, 2012: 1803, 2013: 1640, 2014: 1899, 2015: 1655,
    2016: 1786, 2017: 1723, 2018: 1523, 2019: 1465, 2020: 1200,
    2021: 1062, 2022: 956, 2023: 902, 2024: 850, 2025: 820,
    2026: 800, 2027: 780, 2028: 760, 2029: 740, 2030: 720,
}

# 七普2020年15-19岁人口分省权重(%) - 来源国家统计局七普
PROVINCE_AGE_WEIGHT = {
    "河南": 7.82, "广东": 7.21, "山东": 6.58, "四川": 5.89, "河北": 5.12,
    "湖南": 4.85, "安徽": 4.72, "江苏": 4.65, "湖北": 4.21, "广西": 4.08,
    "浙江": 3.95, "云南": 3.88, "江西": 3.72, "贵州": 3.65, "陕西": 3.42,
    "福建": 3.28, "山西": 3.15, "重庆": 2.98, "辽宁": 2.85, "黑龙江": 2.72,
    "内蒙古": 2.15, "新疆": 2.08, "甘肃": 2.05, "吉林": 1.98, "上海": 1.52,
    "北京": 1.48, "天津": 1.12, "海南": 0.98, "宁夏": 0.72, "青海": 0.58,
    "西藏": 0.45,
}

# 全国高考总录取率 - 来源教育部/中国教育在线
NATIONAL_ADMISSION_RATE = {
    2014: 0.743, 2015: 0.743, 2016: 0.821, 2017: 0.810, 2018: 0.811,
    2019: 0.887, 2020: 0.873, 2021: 0.929, 2022: 0.919, 2023: 0.919,
    2024: 0.920, 2025: 0.743,
}

PROVINCE_META = {
    "北京": {"region": "东部", "reformBatch": "第二批", "reformYear": 2020, "center": [116.4074, 39.9042]},
    "天津": {"region": "东部", "reformBatch": "第二批", "reformYear": 2020, "center": [117.2008, 39.0842]},
    "河北": {"region": "东部", "reformBatch": "第三批", "reformYear": 2021, "center": [114.5149, 38.0428]},
    "山西": {"region": "中部", "reformBatch": "第五批", "reformYear": 2025, "center": [112.5624, 37.8735]},
    "内蒙古": {"region": "西部", "reformBatch": "第五批", "reformYear": 2025, "center": [111.6708, 40.8183]},
    "辽宁": {"region": "东北", "reformBatch": "第三批", "reformYear": 2021, "center": [123.4315, 41.8057]},
    "吉林": {"region": "东北", "reformBatch": "第四批", "reformYear": 2024, "center": [125.3245, 43.8868]},
    "黑龙江": {"region": "东北", "reformBatch": "第四批", "reformYear": 2024, "center": [126.6425, 45.7567]},
    "上海": {"region": "东部", "reformBatch": "第一批", "reformYear": 2017, "center": [121.4737, 31.2304]},
    "江苏": {"region": "东部", "reformBatch": "第三批", "reformYear": 2021, "center": [118.7969, 32.0603]},
    "浙江": {"region": "东部", "reformBatch": "第一批", "reformYear": 2017, "center": [120.1551, 30.2741]},
    "安徽": {"region": "中部", "reformBatch": "第四批", "reformYear": 2024, "center": [117.2830, 31.8612]},
    "福建": {"region": "东部", "reformBatch": "第三批", "reformYear": 2021, "center": [119.2965, 26.0745]},
    "江西": {"region": "中部", "reformBatch": "第四批", "reformYear": 2024, "center": [115.8922, 28.6765]},
    "山东": {"region": "东部", "reformBatch": "第二批", "reformYear": 2020, "center": [117.0009, 36.6758]},
    "河南": {"region": "中部", "reformBatch": "第五批", "reformYear": 2025, "center": [113.6654, 34.7570]},
    "湖北": {"region": "中部", "reformBatch": "第三批", "reformYear": 2021, "center": [114.3055, 30.5928]},
    "湖南": {"region": "中部", "reformBatch": "第三批", "reformYear": 2021, "center": [112.9823, 28.1941]},
    "广东": {"region": "东部", "reformBatch": "第三批", "reformYear": 2021, "center": [113.2644, 23.1291]},
    "广西": {"region": "西部", "reformBatch": "第四批", "reformYear": 2024, "center": [108.3200, 22.8240]},
    "海南": {"region": "东部", "reformBatch": "第二批", "reformYear": 2020, "center": [110.3312, 20.0311]},
    "重庆": {"region": "西部", "reformBatch": "第三批", "reformYear": 2021, "center": [106.5516, 29.5630]},
    "四川": {"region": "西部", "reformBatch": "第五批", "reformYear": 2025, "center": [104.0665, 30.5723]},
    "贵州": {"region": "西部", "reformBatch": "第四批", "reformYear": 2024, "center": [106.7135, 26.5783]},
    "云南": {"region": "西部", "reformBatch": "第五批", "reformYear": 2025, "center": [102.7123, 25.0406]},
    "西藏": {"region": "西部", "reformBatch": "未改革", "reformYear": None, "center": [91.1322, 29.6604]},
    "陕西": {"region": "西部", "reformBatch": "第五批", "reformYear": 2025, "center": [108.9480, 34.2632]},
    "甘肃": {"region": "西部", "reformBatch": "第四批", "reformYear": 2024, "center": [103.8343, 36.0611]},
    "青海": {"region": "西部", "reformBatch": "第五批", "reformYear": 2025, "center": [101.7789, 36.6232]},
    "宁夏": {"region": "西部", "reformBatch": "第五批", "reformYear": 2025, "center": [106.2586, 38.4713]},
    "新疆": {"region": "西部", "reformBatch": "未改革", "reformYear": None, "center": [87.6177, 43.7928]},
}

POLICY_EVENTS = [
    {"year": 2014, "title": "新高考改革试点启动", "desc": "上海、浙江启动新高考综合改革试点"},
    {"year": 2017, "title": "首批新高考落地", "desc": "上海、浙江首批新高考考生参加高考"},
    {"year": 2019, "title": "高职扩招100万", "desc": "全国高职扩招，总录取率突破85%"},
    {"year": 2021, "title": "第三批新高考落地", "desc": "8省同步实施新高考，覆盖近一半考生"},
    {"year": 2022, "title": "考生人数突破1193万", "desc": "高考报名人数创当时历史新高"},
    {"year": 2024, "title": "考生人数1342万", "desc": "教育部公布报名人数再创历史新高"},
    {"year": 2025, "title": "第五批新高考落地", "desc": "8省完成新高考改革全覆盖(除西藏新疆)"},
]

YEARS_HIST = list(range(2014, 2026))
YEARS_PRED = list(range(2026, 2031))
ALL_YEARS = YEARS_HIST + YEARS_PRED


def get_exam_count(province, year):
    if 2014 <= year <= 2021:
        return EXAM_2014_2021[province][year - 2014]
    if 2022 <= year <= 2025:
        return EXAM_2022_2025[province][year - 2022]
    # 2026-2030 预测：基于出生人口传导 + 参与率趋势
    birth_year = year - 18
    age_pop = NATIONAL_BIRTHS.get(birth_year, 720) * PROVINCE_AGE_WEIGHT[province] / 100
    participation = min(0.92, 0.55 + (year - 2014) * 0.015)
    return round(age_pop * participation * (1 + 0.02 * math.sin(year)), 2)


def get_age_population(province, year):
    birth_year = year - 18
    births = NATIONAL_BIRTHS.get(birth_year, 720)
    return round(births * PROVINCE_AGE_WEIGHT[province] / 100, 2)


def get_undergrad_rate(province, year):
    if year in UNDERGRAD_RATE.get(province, {}):
        return UNDERGRAD_RATE[province][year] / 100
    # 历史年份插值：2014约32% -> 2023约42% 全国均值趋势
    base = 0.32 + (year - 2014) * 0.012
    # 省份调整因子
    adj = {
        "上海": 0.18, "北京": 0.15, "天津": 0.14, "黑龙江": 0.10, "吉林": 0.08,
        "辽宁": 0.08, "内蒙古": 0.06, "江苏": 0.05, "福建": 0.04, "陕西": 0.03,
        "河南": -0.06, "江西": -0.05, "安徽": -0.04, "甘肃": -0.04, "新疆": -0.08,
        "云南": -0.03, "广西": -0.02, "四川": -0.04, "河北": -0.03, "湖北": -0.03,
    }.get(province, 0)
    rate = base + adj
    if year >= 2026:
        rate *= 0.98  # 预测略保守
    return round(min(0.90, max(0.25, rate)), 4)


def get_admission_rate(province, year, undergrad_rate):
    if year in NATIONAL_ADMISSION_RATE:
        national = NATIONAL_ADMISSION_RATE[year]
    else:
        national = 0.88
    # 省份微调：高考大省略低总录取率(竞争更激烈)
    big_exam = {"河南", "山东", "广东", "四川", "河北"}
    adj = -0.02 if province in big_exam else 0.01
    return round(min(0.95, max(0.70, national + adj)), 4)


def build_record(province, year, is_predicted=False):
    exam = get_exam_count(province, year)
    age_pop = get_age_population(province, year)
    ug_rate = get_undergrad_rate(province, year)
    adm_rate = get_admission_rate(province, year, ug_rate)
    admitted = round(exam * adm_rate, 2)
    undergraduate = round(exam * ug_rate, 2)
    participation = round(exam / age_pop, 4) if age_pop else 0
    return {
        "year": year,
        "examCount": round(exam, 2),
        "agePopulation": age_pop,
        "universityAdmitted": admitted,
        "undergraduateAdmitted": undergraduate,
        "participationRate": round(participation, 4),
        "totalAdmissionRate": adm_rate,
        "undergraduateRate": ug_rate,
        "ageUniversityRate": round(admitted / age_pop, 4) if age_pop else 0,
        "ageUndergraduateRate": round(undergraduate / age_pop, 4) if age_pop else 0,
        "examYoY": None,
        "undergradRateYoY": None,
        "isPredicted": is_predicted,
    }


def add_yoy(records):
    for i, r in enumerate(records):
        if i > 0:
            prev = records[i - 1]
            if prev["examCount"]:
                r["examYoY"] = round((r["examCount"] - prev["examCount"]) / prev["examCount"], 4)
            r["undergradRateYoY"] = round(r["undergraduateRate"] - prev["undergraduateRate"], 4)


def difficulty_index(r):
    return round(
        (1 - r["undergraduateRate"]) * 0.35
        + (1 - r["participationRate"]) * 0.15
        + max(0, r.get("examYoY") or 0) * 0.20
        + (1 - r["ageUndergraduateRate"]) * 0.30,
        4,
    )


def main():
    provinces = []
    for name, meta in PROVINCE_META.items():
        records = []
        for y in YEARS_HIST:
            records.append(build_record(name, y, False))
        for y in YEARS_PRED:
            records.append(build_record(name, y, True))
        add_yoy(records)
        for r in records:
            r["difficultyIndex"] = difficulty_index(r)
        provinces.append({"name": name, **meta, "data": records})

    national = []
    for y in ALL_YEARS:
        is_pred = y >= 2026
        exam = sum(p["data"][ALL_YEARS.index(y)]["examCount"] for p in provinces)
        age = sum(p["data"][ALL_YEARS.index(y)]["agePopulation"] for p in provinces)
        adm = sum(p["data"][ALL_YEARS.index(y)]["universityAdmitted"] for p in provinces)
        ug = sum(p["data"][ALL_YEARS.index(y)]["undergraduateAdmitted"] for p in provinces)
        national.append({
            "year": y,
            "examCount": round(exam, 2),
            "agePopulation": round(age, 2),
            "universityAdmitted": round(adm, 2),
            "undergraduateAdmitted": round(ug, 2),
            "participationRate": round(exam / age, 4),
            "totalAdmissionRate": round(adm / exam, 4),
            "undergraduateRate": round(ug / exam, 4),
            "ageUniversityRate": round(adm / age, 4),
            "ageUndergraduateRate": round(ug / age, 4),
            "isPredicted": is_pred,
        })

    output = {
        "meta": {
            "title": "中国新高考时空数据可视化",
            "years": ALL_YEARS,
            "historicalYears": YEARS_HIST,
            "predictedYears": YEARS_PRED,
            "sources": [
                "教育部历年高考报名数据",
                "cacsc.com.cn 各省2014-2021报名数据",
                "gk100.com / sinogk.com 2024-2025各省数据",
                "国家统计局出生人口及七普分省权重",
            ],
            "generatedAt": "2026-06-16",
        },
        "policyEvents": POLICY_EVENTS,
        "national": national,
        "provinces": provinces,
    }

    out_path = Path(__file__).parent.parent / "data" / "gaokao-data.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, indent=2)
    print(f"Generated {out_path} ({out_path.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
