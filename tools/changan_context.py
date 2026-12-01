"""城外背景：今河道、汉未央宫遗址、禁苑范围示意、地形地名。

由 build_changan.py 调用，输出 site/data/tang-changan/context.geojson。

准确性约定（见 SOURCES.md §8）：
- 河道全部是今日河道（OpenStreetMap），名称后一律加“今河道”，不冒充唐代河道。
  唐代渭河在今河道以南，浐、灞、沣、潏诸水也多有改道；在找到可靠的唐代河道复原之前，不画唐代河道。
- 汉长安城只画 OSM 已测绘的未央宫宫墙遗址；汉城外郭在 OSM 中没有完整测绘，只放一个大致位置的地名。
- 禁苑只有文献四至（东距浐，北枕渭，西包汉长安城，南接都城），范围是示意。
- 地形地名的位置取今日地势大致所在，可信度低。
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
OSM_CONTEXT = os.path.join(HERE, "..", "cities", "tang-changan", "osm", "context.json")

ODBL = "OpenStreetMap 贡献者（ODbL）"


def feat(gtype, coords, **props):
    return {"type": "Feature", "properties": props, "geometry": {"type": gtype, "coordinates": coords}}


def merge_lines(lines):
    """把首尾相接的折线连成尽量长的线（方便沿线排字）。"""
    lines = [list(map(tuple, l)) for l in lines]
    merged = True
    while merged:
        merged = False
        for i in range(len(lines)):
            for j in range(len(lines)):
                if i == j:
                    continue
                a, b = lines[i], lines[j]
                if a[-1] == b[0]:
                    lines[i] = a + b[1:]
                elif a[-1] == b[-1]:
                    lines[i] = a + b[::-1][1:]
                elif a[0] == b[-1]:
                    lines[i] = b + a[1:]
                elif a[0] == b[0]:
                    lines[i] = b[::-1] + a[1:]
                else:
                    continue
                del lines[j]
                merged = True
                break
            if merged:
                break
    return [[list(p) for p in l] for l in lines]


RIVER_NOTE = {
    "渭河": "今渭河河道。唐代渭河在今河道以南（自汉唐以来渭河在西安以北逐渐北移），唐禁苑“北枕渭”，指的是唐时河道，不是这条线。",
    "浐河": "今浐河河道。唐禁苑“东距浐”；唐浐水大体也在此一线，但具体河道已有变迁。",
    "灞河": "今灞河河道。唐灞桥、灞上在今灞桥区一带，唐代河道与今河道不尽相同。",
    "沣河": "今沣河河道。周丰镐二京在沣河两岸；唐代河道与今不尽相同。",
    "潏河": "今潏河河道。唐代潏水河道与今不尽相同。",
    "皂河": "今皂河河道（部分为人工整治河道）。唐代此处的水道与今不同。",
}


def build():
    with open(OSM_CONTEXT, encoding="utf-8") as f:
        osm = json.load(f)
    feats = []
    by = {}
    ways = {}
    for r in osm["rivers"]:
        by.setdefault(r["name"], []).append(r["coords"])
        ways.setdefault(r["name"], []).append(r["osm_way"])
    for name in ["渭河", "灞河", "浐河", "沣河", "潏河", "皂河"]:
        if name not in by:
            continue
        lines = merge_lines(by[name])
        feats.append(feat(
            "MultiLineString", lines,
            kind="river-modern", name=name, label="今" + name,
            note=RIVER_NOTE[name],
            src=ODBL + "，OSM way " + "、".join(str(w) for w in sorted(ways[name])) + "；数据日期 " + osm["osm_timestamp"][:10],
            confidence="今河道（实测）；与唐代河道不同",
            basis="今日测绘，非唐代"))
    walls = [w["coords"] for w in osm["weiyang"] if w["kind"] == "citywalls"]
    feats.append(feat(
        "MultiLineString", merge_lines(walls),
        kind="han-wall", name="汉未央宫宫墙遗址",
        note="西汉未央宫宫墙遗址（今汉长安城未央宫国家考古遗址公园）。唐时汉长安城故城已在禁苑之内。",
        src=ODBL + "，OSM way " + "、".join(str(w["osm_way"]) for w in osm["weiyang"] if w["kind"] == "citywalls"),
        confidence="位置：高（遗址测绘）", basis="今日遗址测绘"))
    feats.append(feat(
        "Point", [108.877, 34.318],
        kind="context-label", name="汉长安城故址", label="汉长安城故址",
        note="西汉都城。唐时在长安城西北，属禁苑（《唐两京城坊考》卷一：禁苑“西包汉长安城”）。汉城外郭未在 OSM 完整测绘，本图只标大致位置，不画城墙。",
        src="唐两京城坊考卷一；位置据今汉长安城遗址", confidence="低（只标大致位置）", size="m"))
    # 禁苑：文献四至，范围示意
    s, n, w, e = 34.2831, 34.372, 108.838, 109.022
    feats.append(feat(
        "Polygon", [[[w, s], [e, s], [e, n], [w, n], [w, s]]],
        kind="jinyuan", name="禁苑",
        note="《唐两京城坊考》卷一：禁苑“东距浐，北枕渭，西包汉长安城，南接都城；东西二十七里，南北二十三里”。"
             "本图按四至画一个矩形示意：南边取外郭城北墙一线，东边近今浐河，西边包住汉长安城，北边取在今渭河以南（唐代渭河在今河道以南，确切位置不明）。"
             "按唐里约 530 米计，东西约 14.3 公里、南北约 12.2 公里，与本图示意框的比例并不完全一致。",
        src="唐两京城坊考卷一；长安志卷六", confidence="低：只有文献四至，边界为示意",
        start=582, end=904, date_cert="约",
        date_note="隋为大兴苑，唐为禁苑；天宝元年（742）时存在"))
    feats.append(feat(
        "Point", [108.93, 34.345], kind="context-label", name="禁苑", label="禁苑（范围示意）",
        note=feats[-1]["properties"]["note"], src="唐两京城坊考卷一", confidence="低", size="l"))
    TERRAIN = [
        ("龙首原", [108.925, 34.300], "龙首原自东南向西北横亘于长安城北，大明宫即建于龙首原南沿（《长安志》《唐两京城坊考》记大明宫据龙首山）。地名位置取今地势大致所在。"),
        ("乐游原", [108.981, 34.229], "乐游原在城东南升平坊、新昌坊一带，青龙寺即在原上（《长安志》卷八）。地名位置取今地势大致所在。"),
        ("白鹿原", [109.12, 34.205], "白鹿原在浐水、灞水之间，长安城东南。地名位置取今地势大致所在。"),
        ("少陵原", [108.985, 34.158], "少陵原在长安城南、潏水与浐水之间。地名位置取今地势大致所在。"),
        ("终南山", [108.93, 34.03], "终南山即秦岭北麓，在长安城正南。地名位置取今地势大致所在。"),
    ]
    for name, ll, note in TERRAIN:
        feats.append(feat("Point", ll, kind="terrain-label", name=name, label=name, note=note,
                          src="长安志、雍录；位置据今地形", confidence="低（地名示意）"))
    return feats
