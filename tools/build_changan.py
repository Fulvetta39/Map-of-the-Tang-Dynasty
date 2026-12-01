#!/usr/bin/env python3
"""
唐长安城复原图数据生成脚本
================================

从 cities/tang-changan/ 下的文本数据（wards.csv、sites.csv）和本文件中写明的
几何参数，生成网页使用的 GeoJSON（site/data/tang-changan/*.geojson），
并输出校准点检验表（cities/tang-changan/CALIBRATION.md）。

只用 Python 标准库，运行：  python3 tools/build_changan.py

几何模型说明（详见 cities/tang-changan/SOURCES.md）：
  * 建一个以“米”为单位的局部平面坐标系：
      x 轴向东，x = 0 为全城南北中轴线（朱雀大街—承天门—太极宫中线）；
      y 轴向北，y = 0 为皇城南墙（今西安明城墙南墙一线，含光门遗址处）。
  * 城墙、宫城、皇城的位置由考古实测尺寸和现存遗址的现代坐标共同确定；
  * 坊与街的划分：用考古实测范围 + 《长安志》所记各列坊宽比例，
    在已定位的城墙之间按比例排布。
  * 再把局部坐标换算成 WGS84 经纬度（与 OpenStreetMap 等现代底图一致）。
"""

import csv
import json
import math
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "cities", "tang-changan")
OUT = os.path.join(ROOT, "site", "data", "tang-changan")

# ---------------------------------------------------------------------------
# 1. 坐标原点（现代坐标锚点，来源见 SOURCES.md §2）
# ---------------------------------------------------------------------------
# 中轴线经度：两条独立证据
#   (a) 太极宫东界在今北大街（维基百科“太极宫”条），北大街经度≈108.9424；
#       太极宫东西宽 1285 米 → 中线 = 108.9424 − 642.5 米 ≈ 108.9351
#   (b) 天坛（圜丘）遗址在明德门东约 950 米；圜丘遗址经度 108.94535（OSM）
#       → 明德门 / 中轴 ≈ 108.9351
LNG0 = 108.9351
# 皇城南墙纬度：唐皇城含光门遗址保存在明城墙南墙内，
#   含光门遗址博物馆 34.25332（OSM node 8086380624）
LAT0 = 34.2533

# 外郭城墙（现代坐标，取自西安“唐城墙遗址公园”带状绿地中线，OSM）
LNG_WEST_WALL = 108.8842   # OSM way 28463051 / 28483307，108.8835–108.8849
LNG_EAST_WALL = 108.9884   # OSM way 401519557，108.9879–108.9889
LAT_SOUTH_WALL = 34.2061   # OSM way 969143236 / relation 18477799，34.2056–34.2066
LAT_NORTH_WALL = 34.2831   # 折中：宫城北墙推算 34.2834；大明宫丹凤门遗址 34.2828


def m_per_deg_lat(lat):
    p = math.radians(lat)
    return 111132.92 - 559.82 * math.cos(2 * p) + 1.175 * math.cos(4 * p)


def m_per_deg_lng(lat):
    p = math.radians(lat)
    return 111412.84 * math.cos(p) - 93.5 * math.cos(3 * p)


MLAT = m_per_deg_lat(LAT0)


def to_lnglat(x, y):
    lat = LAT0 + y / MLAT
    lng = LNG0 + x / m_per_deg_lng(lat)
    return [round(lng, 6), round(lat, 6)]


def to_xy(lng, lat):
    y = (lat - LAT0) * MLAT
    x = (lng - LNG0) * m_per_deg_lng(lat)
    return x, y


# ---------------------------------------------------------------------------
# 2. 主要尺寸（米）
# ---------------------------------------------------------------------------
# 宫城/皇城：考古实测（中国科学院考古研究所 1960 年代勘测，见 SOURCES.md）
PALACE_W_YETING = 702.5     # 掖庭宫东西宽
PALACE_W_TAIJI = 1285.0     # 太极宫东西宽
PALACE_W_DONGGONG = 832.8   # 东宫东西宽（三者合计 2820.3 = 宫城、皇城东西宽）
IMPERIAL_NS = 1843.6        # 皇城南北（含与宫城间的横街）
HENGJIE_W = 220.0           # 宫城、皇城间横街宽（常引考古数据）

X_IMP_W = -(PALACE_W_YETING + PALACE_W_TAIJI / 2)      # 宫城/皇城西墙  -1345.0
X_IMP_E = PALACE_W_TAIJI / 2 + PALACE_W_DONGGONG       # 宫城/皇城东墙  +1475.3
X_TAIJI_W = -PALACE_W_TAIJI / 2
X_TAIJI_E = PALACE_W_TAIJI / 2

Y_IMP_S = 0.0
Y_PAL_S = IMPERIAL_NS
Y_N_WALL = to_xy(LNG0, LAT_NORTH_WALL)[1]
Y_S_WALL = to_xy(LNG0, LAT_SOUTH_WALL)[1]
X_W_WALL = to_xy(LNG_WEST_WALL, LAT0)[0]
X_E_WALL = to_xy(LNG_EAST_WALL, LAT0)[0]

# 街道宽度：考古所见“通城门的六条大街百米以上；其余 35–65 米；顺城街 20–25 米；
# 朱雀大街 150–155 米（2020 年代五桥处实测 130 米）”
ZHUQUE_W = 150.0
MAIN_STREET_W = 120.0       # 春明—金光、通化—开远大街，启夏门、安化门大街（取值）
YANXING_W = 55.0            # 延兴—延平大街，较其余五条主干道窄（宿白 1978）
STREET_W = 45.0             # 一般坊间街（35–65 米取中）
SHUNCHENG_W = 20.0          # 顺城街
OUTER_WALL_HALF = 6.0       # 郭城墙基宽约 12 米（2016 年北墙发掘基宽 8.5–9 米）
IMP_WALL_HALF = 9.0         # 皇城、宫城墙半厚（取值）

# 皇城两侧坊南北最大 838 米（考古：坊南北 500–838 米）
ROW_BESIDE_IMPERIAL = 838.0

# 丹凤门街宽 176 米；丹凤门遗址经度 108.95950（OSM way 280412702）
DANFENG_X = to_xy(108.95950, LAT_NORTH_WALL)[0]
DANFENG_ST_W = 176.0

# 大明宫（马得志 1959 年发掘报告常引数据；本项目未直接核对原报告）
DAMING_S = 1674.0   # 南墙（郭城北墙东段）
DAMING_W = 2256.0   # 西墙
DAMING_N = 1135.0   # 北墙
DAMING_E_BEND_Y = 1050.0  # 东墙由东南角北行约此距离后斜折向西北（示意）

# 兴庆宫：东西 1080、南北 1250 米（陕西省文管会考古探测）
XINGQING_NS = 1250.0

# 东、西市：南北约 1025、东西约 927 米
MARKET_NS = 1025.0
MARKET_EW = 927.0

# ---------------------------------------------------------------------------
# 3. 列（东西方向）
# ---------------------------------------------------------------------------
# 《长安志》卷七：“朱雀街东第一坊东西三百五十步，第二坊东西四百五十步，
# 次东三坊东西各六百五十步”——皇城以南、朱雀街两侧的两列较窄。
# 皇城以南的两列夹在朱雀大街与“皇城东/西第一街”（启夏门/安化门大街）之间，
# 两列宽度按《长安志》350:450 分配；外侧三列在该街与郭城墙之间均分。


def columns():
    cols = {}
    # 东侧
    inner_e0 = ZHUQUE_W / 2
    inner_e1 = X_IMP_E + IMP_WALL_HALF            # 启夏门大街西侧
    span = inner_e1 - inner_e0 - STREET_W
    w1 = span * 350 / 800
    w2 = span * 450 / 800
    cols["E1"] = (inner_e0, inner_e0 + w1)
    cols["E2"] = (inner_e0 + w1 + STREET_W, inner_e1)
    outer0 = inner_e1 + MAIN_STREET_W
    outer1 = X_E_WALL - OUTER_WALL_HALF - SHUNCHENG_W
    w = (outer1 - outer0 - 2 * STREET_W) / 3
    for i, c in enumerate(["E3", "E4", "E5"]):
        a = outer0 + i * (w + STREET_W)
        cols[c] = (a, a + w)
    # 西侧（镜像，但皇城西墙离中轴 1345 米，比东墙近）
    inner_w0 = -ZHUQUE_W / 2
    inner_w1 = X_IMP_W - IMP_WALL_HALF
    span = inner_w0 - inner_w1 - STREET_W
    w1 = span * 350 / 800
    cols["W1"] = (inner_w0 - w1, inner_w0)
    cols["W2"] = (inner_w1, inner_w0 - w1 - STREET_W)
    outer0 = inner_w1 - MAIN_STREET_W
    outer1 = X_W_WALL + OUTER_WALL_HALF + SHUNCHENG_W
    w = (outer0 - outer1 - 2 * STREET_W) / 3
    for i, c in enumerate(["W3", "W4", "W5"]):
        b = outer0 - i * (w + STREET_W)
        cols[c] = (b - w, b)
    return cols


# ---------------------------------------------------------------------------
# 4. 行（南北方向，1 = 最北，13 = 最南）
# ---------------------------------------------------------------------------
# 《长安志》：皇城东西各三列坊“南北皆一十三坊”；皇城之南“南北九坊”。
# 第 1–4 行在宫城、皇城两侧；第 5–13 行在皇城以南。
# 春明门—金光门大街在皇城南墙之前（东市北街东出春明门）；
# 通化门—开远门大街对宫城、皇城间横街（延喜门“直东当外郭之通化门”）；
# 延兴门—延平门大街暂定在第 7、8 行之间（据《唐两京城坊考》卷三对
# 元稹出延兴门“经新昌之北”的推断；中等可信度）。


def rows():
    r = {}
    r[4] = (-IMP_WALL_HALF, -IMP_WALL_HALF + ROW_BESIDE_IMPERIAL)
    r[3] = (r[4][1] + STREET_W, r[4][1] + STREET_W + ROW_BESIDE_IMPERIAL)
    tonghua = (r[3][1], r[3][1] + MAIN_STREET_W)
    top = Y_N_WALL - OUTER_WALL_HALF - SHUNCHENG_W
    h = (top - tonghua[1] - STREET_W) / 2
    r[2] = (tonghua[1], tonghua[1] + h)
    r[1] = (r[2][1] + STREET_W, top)
    # 皇城以南九行
    north = -IMP_WALL_HALF - MAIN_STREET_W
    south = Y_S_WALL + OUTER_WALL_HALF + SHUNCHENG_W
    streets = [STREET_W] * 8
    streets[2] = YANXING_W  # 第 7|8 行之间
    h = (north - south - sum(streets)) / 9
    y = north
    for i in range(9):
        r[5 + i] = (y - h, y)
        if i < 8:
            y = y - h - streets[i]
    streets_ew = {
        "chunming": (-IMP_WALL_HALF - MAIN_STREET_W, -IMP_WALL_HALF),
        "tonghua": tonghua,
        "yanxing": (r[8][1], r[7][0]),
    }
    return r, streets_ew


COLS = columns()
ROWS, EW = rows()


def rect(x0, y0, x1, y1):
    pts = [(x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0)]
    return [[to_lnglat(x, y) for x, y in pts]]


def poly(pts):
    pts = list(pts)
    if pts[0] != pts[-1]:
        pts.append(pts[0])
    return [[to_lnglat(x, y) for x, y in pts]]


def feat(geom_type, coords, **props):
    return {"type": "Feature", "properties": props,
            "geometry": {"type": geom_type, "coordinates": coords}}


def point(x, y, **props):
    return feat("Point", to_lnglat(x, y), **props)


def line(pts, **props):
    return feat("LineString", [to_lnglat(x, y) for x, y in pts], **props)


def fc(features):
    return {"type": "FeatureCollection", "features": features}


# ---------------------------------------------------------------------------
# 时间维度：每个地物带 start / end（公元年，含端点）、date_cert（确 / 约 / 推 / 未详）、
# names（[起, 止, 名称] 列表，用于改名）与 date_note（年代依据）。
# 全城存续：隋开皇二年（582）筑大兴城，天祐元年（904）朱全忠毁长安、迁都洛阳。
# ---------------------------------------------------------------------------
CITY_START, CITY_END = 582, 904
CITY_DATE_NOTE = "隋开皇二年（582）营建大兴城，唐因之；天祐元年（904）朱全忠迫昭宗东迁，毁长安宫室民居"


def parse_names(text):
    out = []
    for part in [t for t in (text or "").split("|") if t]:
        rng, name = part.split(":", 1)
        a, b = rng.split("-")
        out.append([int(a), int(b), name])
    return out


def T(start=CITY_START, end=CITY_END, cert="确", names=None, note=None):
    d = {"start": start, "end": end, "date_cert": cert}
    if names:
        d["names"] = parse_names(names) if isinstance(names, str) else names
    d["date_note"] = note if note is not None else (CITY_DATE_NOTE if (start, end) == (CITY_START, CITY_END) else "")
    return d


def timed(f, **t):
    f["properties"].update(T(**t))
    return f


# ---------------------------------------------------------------------------
# 5. 坊
# ---------------------------------------------------------------------------
INNER_COLS = {"E1", "E2", "W1", "W2"}
SIDE_NAME = {"E": "朱雀街东", "W": "朱雀街西"}
COL_STREET = {
    "E1": "朱雀门街东第一街", "E2": "朱雀门街东第二街",
    "E3": "朱雀门街东第三街（皇城东第一街）", "E4": "朱雀门街东第四街（皇城东第二街）",
    "E5": "朱雀门街东第五街（皇城东第三街）",
    "W1": "朱雀门街西第一街", "W2": "朱雀门街西第二街",
    "W3": "朱雀门街西第三街（皇城西第一街）", "W4": "朱雀门街西第四街（皇城西第二街）",
    "W5": "朱雀门街西第五街（皇城西第三街）",
}
XINGQING = None  # 兴庆宫范围（局部坐标），在 build_palaces 中设定
WARD_TWO = {}    # 坊名 -> 是否只有东西二门（皇城以南四列）

# 坊内格局（宿白 1978“坊分十六区”；布政坊 2026 年发掘：十字街南北向街宽 10.8–11.1 米）
#   大十字街把坊分为四区，每区再由小十字巷分为四小区，共十六区。
#   皇城以南四列坊只开东西二门，只有横街（长安志卷七）；其南北中线按小巷处理（示意）。
#   文献中“西南隅”“南门之东”等方位即对应十六区中的某一区。
WARD_ST = 12.0   # 坊内大十字街宽（考古 10.8–15 米，取 12）
WARD_LANE = 6.0  # 小巷宽（未见实测，示意）


def _halves(a, b, mid_w):
    m = (a + b) / 2
    out = []
    for lo, hi in ((a, m - mid_w / 2), (m + mid_w / 2, b)):
        c = (lo + hi) / 2
        out += [(lo, c - WARD_LANE / 2), (c + WARD_LANE / 2, hi)]
    return out


def ward_cells(bx, two_gates):
    """十六区：返回 cells[i][j]（i 自西向东 0–3，j 自南向北 0–3）的矩形。"""
    x0, y0, x1, y1 = bx
    xs = _halves(x0, x1, WARD_LANE if two_gates else WARD_ST)
    ys = _halves(y0, y1, WARD_ST)
    return [[(xs[i][0], ys[j][0], xs[i][1], ys[j][1]) for j in range(4)] for i in range(4)]


def build_ward_details(wards):
    """坊内十字街、小巷（面）与坊门（点），时间随所属坊。"""
    streets, gates = [], []
    for f in wards:
        p = f["properties"]
        ring = [to_xy(a, b) for a, b in f["geometry"]["coordinates"][0]]
        x0, x1 = min(q[0] for q in ring), max(q[0] for q in ring)
        y0, y1 = min(q[1] for q in ring), max(q[1] for q in ring)
        two = p.get("gates", "").startswith("东西二门")
        tt = {k: p[k] for k in ("start", "end", "date_cert") if k in p}
        xm, ym = (x0 + x1) / 2, (y0 + y1) / 2
        st = dict(kind="ward-street", name=p["name"] + ("横街" if two else "十字街"), **tt)
        streets.append(feat("Polygon", rect(x0, ym - WARD_ST / 2, x1, ym + WARD_ST / 2), **st))
        if not two:
            streets.append(feat("Polygon", rect(xm - WARD_ST / 2, y0, xm + WARD_ST / 2, y1), **st))
        xs = _halves(x0, x1, WARD_LANE if two else WARD_ST)
        ys = _halves(y0, y1, WARD_ST)
        lane = dict(kind="ward-lane", name="巷（示意）", **tt)
        for k in (0, 2):
            xl = xs[k][1] + WARD_LANE / 2
            streets.append(feat("Polygon", rect(xl - WARD_LANE / 2, y0, xl + WARD_LANE / 2, y1), **lane))
            yl = ys[k][1] + WARD_LANE / 2
            streets.append(feat("Polygon", rect(x0, yl - WARD_LANE / 2, x1, yl + WARD_LANE / 2), **lane))
        if two:
            streets.append(feat("Polygon", rect(xm - WARD_LANE / 2, y0, xm + WARD_LANE / 2, y1), **lane))
        dirs = [("东门", x1, ym), ("西门", x0, ym)] + ([] if two else [("南门", xm, y0), ("北门", xm, y1)])
        for d, gx, gy in dirs:
            gates.append(point(gx, gy, kind="ward-gate", name=p["name"].replace("（十王宅）", "") + d, **tt))
    return streets, gates


def ward_rect(col, row, part, whole=False):
    x0, x1 = COLS[col]
    y0, y1 = ROWS[row]
    if part == "W":
        x1 = DANFENG_X - DANFENG_ST_W / 2
    elif part == "E":
        x0 = DANFENG_X + DANFENG_ST_W / 2
    if col == "E5" and row == 3 and not whole:  # 永嘉坊南半入兴庆宫
        y0 = -IMP_WALL_HALF + XINGQING_NS + STREET_W / 2
    return x0, y0, x1, y1


def load_csv(name):
    with open(os.path.join(SRC, name), encoding="utf-8") as f:
        return list(csv.DictReader(f))


def build_wards(sites_by_ward):
    wards, inner, labels = [], [], []
    ward_boxes = {}
    for w in load_csv("wards.csv"):
        col, row, part = w["col"], int(w["row"]), w["part"]
        x0, y0, x1, y1 = ward_rect(col, row, part)
        ward_boxes[w["name"]] = (x0, y0, x1, y1)
        two_gates = col in INNER_COLS and row >= 5
        WARD_TWO[w["name"]] = two_gates
        side = col[0]
        props = {
            "kind": "ward",
            "name": w["name"],
            "name_trad": w["name_trad"],
            "alias": w["alias"],
            "others": [s for s in w["others"].split(";") if s],
            "position": f"{COL_STREET[col]} · 从北第 {row} 坊" + ("（丹凤门街西）" if part == "W" else "（丹凤门街东）" if part == "E" else ""),
            "county": "万年县" if side == "E" else "长安县",
            "gates": "东西二门，中有横街" if two_gates else "四门，内有十字街",
            "size_m": f"约 {x1 - x0:.0f} × {y1 - y0:.0f} 米（东西 × 南北，模型值）",
            "src": w["src"],
            "confidence": "坊名与相对位置：高（两部文献一致）；边界：中（按实测范围比例排布，误差约 ±50–100 米）",
        }
        if w["name"] == "入苑坊（十王宅）":
            props["confidence"] = "位置：高；坊名：中（文献只称“从北第一坊”）"
        tt = dict(names=w.get("names") or None, note=w.get("date_note") or None)
        if part:  # 丹凤门街开通后分出的半坊
            tt.update(start=662, cert="约", note="龙朔二年（662）扩建大明宫、开丹凤门街后，坊被街分为东西两半（年份取大明宫扩建之年，约数）")
        if col == "E5" and row == 3:
            tt.update(start=726, cert="约", note="开元十四年（726）前后扩建兴庆宫，永嘉坊南半入宫（年份为约数）")
        if w["name"] == "入苑坊（十王宅）":
            tt.update(cert="约", note="此坊何时筑入禁苑未详；开元中（约 725）于此建十王宅，后增为十六宅")
        tprops = T(**{k: v for k, v in tt.items() if v is not None})
        props.update(tprops)
        wards.append(feat("Polygon", rect(x0, y0, x1, y1), **props))
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        labels.append(point(cx, cy, kind="ward-label", name=w["name"].replace("（十王宅）", ""), **tprops))
        # 改变之前的整坊
        whole = None
        if col == "E3" and row in (1, 2) and part == ("E" if row == 1 else "W"):
            whole = (row, "翊善坊" if row == 1 else "永昌坊")
        if col == "E5" and row == 3:
            whole = (row, "永嘉坊")
        if whole:
            wx0, wy0, wx1, wy1 = ward_rect(col, row, "", whole=True)
            end = 661 if col == "E3" else 725
            wp = dict(props, name=whole[1], position=f"{COL_STREET[col]} · 从北第 {row} 坊", others=[],
                      size_m=f"约 {wx1 - wx0:.0f} × {wy1 - wy0:.0f} 米（东西 × 南北，模型值）", alias="")
            wp.update(T(end=end, cert="约", note=f"{end + 1} 年前后坊界改变之前的整坊（年份为约数）"))
            wards.append(feat("Polygon", rect(wx0, wy0, wx1, wy1), **wp))
            labels.append(point((wx0 + wx1) / 2, (wy0 + wy1) / 2, kind="ward-label", name=whole[1], **T(end=end, cert="约")))
            ward_boxes.setdefault(whole[1], (wx0, wy0, wx1, wy1))
    # 隆庆坊（兴庆坊）：开元二年（714）以玄宗旧宅所在之坊建兴庆宫
    x0, x1 = COLS["E5"]
    y0, y1 = ROWS[4]
    tp = T(end=713, cert="确", names="582-711:隆庆坊|712-713:兴庆坊",
           note="本名隆庆坊，玄宗即位（712）避讳改兴庆坊；开元二年（714）以玄宗藩邸所在之坊建兴庆宫")
    wards.append(feat("Polygon", rect(x0, y0, x1, y1), kind="ward", name="兴庆坊", name_trad="興慶坊",
                      alias="本名隆庆坊", others=["五王宅（玄宗兄弟藩邸）", "隆庆池（后为龙池）"],
                      position=f"{COL_STREET['E5']} · 从北第 4 坊", county="万年县", gates="四门，内有十字街",
                      size_m=f"约 {x1 - x0:.0f} × {y1 - y0:.0f} 米（东西 × 南北，模型值）", src="长安志卷九；唐两京城坊考卷三",
                      confidence="坊名与相对位置：高；边界：中", **tp))
    labels.append(point((x0 + x1) / 2, (y0 + y1) / 2, kind="ward-label", name="兴庆坊", **tp))
    ward_boxes["兴庆坊"] = (x0, y0, x1, y1)
    return wards, inner, labels, ward_boxes


POS = {
    "SW": (.22, .22), "SE": (.78, .22), "NW": (.22, .78), "NE": (.78, .78),
    "S-E": (.62, .1), "S-W": (.38, .1), "N-E": (.62, .9), "N-W": (.38, .9),
    "W-N": (.1, .62), "W-S": (.1, .38), "E-N": (.9, .62), "E-S": (.9, .38),
    "XN": (.5, .7), "XN-W": (.3, .68), "XN-E": (.7, .68),
    "XS-W": (.3, .32), "XS-E": (.7, .32), "XS-N": (.5, .4),
    "XE-N": (.7, .7), "XW-N": (.3, .7),
    "C": (.5, .5),
}
# 文献方位 -> 十六区（i 自西向东、j 自南向北）
CELL = {
    "SW": (0, 0), "SE": (3, 0), "NW": (0, 3), "NE": (3, 3),
    "S-W": (1, 0), "S-E": (2, 0), "N-W": (1, 3), "N-E": (2, 3),
    "W-S": (0, 1), "W-N": (0, 2), "E-S": (3, 1), "E-N": (3, 2),
    "XN-W": (1, 2), "XN-E": (2, 2), "XS-W": (1, 1), "XS-E": (2, 1),
    "XE-N": (2, 2), "XW-N": (1, 2),
}
REGION = {
    "WHOLE": (0, 0, 1, 1), "HALF-E": (.5, 0, 1, 1), "HALF-W": (0, 0, .5, 1),
    "HALF-S": (0, 0, 1, .5), "MOST": (.25, 0, 1, 1),
}


def build_sites(ward_boxes):
    pts, regions = [], []
    for s in load_csv("sites.csv"):
        box = ward_boxes.get(s["ward"])
        if box is None:
            raise SystemExit(f"sites.csv: 未知坊名 {s['ward']}")
        x0, y0, x1, y1 = box
        props = {k: s[k] for k in ("name", "type", "ward", "phrase", "src", "note")}
        props["kind"] = "site"
        if s["date_cert"] == "未详":
            props.update({"start": None, "end": None, "date_cert": "未详",
                          "date_note": "年代未详。依《长安志》（北宋，主要反映唐中后期情况）列出，未必与所选年份同时存在"})
        else:
            props.update(T(start=int(s["start"]), end=int(s["end"]) if s["end"] else CITY_END,
                           cert=s["date_cert"], names=s["names"] or None, note=s["date_note"]))
        pos = s["pos"]
        if s["lat"] and s["lng"]:
            props["located"] = "现存/遗址实测坐标"
            pts.append(feat("Point", [float(s["lng"]), float(s["lat"])], **props))
            continue
        if pos in REGION:
            a, b, c, d = REGION[pos]
            pad = 12
            rx0, rx1 = x0 + (x1 - x0) * a + pad, x0 + (x1 - x0) * c - pad
            ry0, ry1 = y0 + (y1 - y0) * b + pad, y0 + (y1 - y0) * d - pad
            regions.append(feat("Polygon", rect(rx0, ry0, rx1, ry1), **dict(props, kind="site-area")))
            props["located"] = "按文献所记范围示意"
            # 图标放在范围中线偏北，避开坊名标注（坊名在坊中心）
            pts.append(point((rx0 + rx1) / 2, ry0 + (ry1 - ry0) * (0.72 if pos in ("WHOLE", "MOST", "HALF-E", "HALF-W") else 0.5), **props))
            continue
        if pos in CELL:
            i, j = CELL[pos]
            cx0, cy0, cx1, cy1 = ward_cells(box, WARD_TWO.get(s["ward"], False))[i][j]
            pad = 6
            if s["type"] == "宅":      # 宅第一般不占满一区：取一区的中间约六成（示意）
                dx, dy = (cx1 - cx0) * .2, (cy1 - cy0) * .2
                cx0, cy0, cx1, cy1 = cx0 + dx, cy0 + dy, cx1 - dx, cy1 - dy
            regions.append(feat("Polygon", rect(cx0 + pad, cy0 + pad, cx1 - pad, cy1 - pad), **dict(props, kind="site-area")))
            props["located"] = "按文献所记方位，画在坊内十六区中相应的一区（示意）"
            pts.append(point((cx0 + cx1) / 2, (cy0 + cy1) / 2, **props))
            continue
        u, v = POS[pos]
        props["located"] = "按文献所记方位示意" if pos != "C" else "文献未记方位，置于坊中"
        pts.append(point(x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, **props))
    return pts, regions


# ---------------------------------------------------------------------------
# 6. 宫城、皇城、大明宫、兴庆宫、两市、曲江
# ---------------------------------------------------------------------------

def build_palaces():
    global XINGQING
    f = []
    labels = []
    yn = Y_N_WALL
    f.append(feat("Polygon", rect(X_IMP_W, Y_PAL_S, X_TAIJI_W, yn), kind="palace", name="掖庭宫",
                  note="宫人居所。东西 702.5 米（实测）", src="考古实测；长安志卷六", confidence="中"))
    f.append(feat("Polygon", rect(X_TAIJI_W, Y_PAL_S, X_TAIJI_E, yn), kind="palace", name="太极宫",
                  note="隋大兴宫，唐称“大内”“西内”。东西 1285 米；宫内殿址尚未系统发掘", src="考古实测；维基百科“太极宫”", confidence="外框：高；内部：未发掘"))
    f.append(feat("Polygon", rect(X_TAIJI_E, Y_PAL_S, X_IMP_E, yn), kind="palace", name="东宫",
                  note="太子居所。东西 832.8 米（实测）", src="考古实测", confidence="中"))
    f.append(feat("Polygon", rect(X_IMP_W, Y_IMP_S, X_IMP_E, Y_PAL_S), kind="imperial", name="皇城",
                  note="俗号子城。中央官署与太庙、太社所在。东西 2820.3、南北 1843.6 米（实测）；南、西墙大致为今西安明城墙南、西墙", src="考古实测；长安志卷七", confidence="高"))
    labels.append(point(0, (Y_PAL_S + yn) / 2, kind="area-label", name="太极宫", size="l", **T(cert="约", names="582-709:大兴宫|710-904:太极宫")))
    labels.append(point((X_TAIJI_E + X_IMP_E) / 2, (Y_PAL_S + yn) / 2, kind="area-label", name="东宫", size="m", **T()))
    labels.append(point((X_IMP_W + X_TAIJI_W) / 2, (Y_PAL_S + yn) / 2, kind="area-label", name="掖庭宫", size="m", **T()))
    labels.append(point(0, Y_PAL_S / 2 - 150, kind="area-label", name="皇城", size="l", **T()))
    # 皇城内街：横街、承天门街
    f.append(feat("Polygon", rect(X_IMP_W + IMP_WALL_HALF, Y_PAL_S - HENGJIE_W, X_IMP_E - IMP_WALL_HALF, Y_PAL_S - IMP_WALL_HALF),
                  kind="street-area", name="承天门前横街", note="宫城与皇城之间的横街，宽约 220 米，为全城最宽的街道"))
    f.append(feat("Polygon", rect(-73.5, Y_IMP_S + IMP_WALL_HALF, 73.5, Y_PAL_S - HENGJIE_W),
                  kind="street-area", name="承天门街", note="长安志：东西广百步，南出皇城之朱雀门"))
    # 兴庆宫
    x0, x1 = COLS["E5"]
    XINGQING = (x0, -IMP_WALL_HALF, x1, -IMP_WALL_HALF + XINGQING_NS)
    xq_note = "唐玄宗以藩邸所在隆庆坊（兴庆坊）建宫，开元二年（714）始建，开元十四年（726）前后扩入永嘉坊南半等，开元十六年（728）起在此听政，称“南内”。东西约 1080、南北约 1250 米（考古探测）。正门兴庆门西向；西南隅有勤政务本楼、花萼相辉楼"
    f.append(feat("Polygon", rect(x0, ROWS[4][0], x1, ROWS[4][1]), kind="palace", name="兴庆宫",
                  note=xq_note + "。此为初建时范围（只占兴庆坊一坊，示意）",
                  src="长安志卷九；唐会要", confidence="低（初期范围示意）",
                  **T(714, 725, "约", note="开元二年（714）以兴庆坊建宫；扩建年份为约数")))
    f.append(feat("Polygon", rect(*XINGQING), kind="palace", name="兴庆宫", note=xq_note,
                  src="长安志卷九；维基百科“兴庆宫”（据陕西省文管会考古探测）", confidence="中",
                  **T(726, CITY_END, "约", note="开元十四年（726）前后扩建后的范围")))
    labels.append(point((x0 + x1) / 2, ROWS[4][1] - 300, kind="area-label", name="兴庆宫", size="l", **T(714, CITY_END, "确")))
    # 大明宫
    xw = X_IMP_E
    pts = [(xw, yn), (xw + DAMING_S, yn), (xw + DAMING_S, yn + DAMING_E_BEND_Y),
           (xw + DAMING_N, yn + DAMING_W), (xw, yn + DAMING_W)]
    f.append(feat("Polygon", poly(pts), kind="palace", name="大明宫",
                  note="贞观八年始建永安宫，龙朔二年扩建为大明宫，称“东内”，高宗以后主要朝会之所。西墙 2256、北墙 1135、南墙 1674 米（常引考古数据）；东墙北段斜折，此处形状为示意。西墙与宫城东墙大致在一条直线上（与今大明宫遗址公园西界吻合）",
                  src="马得志《唐长安大明宫》（1959）常引数据；OSM 大明宫国家遗址公园范围核对", confidence="中（东墙形状低）"))
    labels.append(point(xw + 420, yn + 560, kind="area-label", name="大明宫", size="l"))
    # 两市
    for name, col, note, src in [
        ("东市", "E4", "隋曰都会市。南北居二坊之地，四面各开二门，内有井字形街道，分为九区；四面街各广百步。市内有东市局、平准局，东北隅有放生池", "长安志卷八；考古勘探（2015 年确认九宫格局）"),
        ("西市", "W4", "隋曰利人市，又称金市。南北尽两坊之地，市内有西市局、平准局、放生池；胡商云集", "长安志卷十；考古发掘（1959–1962）"),
    ]:
        bx0, bx1 = COLS[col]
        by0, by1 = ROWS[6][0], ROWS[5][1]
        cx, cy = (bx0 + bx1) / 2, (by0 + by1) / 2
        mx0, mx1 = cx - MARKET_EW / 2, cx + MARKET_EW / 2
        my0, my1 = cy - MARKET_NS / 2, cy + MARKET_NS / 2
        f.append(feat("Polygon", rect(mx0, my0, mx1, my1), kind="market", name=name, note=note,
                      size_m="南北约 1025、东西约 927 米", src=src, confidence="位置：高；边界：中"))
        labels.append(point(cx, cy + 120, kind="area-label", name=name, size="l"))
    # 曲江、芙蓉园
    x0, x1 = COLS["E5"]
    f.append(feat("Polygon", rect(x0, ROWS[13][0], x1, ROWS[12][1]), kind="park", name="曲江·芙蓉园",
                  note="郭城东南隅，原为两坊之地，唐代为曲江池与芙蓉园（禁苑）。曲江池一半在城内、一半在城外，此处城墙走向不明（以虚线表示）",
                  src="唐两京城坊考卷三；宿白 1978", confidence="低（范围示意）"))
    labels.append(point((x0 + x1) / 2, ROWS[12][1] - 180, kind="area-label", name="芙蓉园", size="m"))
    # 大慈恩寺 → 已在 sites 中
    return f, labels


def ellipse(cx, cy, rx, ry, n=36):
    pts = [(cx + rx * math.cos(2 * math.pi * i / n), cy + ry * math.sin(2 * math.pi * i / n)) for i in range(n)]
    return poly(pts)


# ---------------------------------------------------------------------------
# 7. 城墙与城门
# ---------------------------------------------------------------------------

def build_walls_gates():
    walls, gates = [], []
    xw, xe, ys, yn = X_W_WALL, X_E_WALL, Y_S_WALL, Y_N_WALL
    qx0 = COLS["E5"][0] - STREET_W / 2
    walls.append(line([(qx0, ys), (xw, ys), (xw, yn), (xe, yn), (xe, ROWS[11][0] - STREET_W / 2)],
                      kind="outer-wall", name="外郭城墙",
                      note=f"夯土版筑，墙基宽约 9–12 米。考古实测东西 9721 米、南北 8651.7 米，周长约 36.7 公里；本图按今唐城墙遗址公园等遗址定位，东西约 {xe - xw:.0f} 米、南北约 {yn - ys:.0f} 米（相差约 1%）",
                      src="考古实测；OpenStreetMap 唐城墙遗址公园", confidence="高"))
    walls.append(line([(xe, ROWS[11][0] - STREET_W / 2), (xe, ys), (qx0, ys)], kind="outer-wall-uncertain", name="外郭城墙（曲江段，走向不明）",
                      note="东南隅曲江池跨城内外，此段城墙走向不明，虚线示意", confidence="低"))
    # 宫城、皇城墙
    walls.append(line([(X_IMP_W, Y_IMP_S), (X_IMP_E, Y_IMP_S), (X_IMP_E, yn)], kind="inner-wall", name="皇城、宫城东墙/南墙"))
    walls.append(line([(X_IMP_W, Y_IMP_S), (X_IMP_W, yn)], kind="inner-wall", name="皇城、宫城西墙"))
    walls.append(line([(X_IMP_W, Y_PAL_S), (X_IMP_E, Y_PAL_S)], kind="inner-wall", name="宫城南墙"))
    walls.append(line([(X_TAIJI_W, Y_PAL_S), (X_TAIJI_W, yn)], kind="inner-wall", name="太极宫西墙"))
    walls.append(line([(X_TAIJI_E, Y_PAL_S), (X_TAIJI_E, yn)], kind="inner-wall", name="太极宫东墙"))
    # 夹城（开元十四年筑北段通大明宫，二十年筑南段通芙蓉园）
    jx = xe - OUTER_WALL_HALF - 12
    walls.append(line([(jx, yn), (jx, ROWS[12][1])], kind="jiacheng", name="夹城",
                      note="玄宗时沿郭城东墙内侧筑复壁为夹道：开元十四年北通大明宫，二十年南至曲江芙蓉园。宿白：复壁与东墙平行，春明门附近间距约 10 米", src="宿白 1978", confidence="中"))

    ew = EW
    def gy(key):
        a, b = ew[key]
        return (a + b) / 2
    s_e = COLS["E2"][1] + MAIN_STREET_W / 2   # 启夏门大街中线
    s_w = COLS["W2"][0] - MAIN_STREET_W / 2   # 安化门大街中线
    c34 = (COLS["W3"][0] + COLS["W4"][1]) / 2
    c45 = (COLS["W4"][0] + COLS["W5"][1]) / 2
    G = [
        ("明德门", 0, ys, "南", "外郭城正南门，五门道（其余城门三门道）。北当皇城朱雀门，南出抵终南山", "长安志卷七；宿白 1978", "高"),
        ("启夏门", s_e, ys, "南", "南面东门。北当朱雀街东第三街（皇城东第一街）", "长安志卷七、卷八", "高"),
        ("安化门", s_w, ys, "南", "南面西门，一门三道；2019–2022 年发掘，出永徽五年铭文砖", "长安志卷七；韩建华 2024", "高"),
        ("通化门", xe, gy("tonghua"), "东", "东面北门。西直皇城延喜门。门东七里长乐坡有长乐驿", "长安志卷七", "高"),
        ("春明门", xe, gy("chunming"), "东", "东面中门。东市北街东出春明门", "长安志卷七、卷八", "高"),
        ("延兴门", xe, gy("yanxing"), "东", "东面南门。所在横街暂定于靖恭、新昌二坊之北（据唐两京城坊考推断）", "长安志卷七；唐两京城坊考卷三", "中"),
        ("开远门", xw, gy("tonghua"), "西", "西面北门。东当皇城安福门；丝路西去起点，门外立堠云“西去安西九千九百里”", "长安志卷七；唐两京城坊考卷四", "高"),
        ("金光门", xw, gy("chunming"), "西", "西面中门。西出趣昆明池", "长安志卷七", "高"),
        ("延平门", xw, gy("yanxing"), "西", "西面南门。与延兴门东西相对", "长安志卷七", "中"),
        ("芳林门", s_w, yn, "北", "北面东门，隋曰华林门，北入禁苑。南出直通安化门", "长安志卷七；唐两京城坊考卷四", "高"),
        ("景曜门", c34, yn, "北", "北面中门（据唐两京城坊考；长安志四库本只记二门，且将光化门系于皇城西第二街）", "唐两京城坊考卷二", "中"),
        ("光化门", c45, yn, "北", "北面西门，西北出趣汉长安故城", "长安志卷七；唐两京城坊考卷二", "中"),
        ("兴安门", s_e, yn, "北", "大明宫南面西门。北当朱雀街东第三街", "长安志卷八", "中"),
        ("建福门", to_xy(108.95474, 34.2839)[0], yn, "北", "大明宫南面，丹凤门之西。位置据今遗址公园“建福门街”", "OpenStreetMap", "中"),
        ("丹凤门", DANFENG_X, yn, "北", "大明宫正南门，五门道；门南丹凤门大街宽 176 米。遗址已建博物馆保护", "考古发掘；OpenStreetMap", "高"),
        ("望仙门", to_xy(108.96415, 34.2837)[0], yn, "北", "大明宫南面，丹凤门之东。位置据今遗址公园“望仙门街”", "OpenStreetMap", "中"),
        ("延政门", COLS["E4"][0] + 250, yn, "北", "大明宫南面东门，对长乐坊（后改延政坊）。位置示意", "唐两京城坊考卷三", "低"),
        # 皇城、宫城门
        ("朱雀门", 0, Y_IMP_S, "皇城", "皇城正南门", "长安志卷七", "高"),
        ("安上门", -to_xy(108.92769, LAT0)[0], Y_IMP_S, "皇城", "皇城南面东门，与含光门对称", "长安志卷七", "中"),
        ("含光门", to_xy(108.92769, LAT0)[0], Y_IMP_S, "皇城", "皇城南面西门。遗址保存在今西安城墙内，建有含光门遗址博物馆", "考古发掘；OpenStreetMap", "高"),
        ("景风门", X_IMP_E, (ROWS[4][1] + ROWS[3][0]) / 2, "皇城", "皇城东面南门", "长安志卷七", "中"),
        ("延喜门", X_IMP_E, gy("tonghua"), "皇城", "皇城东面北门，直东当外郭之通化门", "长安志卷七", "中"),
        ("顺义门", X_IMP_W, (ROWS[4][1] + ROWS[3][0]) / 2, "皇城", "皇城西面南门", "长安志卷七", "中"),
        ("安福门", X_IMP_W, gy("tonghua"), "皇城", "皇城西面北门，西当外郭之开远门。睿宗先天二年于门外作灯轮", "长安志卷七", "中"),
        ("承天门", 0, Y_PAL_S, "宫城", "宫城（太极宫）正南门，隋曰广阳门，元正、冬至于此受朝", "长安志；考古勘测", "高"),
        ("玄武门", -60, Y_N_WALL, "宫城", "太极宫北门（略偏西），武德九年玄武门之变发生于此", "宿白 1978", "中"),
    ]
    for name, x, y, side, note, src, conf in G:
        gates.append(point(x, y, kind="gate", name=name, side=side, note=note, src=src, confidence=conf))
    return walls, gates


def build_streets():
    labels = []
    lines = []
    def add(name, pts, note, minzoom=13):
        lines.append(line(pts, kind="main-street", name=name, note=note))
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        labels.append(point(sum(xs) / len(xs), sum(ys) / len(ys), kind="street-label", name=name,
                            vertical=abs(xs[0] - xs[-1]) < 1))
    ew = EW
    cy = sum(ew["chunming"]) / 2
    ty = sum(ew["tonghua"]) / 2
    yy = sum(ew["yanxing"]) / 2
    s_e = COLS["E2"][1] + MAIN_STREET_W / 2
    s_w = COLS["W2"][0] - MAIN_STREET_W / 2
    # 朱雀大街标注放在皇城以南
    lines.append(line([(0, Y_IMP_S), (0, Y_S_WALL)], kind="main-street", name="朱雀大街",
                      note="又称朱雀门街、天街。全城南北中轴，宽约 150–155 米（2020 年代五桥处实测 130 米），东属万年县，西属长安县"))
    labels.append(point(0, ROWS[9][1], kind="street-label", name="朱雀大街", vertical=True))
    labels.append(point(0, ROWS[6][1], kind="street-label", name="朱雀大街", vertical=True))
    add("春明门—金光门大街", [(X_W_WALL, cy), (X_E_WALL, cy)], "东西向主干道，经皇城南墙之前")
    add("通化门—开远门大街", [(X_W_WALL, ty), (X_IMP_W, ty)], "东西向主干道（西段），东接皇城安福门")
    add("通化门—开远门大街", [(X_IMP_E, ty), (X_E_WALL, ty)], "东西向主干道（东段），西接皇城延喜门")
    add("延兴门—延平门大街", [(X_W_WALL, yy), (X_E_WALL, yy)], "东西向主干道，较其余五条窄（约 55 米）")
    add("启夏门大街", [(s_e, Y_S_WALL), (s_e, Y_N_WALL)], "即朱雀街东第三街，北至大明宫兴安门")
    add("安化门大街", [(s_w, Y_S_WALL), (s_w, Y_N_WALL)], "即朱雀街西第三街，北至芳林门")
    add("丹凤门大街", [(DANFENG_X, Y_N_WALL), (DANFENG_X, ROWS[2][0])], "丹凤门南出，宽 176 米，分翊善、光宅与永昌、来庭四坊")
    return lines, labels


def build_area():
    """全城范围（底色 = 街道颜色）。"""
    xw, xe, ys, yn = X_W_WALL, X_E_WALL, Y_S_WALL, Y_N_WALL
    return [feat("Polygon", rect(xw, ys, xe, yn), kind="city", name="唐长安城（外郭城）")]


# ---------------------------------------------------------------------------
# 8. 校准检验：现存遗址实测坐标 vs 模型
# ---------------------------------------------------------------------------
ANCHORS = [
    # name, lat, lng, OSM id, expectation (ward name + quadrant or a modelled line)
    ("小雁塔（荐福寺塔院）", 34.24080, 108.93735, "way 1284311674", ("ward", "安仁坊", "西北隅")),
    ("大雁塔（大慈恩寺）", 34.21980, 108.95943, "way 92223044", ("ward", "晋昌坊", "东半")),
    ("大兴善寺（今寺）", 34.22866, 108.93881, "way 972281883", ("ward", "靖善坊", "尽一坊")),
    ("青龙寺（今寺）", 34.23398, 108.98459, "node 310338331", ("ward", "新昌坊", "南门之东")),
    ("勤政务本楼遗址", 34.25340, 108.97786, "way 1395538555", ("palace", "兴庆宫", "西南部南墙")),
    ("大唐西市（西市遗址上）", 34.24800, 108.90335, "way 315443895", ("market", "西市", "")),
    ("含光门遗址博物馆", 34.25332, 108.92769, "node 8086380624", ("line", "皇城南墙", Y_IMP_S)),
    ("隋大兴唐长安城宫城南墙遗址", 34.26991, 108.92598, "node 11986529728", ("line", "宫城南墙", Y_PAL_S)),
    ("丹凤门遗址", 34.28283, 108.95950, "way 280412702", ("line", "郭城北墙", Y_N_WALL)),
    ("圜丘（天坛）遗址", 34.20268, 108.94535, "way 941637853", ("text", "文献：明德门东约 950 米、城外", None)),
]


def calibration(ward_boxes, palaces):
    rows_md = ["| 遗址（现代坐标来源） | 纬度, 经度 | 文献/考古所记位置 | 模型中的位置 | 结果 |", "|---|---|---|---|---|"]
    named = {p["properties"]["name"]: p for p in palaces}
    for name, lat, lng, osm, exp in ANCHORS:
        x, y = to_xy(lng, lat)
        kind, target, detail = exp
        if kind == "ward":
            x0, y0, x1, y1 = ward_boxes[target]
            u, v = (x - x0) / (x1 - x0), (y - y0) / (y1 - y0)
            inside = 0 <= u <= 1 and 0 <= v <= 1
            res = f"{target}内，东西 {u:.0%}、南北 {v:.0%}（自西南角量）" if inside else f"不在{target}内（u={u:.2f}, v={v:.2f}）"
            ok = "✅" if inside else "⚠️"
            rows_md.append(f"| {name}（OSM {osm}） | {lat}, {lng} | {target}{detail} | {res} | {ok} |")
        elif kind in ("palace", "market"):
            ring = named[target]["geometry"]["coordinates"][0]
            xs = [to_xy(a, b) for a, b in ring]
            x0, x1 = min(p[0] for p in xs), max(p[0] for p in xs)
            y0, y1 = min(p[1] for p in xs), max(p[1] for p in xs)
            u, v = (x - x0) / (x1 - x0), (y - y0) / (y1 - y0)
            inside = 0 <= u <= 1 and 0 <= v <= 1
            rows_md.append(f"| {name}（OSM {osm}） | {lat}, {lng} | {target}{detail} | {'内' if inside else '外'}，东西 {u:.0%}、南北 {v:.0%} | {'✅' if inside else '⚠️'} |")
        elif kind == "line":
            d = y - detail
            rows_md.append(f"| {name}（OSM {osm}） | {lat}, {lng} | 位于{target} | 距模型{target} {d:+.0f} 米（南北向） | {'✅' if abs(d) < 80 else '⚠️'} |")
        else:
            dx = x
            dy = y - Y_S_WALL
            rows_md.append(f"| {name}（OSM {osm}） | {lat}, {lng} | {target} | 距中轴 {dx:+.0f} 米、距南墙 {dy:+.0f} 米 | {'✅' if abs(dx - 950) < 80 and dy < 0 else '⚠️'} |")
    return rows_md


TIMES = {
    "大明宫": dict(start=634, cert="确", names="634-634:永安宫|635-904:大明宫",
                 note="贞观八年（634）始建永安宫，次年改名大明宫；龙朔二年（662）高宗大加扩建，次年移居听政；乾宁三年（896）、天祐元年（904）焚毁。634–661 年间规模未必如图"),
    "太液池": dict(start=634, cert="约", note="与大明宫同期营建"),
    "龙池": dict(start=690, cert="约", names="690-713:隆庆池|714-904:龙池",
               note="武后时隆庆坊平地涌泉，渐成大池，称隆庆池；后为兴庆宫龙池"),
    "太极宫": dict(cert="约", names="582-709:大兴宫（唐初称宫城、大内）|710-904:太极宫",
                note="隋大兴宫；唐初称宫城、大内，景云元年（710）号太极宫"),
    "夹城": dict(start=726, cert="约", note="开元十四年（726）筑北段通大明宫，开元二十年（732）筑南段至芙蓉园"),
    "丹凤门": dict(start=662, cert="约", note="随龙朔二年（662）大明宫扩建"),
    "建福门": dict(start=662, cert="约", note="随龙朔二年（662）大明宫扩建"),
    "望仙门": dict(start=662, cert="约", note="随龙朔二年（662）大明宫扩建"),
    "延政门": dict(start=662, cert="约", note="随龙朔二年（662）大明宫扩建"),
    "兴安门": dict(start=662, cert="约", note="随龙朔二年（662）大明宫扩建"),
    "丹凤门大街": dict(start=662, cert="约", note="随龙朔二年（662）大明宫扩建开通"),
    "承天门": dict(cert="约", names="582-600:广阳门|601-617:昭阳门|618-704:顺天门|705-904:承天门",
                note="隋曰广阳门，仁寿元年（601）改昭阳门，唐武德元年（618）改顺天门，神龙元年（705）改承天门"),
    "芳林门": dict(cert="约", names="582-617:华林门|618-904:芳林门", note="隋曰华林门"),
    "通化门": dict(cert="约", names="582-757:通化门|758-760:达礼门|761-904:通化门", note="至德三载（758）改达礼门，三年后复旧"),
    "安上门": dict(cert="约", names="582-757:安上门|758-760:光天门|761-904:安上门", note="至德三载（758）改光天门，后复旧"),
    "东市": dict(cert="确", names="582-617:都会市|618-904:东市", note="隋曰都会市"),
    "西市": dict(cert="确", names="582-617:利人市|618-904:西市", note="隋曰利人市"),
}


def apply_times(collections):
    for coll in collections:
        for f in coll:
            p = f["properties"]
            if "start" in p:
                continue
            t = TIMES.get(p.get("name"), {})
            p.update(T(**t))


def main():
    os.makedirs(OUT, exist_ok=True)
    palaces, area_labels = build_palaces()
    wards, inner, ward_labels, boxes = build_wards(None)
    sites, site_areas = build_sites(boxes)
    walls, gates = build_walls_gates()
    streets, street_labels = build_streets()
    area = build_area()
    inner, ward_gates = build_ward_details(wards)
    import sys
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import changan_detail
    detail = changan_detail.build(sys.modules[__name__])
    apply_times([area, palaces, walls, gates, streets, ward_labels + area_labels + street_labels, site_areas])

    def dump(name, features):
        with open(os.path.join(OUT, name), "w", encoding="utf-8") as f:
            json.dump(fc(features), f, ensure_ascii=False, separators=(",", ":"))

    dump("city.geojson", area)
    dump("wards.geojson", wards)
    dump("ward-streets.geojson", inner)
    dump("palaces.geojson", palaces)
    dump("walls.geojson", walls)
    dump("gates.geojson", gates)
    dump("streets.geojson", streets)
    dump("sites.geojson", sites)
    dump("site-areas.geojson", site_areas)
    dump("labels.geojson", ward_labels + area_labels + street_labels)
    dump("ward-gates.geojson", ward_gates)
    for name, feats in detail.items():
        dump(name + ".geojson", feats)
    import changan_context
    dump("context.geojson", changan_context.build())

    cal = calibration(boxes, [p for p in palaces if p["properties"].get("end") == CITY_END])
    lines = [
        "# 唐长安城复原：校准检验表",
        "",
        "> 本文件由 `tools/build_changan.py` 自动生成，请勿手改。",
        "",
        "用今天仍可定位的遗址（坐标取自 OpenStreetMap）检验复原网格：",
        "如果网格正确，这些遗址应当落在古籍所记的坊和方位内。",
        "",
        *cal,
        "",
        "## 模型关键数值（米，局部坐标：x 向东、y 向北，原点为中轴线与皇城南墙交点）",
        "",
        f"- 郭城西墙 x = {X_W_WALL:.0f}，东墙 x = {X_E_WALL:.0f}（东西 {X_E_WALL - X_W_WALL:.0f}，考古实测 9721）",
        f"- 郭城南墙 y = {Y_S_WALL:.0f}，北墙 y = {Y_N_WALL:.0f}（南北 {Y_N_WALL - Y_S_WALL:.0f}，考古实测 8651.7）",
        f"- 宫城、皇城西墙 x = {X_IMP_W:.1f}，东墙 x = {X_IMP_E:.1f}；宫城南墙 y = {Y_PAL_S:.1f}",
        "- 各列坊（东西范围，宽度）：",
    ]
    for c in ["W5", "W4", "W3", "W2", "W1", "E1", "E2", "E3", "E4", "E5"]:
        a, b = COLS[c]
        lines.append(f"  - {c}：{a:.0f} ～ {b:.0f}（宽 {b - a:.0f}）")
    lines.append("- 各行坊（南北范围，高度）：")
    for r in range(1, 14):
        a, b = ROWS[r]
        lines.append(f"  - 第 {r} 行：{a:.0f} ～ {b:.0f}（高 {b - a:.0f}）")
    with open(os.path.join(SRC, "CALIBRATION.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    print(f"wards {len(wards)}, sites {len(sites)}, gates {len(gates)}, " + ", ".join(f"{k} {len(v)}" for k, v in detail.items()))
    print("\n".join(cal))


if __name__ == "__main__":
    main()
