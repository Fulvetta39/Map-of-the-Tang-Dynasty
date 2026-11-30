"""
唐长安城复原图：细部图层（由 build_changan.py 调用）
======================================================

本文件生成放大后才显示的细部：
  * 主干道路面（按街宽画成面）
  * 宫城（太极宫、东宫、掖庭宫）、大明宫、兴庆宫内的殿、门、阁、池
  * 皇城内街道与百官衙署（据 cities/tang-changan/imperial_offices.csv）
  * 水系：龙首渠、永安渠、清明渠、黄渠、漕渠，太液池、龙池、曲江池、龙首池

可信度分三档，写在每个地物的 confidence 字段里，网页弹窗会显示：
  * 遗址实测：坐标取自 OpenStreetMap 对现存遗址的测绘（cities/tang-changan/osm/features.json）；
  * 文献示意：位置次序据《唐两京城坊考》卷一、卷四（多本《长安志》《六典》等），
    具体米数是按次序均匀排布的示意，不是测量值；
  * 今貌参考：今天在遗址上恢复的水面等，形状不等于唐代原状。

坐标系与 build_changan.py 相同（米；x 向东、y 向北；原点为中轴线与皇城南墙交点）。
"""

import csv
import json
import math
import os

SRC_XUSONG1 = "唐两京城坊考卷一"
SRC_XUSONG4 = "唐两京城坊考卷四"
CONF_OSM = "位置与范围：遗址实测（OpenStreetMap 遗址公园测绘）"
CONF_TEXT = "文献示意：次序与相对方位据文献，位置、大小为示意"
CONF_TEXT_LOW = "低：文献只记大致方位，位置、形状均为示意"


def build(B):
    """B 是 build_changan 模块本身。返回 dict：文件名 -> features。"""
    osm = load_osm(B)
    out = {
        "street-areas": main_street_areas(B),
        "buildings": [],
        "building-labels": [],
        "palace-gates": [],
        "water": [],
    }
    taiji(B, out)
    donggong(B, out)
    daming(B, out, osm)
    xingqing(B, out, osm)
    imperial(B, out)
    water(B, out, osm)
    return out


# ---------------------------------------------------------------------------
# 工具
# ---------------------------------------------------------------------------

def load_osm(B):
    with open(os.path.join(B.SRC, "osm", "features.json"), encoding="utf-8") as f:
        data = json.load(f)
    data.pop("_note", None)
    return data


def osm_ring_xy(B, osm, key):
    return [B.to_xy(a, b) for a, b in osm[key]["ring"]]


def osm_poly(osm, key):
    rings = [osm[key]["ring"]] + osm[key].get("holes", [])
    return [[list(p) for p in r] for r in rings]


def centroid(pts):
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    return (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2


def box(cx, cy, w, h):
    return cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2


def hall(B, out, name, cx, cy, w, h, *, palace, kind="hall", conf=CONF_TEXT, src=SRC_XUSONG1,
         note="", label=True, rank=2, t=None, icon="宫", ring=None):
    """一座殿阁：面 + 标注。ring 给出时用实测范围（经纬度）。"""
    tt = B.T(**(t or {}))
    props = dict(kind=kind, name=name, palace=palace, note=note, src=src, confidence=conf, icon=icon, rank=rank, **tt)
    if ring is not None:
        geom = ring
    else:
        geom = B.rect(*box(cx, cy, w, h))
    out["buildings"].append(B.feat("Polygon", geom, **props))
    if label:
        out["building-labels"].append(B.point(cx, cy, kind="building-label", name=name, icon=icon, rank=rank, **tt))


def pgate(B, out, name, x, y, *, palace, conf=CONF_TEXT, src=SRC_XUSONG1, note="", t=None, rank=2):
    out["palace-gates"].append(B.point(x, y, kind="pgate", name=name, palace=palace, note=note, src=src,
                                       confidence=conf, rank=rank, **B.T(**(t or {}))))


def pond(B, out, name, cx, cy, rx, ry, *, conf=CONF_TEXT_LOW, src=SRC_XUSONG1, note="", t=None):
    out["water"].append(B.feat("Polygon", B.ellipse(cx, cy, rx, ry, 28), kind="water", name=name, note=note,
                               src=src, confidence=conf, **B.T(**(t or {}))))


# ---------------------------------------------------------------------------
# 主干道路面
# ---------------------------------------------------------------------------

def main_street_areas(B):
    """通城门的六条大街与朱雀大街、丹凤门大街，按宽度画成面（Google 地图的“主干道”色）。"""
    f = []
    xw, xe, ys, yn = B.X_W_WALL, B.X_E_WALL, B.Y_S_WALL, B.Y_N_WALL
    ow = B.OUTER_WALL_HALF
    c = B.COLS
    def add(name, x0, y0, x1, y1, **t):
        f.append(B.feat("Polygon", B.rect(x0, y0, x1, y1), kind="main-street-area", name=name, **B.T(**t)))
    a, b = B.EW["chunming"]
    add("春明门—金光门大街", xw + ow, a, xe - ow, b)
    a, b = B.EW["tonghua"]
    add("通化门—开远门大街", xw + ow, a, B.X_IMP_W - B.IMP_WALL_HALF, b)
    add("通化门—开远门大街", B.X_IMP_E + B.IMP_WALL_HALF, a, xe - ow, b)
    a, b = B.EW["yanxing"]
    add("延兴门—延平门大街", xw + ow, a, xe - ow, b)
    add("启夏门大街", c["E2"][1], ys + ow, c["E3"][0], yn - ow)
    add("安化门大街", c["W3"][1], ys + ow, c["W2"][0], yn - ow)
    add("朱雀大街", -B.ZHUQUE_W / 2, ys + ow, B.ZHUQUE_W / 2, -B.IMP_WALL_HALF)
    add("丹凤门大街", B.DANFENG_X - B.DANFENG_ST_W / 2, B.ROWS[2][0], B.DANFENG_X + B.DANFENG_ST_W / 2, yn - ow,
        start=662, cert="约", note="随龙朔二年（662）大明宫扩建开通")
    return f


# ---------------------------------------------------------------------------
# 太极宫（宫城）、掖庭宫
# ---------------------------------------------------------------------------

def taiji(B, out):
    ys, yn = B.Y_PAL_S, B.Y_N_WALL
    P = "太极宫"
    note_axis = "唐两京城坊考卷一记太极宫中轴自南而北：承天门—嘉德门—太极门—太极殿—朱明门—两仪殿—甘露门—甘露殿—延嘉殿—承香殿—玄武门。太极宫遗址在今西安城内，未系统发掘，位置按次序示意"
    # 宫城南面五门（徐松：城之南面五门）
    for name, x, extra in [("长乐门", 340, "承天门东。门内东左藏库"), ("广运门", -340, "承天门西。门内西左藏库；清明渠由此入宫"),
                           ("永春门", 560, "长乐门东"), ("永安门", -560, "广运门西")]:
        pgate(B, out, name, x, ys, palace=P, note="宫城南面门。" + extra)
    pgate(B, out, "嘉德门", 0, ys + 150, palace=P, note="太极殿正门")
    pgate(B, out, "太极门", 0, ys + 225, palace=P, note="太极殿殿门。隋曰大兴门，后改乾福门，贞观八年（634）改太极门",
          t=dict(cert="约", names="582-617:大兴门|618-633:乾福门|634-904:太极门"))
    pgate(B, out, "朱明门", 0, ys + 445, palace=P, note="太极殿北门，门有东西上合门")
    pgate(B, out, "甘露门", 0, ys + 665, palace=P, note="甘露殿门。门外为永巷")
    pgate(B, out, "通明门", B.X_TAIJI_W, ys + 220, palace=P, note="宫城西面南门（通掖庭宫）")
    pgate(B, out, "嘉猷门", B.X_TAIJI_W, yn - 380, palace=P, note="宫城西面北门")
    pgate(B, out, "凤凰门", B.X_TAIJI_E, ys + 600, palace=P, note="宫城东面门（通东宫）")
    pgate(B, out, "安礼门", 260, yn, palace=P, note="宫城北面东门（定武门东）")

    axis = [
        ("太极殿", ys + 330, 76, 40, 1, "正牙，朔望视朝之所。隋曰大兴殿。殿东隅有鼓楼、西隅有钟楼（贞观四年置）", dict(cert="约", names="582-617:大兴殿|618-904:太极殿")),
        ("两仪殿", ys + 560, 60, 32, 2, "常日听政则御之。隋曰中华殿", dict(cert="约", names="582-617:中华殿|618-904:两仪殿")),
        ("甘露殿", ys + 760, 50, 28, 2, "两仪殿北", None),
        ("延嘉殿", ys + 900, 46, 26, 3, "甘露殿北", None),
        ("承香殿", ys + 1040, 46, 26, 3, "延嘉殿北，北即玄武门", None),
    ]
    for name, y, w, h, rank, note, t in axis:
        hall(B, out, name, 0, y, w, h, palace=P, rank=rank, note=note + "。" + note_axis, t=t)
    # 太极殿东西两侧（阁门之东、之西）
    for i, name in enumerate(["万春殿", "立政殿", "大吉殿", "武德殿"]):
        hall(B, out, name, 150 + 120 * i, ys + 330, 44, 24, palace=P, rank=3 if name != "立政殿" else 2,
             note="太极殿阁门之东，自西而东：万春殿、立政殿、大吉殿、武德殿")
    for i, name in enumerate(["千秋殿", "百福殿", "承庆殿"]):
        hall(B, out, name, -150 - 120 * i, ys + 330, 44, 24, palace=P, rank=3,
             note="太极殿阁门之西，自东而西：千秋殿、百福殿、承庆殿，西有晖政门")
    hall(B, out, "门下省", 130, ys + 250, 70, 40, palace=P, kind="office", icon="署", rank=3,
         note="太极殿左延明门外为门下省、史馆、弘文馆")
    hall(B, out, "中书省", -130, ys + 250, 70, 40, palace=P, kind="office", icon="署", rank=3,
         note="太极殿右延明门外为中书省、舍人院")
    hall(B, out, "神龙殿", 190, ys + 760, 40, 24, palace=P, rank=3, note="甘露殿之左（东）")
    hall(B, out, "安仁殿", -190, ys + 760, 40, 24, palace=P, rank=3, note="甘露殿之右（西）")
    hall(B, out, "凌烟阁", 190, ys + 900, 36, 22, palace=P, rank=2, icon="阁",
         note="神龙殿之北为功臣阁、凌烟阁。贞观十七年（643）图二十四功臣像于凌烟阁", t=dict(start=643, cert="确", note="贞观十七年（643）图功臣像"))
    hall(B, out, "归真观", -190, ys + 900, 40, 24, palace=P, rank=3, icon="观", note="安仁殿之北")
    hall(B, out, "淑景殿", -360, ys + 1000, 40, 24, palace=P, rank=3, note="彩丝院之西；又西为东西千步廊")
    hall(B, out, "紫云阁", 520, yn - 110, 36, 22, palace=P, rank=3, icon="阁", note="宫城东北隅")
    hall(B, out, "山池院", -500, yn - 150, 90, 70, palace=P, rank=3, icon="园", note="宫城西北隅有山池院，其南有薰风殿、就日殿")
    # 海池（宫内池沼）：清明渠注南海、西海、北海；龙首渠注山水池、东海
    pond(B, out, "南海池", -380, ys + 640, 70, 45, note="清明渠入广运门，注为南海，又北注为西海，又北注为北海（唐两京城坊考卷四）。位置示意", src=SRC_XUSONG4)
    pond(B, out, "西海池", -470, ys + 900, 60, 80, note="清明渠所注。位置示意", src=SRC_XUSONG4)
    pond(B, out, "北海池", -250, yn - 200, 110, 55, note="清明渠所注；北海池旁有凝云阁、球场亭子。位置示意", src=SRC_XUSONG4)
    pond(B, out, "山水池", 470, yn - 260, 55, 45, note="龙首渠入长乐门，北注为山水池（宫城东北隅紫云阁之南）。位置示意", src=SRC_XUSONG4)
    pond(B, out, "东海池", 420, ys + 900, 60, 70, note="龙首渠又北注为东海。位置示意", src=SRC_XUSONG4)
    # 掖庭宫
    hall(B, out, "内侍省", B.X_IMP_W + 150, ys + 120, 90, 60, palace="掖庭宫", kind="office", icon="署", rank=2,
         note="掖庭宫西南有内侍省（宦官机构）")


def donggong(B, out):
    ys, yn = B.Y_PAL_S, B.Y_N_WALL
    cx = (B.X_TAIJI_E + B.X_IMP_E) / 2
    P = "东宫"
    nt = "东宫中轴自南而北：嘉福门—重明门—嘉德门—嘉德殿—崇教殿—丽正殿—光天殿—承恩殿—玄德门（唐两京城坊考卷一）。位置按次序示意"
    pgate(B, out, "嘉福门", cx, ys, palace=P, note="东宫南面门。" + nt)
    pgate(B, out, "重明门", cx, ys + 130, palace=P, note="东宫正门")
    pgate(B, out, "嘉德门", cx, ys + 220, palace=P, note="嘉德殿门")
    pgate(B, out, "玄德门", cx, yn, palace=P, note="东宫北面门")
    for name, dy, rank in [("嘉德殿", 320, 2), ("崇教殿", 480, 3), ("丽正殿", 640, 2), ("光天殿", 800, 3), ("承恩殿", 980, 3)]:
        hall(B, out, name, cx, ys + dy, 52, 28, palace=P, rank=rank, note=nt)
    hall(B, out, "崇仁殿", cx + 170, ys + 640, 40, 24, palace=P, rank=3, note="丽正殿之左（东）")
    hall(B, out, "崇文殿", cx - 170, ys + 640, 40, 24, palace=P, rank=3, note="丽正殿之右（西）。东宫崇文馆所在")
    hall(B, out, "左春坊", cx + 200, ys + 320, 60, 36, palace=P, kind="office", icon="署", rank=3, note="嘉德殿东西为奉化门、奉义门，其内为左右春坊")
    hall(B, out, "右春坊", cx - 200, ys + 320, 60, 36, palace=P, kind="office", icon="署", rank=3, note="同上")
    hall(B, out, "宜春宫", cx + 260, ys + 980, 90, 60, palace=P, rank=3, note="承恩殿之左（东）")
    hall(B, out, "宜秋宫", cx - 260, ys + 980, 90, 60, palace=P, rank=3, note="承恩殿之右（西）")


# ---------------------------------------------------------------------------
# 大明宫
# ---------------------------------------------------------------------------

def daming(B, out, osm):
    P = "大明宫"
    T662 = dict(start=662, cert="约", note="龙朔二年（662）扩建大明宫后")
    nt_osm = "今大明宫国家遗址公园在发掘出的台基上做了保护展示，范围取其测绘"
    for key, name, rank, note in [
        ("含元殿遗址", "含元殿", 1, "大明宫正殿（外朝），大朝会御之。龙朔三年（663）建成。前有龙尾道，东西翔鸾、栖凤二阁。殿基东西约 76、南北约 42 米（考古实测）"),
        ("宣政殿遗址", "宣政殿", 1, "中朝，天子常朝所。殿门曰宣政门，门外两廊为齐德门、兴礼门；其内两廊为日华门、月华门"),
        ("紫宸殿遗址", "紫宸殿", 1, "内朝，天子便殿。不御宣政而御便殿曰“入合”"),
        ("麟德殿遗址", "麟德殿", 1, "宫西北部，宴会、接见外使之所，麟德年间（664–665）建。前、中、后三殿相连，台基南北约 130、东西约 80 米（考古实测）"),
        ("延英殿遗址", "延英殿", 2, "紫宸殿之西。代宗以后宰相于此奏对（延英召对）"),
    ]:
        pts = osm_ring_xy(B, osm, key)
        cx, cy = centroid(pts)
        t = dict(T662)
        if name == "麟德殿":
            t = dict(start=665, cert="约", note="麟德年间（664–665）建")
        hall(B, out, name, cx, cy, 0, 0, palace=P, rank=rank, conf=CONF_OSM + "（OSM " + osm[key]["osm"] + "）",
             src="考古发掘；OpenStreetMap", note=note + "。" + nt_osm, ring=osm_poly(osm, key), t=t)
    hx, hy = centroid(osm_ring_xy(B, osm, "含元殿遗址"))
    xx, xy = centroid(osm_ring_xy(B, osm, "宣政殿遗址"))
    zx, zy = centroid(osm_ring_xy(B, osm, "紫宸殿遗址"))
    # 含元殿两阁、朝堂（文献示意）
    hall(B, out, "翔鸾阁", hx + 140, hy - 70, 30, 30, palace=P, icon="阁", rank=3, t=T662,
         note="含元殿前廊东阁。两阁下即东西朝堂，有肺石、登聞鼓（唐两京城坊考卷一）。考古已发现两阁遗址，此处位置示意")
    hall(B, out, "栖凤阁", hx - 140, hy - 70, 30, 30, palace=P, icon="阁", rank=3, t=T662, note="含元殿前廊西阁。位置示意")
    hall(B, out, "东朝堂", hx + 140, hy - 200, 70, 20, palace=P, kind="office", icon="署", rank=3, t=T662, note="翔鸾阁下。位置示意")
    hall(B, out, "西朝堂", hx - 140, hy - 200, 70, 20, palace=P, kind="office", icon="署", rank=3, t=T662, note="栖凤阁下。位置示意")
    # 宣政殿两侧中央机构（文献：日华门外门下省，其东弘文馆，又东史馆；月华门外中书省，省南御史台）
    nt = "宣政殿日华门外为门下省，其东弘文馆，又东待诏院，又东史馆；街北出崇明门。月华门外为中书省，省南为御史台，省北为殿中内外院，院西命妇院（后为集贤殿书院）；街北出光顺门（唐两京城坊考卷一）。崇明门、光顺门遗址位置为实测，其余示意"
    for name, dx, dy, w in [("门下省", 150, 0, 60), ("弘文馆", 215, 0, 46), ("史馆", 275, 0, 46)]:
        hall(B, out, name, xx + dx, xy + dy, w, 40, palace=P, kind="office", icon="署", rank=2 if name == "门下省" else 3, t=T662, note=nt)
    for name, dx, dy, w in [("中书省", -150, 0, 60), ("御史台", -150, -95, 60), ("殿中内院", -150, 95, 60), ("集贤殿书院", -240, 95, 60)]:
        hall(B, out, name, xx + dx, xy + dy, w, 40, palace=P, kind="office", icon="署", rank=2 if name == "中书省" else 3, t=T662, note=nt)
    for key, name in [("崇明门遗址", "崇明门"), ("光顺门遗址", "光顺门")]:
        gx, gy = centroid(osm_ring_xy(B, osm, key))
        pgate(B, out, name, gx, gy, palace=P, conf=CONF_OSM + "（OSM " + osm[key]["osm"] + "）", src="考古发掘；OpenStreetMap",
              note="宣政殿东西两侧南北街的北门", t=T662)
    pgate(B, out, "宣政门", xx, xy - 60, palace=P, note="宣政殿门", t=T662)
    pgate(B, out, "紫宸门", zx, zy - 55, palace=P, note="紫宸殿门", t=T662)
    # 后宫（文献示意）
    tl = osm["太液池"]["ring"]
    tys = [B.to_xy(a, b)[1] for a, b in tl]
    t_s, t_n = min(tys), max(tys)
    hall(B, out, "蓬莱殿", zx, (zy + t_s) / 2 + 10, 50, 26, palace=P, rank=2, t=T662, note="紫宸殿之后。龙朔二年改大明宫为蓬莱宫即因此。位置示意")
    hall(B, out, "含凉殿", zx + 120, t_n + 40, 46, 24, palace=P, rank=3, t=T662, note="太液池北岸。位置示意")
    hall(B, out, "金銮殿", zx - 330, (zy + t_s) / 2 + 60, 40, 24, palace=P, rank=2, t=T662,
         note="蓬莱殿之西偏南有支陇，因坡为殿曰金銮；翰林学士待诏之所。位置示意")
    wx = B.X_IMP_E
    yn = B.Y_N_WALL
    nxt = (B.X_IMP_E + B.DAMING_N)
    hall(B, out, "三清殿", wx + 260, yn + B.DAMING_W - 170, 50, 60, palace=P, rank=2, icon="观", t=T662,
         note="宫西北隅，近凌霄门；道教殿宇，考古已发掘高台遗址。位置示意")
    hall(B, out, "翰林院", wx + 140, (zy + yn + B.DAMING_W) / 2 - 330, 70, 40, palace=P, kind="office", icon="署", rank=3, t=T662,
         note="右银台门之北、麟德殿一带（文献“银台门之北为……麟德殿、翰林院、九仙门”）。位置示意")
    hall(B, out, "清思殿", B.X_IMP_E + B.DAMING_S - 330, zy + 280, 50, 30, palace=P, rank=2, t=T662,
         note="左银台门之北（东部）。敬宗时建，考古已发掘。位置示意")
    hall(B, out, "大角观", B.X_IMP_E + B.DAMING_S - 420, zy + 680, 40, 30, palace=P, icon="观", rank=3, t=T662, note="东北部，近银汉门。位置示意")
    # 宫门（实测、文献）
    xwm = centroid(osm_ring_xy(B, osm, "宣政殿遗址"))[0] - 30
    north_y = yn + B.DAMING_W
    pgate(B, out, "玄武门", xwm, north_y, palace=P, note="大明宫北面正门（今遗址公园有“玄武门大街”）。门外有飞龙厩", rank=1, t=T662)
    pgate(B, out, "银汉门", xwm + 380, north_y - 8, palace=P, note="北面东门（玄武门左）。位置示意", t=T662)
    pgate(B, out, "凌霄门", wx + 200, north_y, palace=P, note="北面西门（玄武门右）。位置示意", t=T662)
    pgate(B, out, "右银台门", wx, zy, palace=P, note="西面南门；门外右三军。位置示意", t=T662)
    pgate(B, out, "九仙门", wx, zy + 620, palace=P, note="西面北门。门外有斗鸡楼、走马楼。位置示意", t=T662)
    ex = B.X_IMP_E + B.DAMING_S
    pgate(B, out, "太和门", ex, yn + 560, palace=P, note="东面南门；门外左三军。位置示意", t=T662)
    # 左银台门在东墙斜折段，按东墙模型插值
    bend_y = yn + B.DAMING_E_BEND_Y
    if zy + 60 > bend_y:
        u = (zy + 60 - bend_y) / (B.DAMING_W - B.DAMING_E_BEND_Y)
        lx = ex + (nxt - ex) * u
    else:
        lx = ex
    pgate(B, out, "左银台门", lx, zy + 60, palace=P, note="东面北门。位置示意", t=T662)
    # 东内苑、龙首池（大明宫东南，郭城外）
    x0 = ex
    x1 = B.COLS["E4"][1]
    out["buildings"].append(B.feat("Polygon", B.rect(x0, yn + 10, x1, yn + 1060), kind="park", name="东内苑", palace="禁苑",
                                   note="在大明宫东南隅外，南北二里，东西尽一坊之地。南即延政门，北即左银台门。苑近北有龙首殿、龙首池；另有内教坊、御马坊、球场亭子殿（唐两京城坊考卷一）",
                                   src=SRC_XUSONG1, confidence=CONF_TEXT_LOW, icon="园", rank=3, **B.T(start=662, cert="约")))
    out["building-labels"].append(B.point((x0 + x1) / 2, yn + 900, kind="building-label", name="东内苑", icon="园", rank=3, **B.T(start=662, cert="约")))
    pond(B, out, "龙首池", (x0 + x1) / 2, yn + 640, 150, 90, src=SRC_XUSONG4,
         note="龙首渠东渠至京城东北隅，折而西流，入东内苑为龙首池。位置、形状示意", t=dict(start=662, cert="约"))


# ---------------------------------------------------------------------------
# 兴庆宫
# ---------------------------------------------------------------------------

def xingqing(B, out, osm):
    P = "兴庆宫"
    x0, y0, x1, y1 = B.XINGQING
    T726 = dict(start=726, cert="约", note="开元十四年（726）前后扩建后")
    T714 = dict(start=714, cert="约", note="开元二年（714）建兴庆宫")
    nt = "兴庆宫：正门西向曰兴庆门，内为兴庆殿；殿后（文献如此）为龙池，池西文泰殿，西北沉香亭；兴庆门南金明门；南面西通阳门、东明义门；北面中跃龙门，内瀛洲门、南薰殿；西南隅花萼相辉楼，其东勤政务本楼，楼北大同殿（唐两京城坊考卷一）"
    pgate(B, out, "兴庆门", x0, y0 + 860, palace=P, note="兴庆宫正门，西向。" + nt, rank=1, t=T726)
    pgate(B, out, "金明门", x0, y0 + 520, palace=P, note="兴庆门之南，门内有翰林院。位置示意", t=T726)
    pgate(B, out, "通阳门", x0 + 420, y0, palace=P, note="南面西门，内为明光门、龙堂。位置示意", t=T726)
    pgate(B, out, "明义门", x0 + 820, y0, palace=P, note="南面东门，内为长庆殿。位置示意", t=T726)
    pgate(B, out, "跃龙门", (x0 + x1) / 2, y1, palace=P, note="北面正门，内为瀛洲门、南薰殿。位置示意", t=T726)
    # 勤政务本楼：遗址实测坐标（勤政楼遗址，OSM way 1395538555）
    qx, qy = B.to_xy(108.97786, 34.25340)
    hall(B, out, "勤政务本楼", qx, qy + 25, 50, 26, palace=P, icon="楼", rank=1,
         conf="位置：遗址实测（OSM way 1395538555，勤政务本楼遗址）", src="考古发掘（1958）；OpenStreetMap",
         note="宫之西南隅，花萼相辉楼之东。开元八年（720）建，玄宗于此听政、宴乐、受降", t=dict(start=720, cert="约", note="开元八年（720）建"))
    hall(B, out, "花萼相辉楼", x0 + 45, qy + 25, 46, 26, palace=P, icon="楼", rank=3,
         note="宫之西南隅，与诸王宅相望，玄宗与兄弟宴乐之所。按“其东勤政务本楼”置于勤政楼之西（示意）", t=dict(start=720, cert="约", note="开元八年（720）建"))
    hall(B, out, "大同殿", qx, qy + 200, 46, 26, palace=P, rank=3, note="勤政务本楼之北。位置示意", t=T714)
    hall(B, out, "兴庆殿", x0 + 330, y0 + 860, 56, 30, palace=P, rank=2, note="兴庆门内正殿。位置示意", t=T726)
    hall(B, out, "南薰殿", (x0 + x1) / 2, y1 - 160, 50, 26, palace=P, rank=3, note="跃龙门内瀛洲门内。位置示意", t=T726)
    hall(B, out, "长庆殿", x0 + 820, y0 + 160, 46, 26, palace=P, rank=3, note="明义门之内。位置示意", t=T726)
    lx, ly = centroid(osm_ring_xy(B, osm, "兴庆湖"))
    hall(B, out, "沉香亭", lx + 100, ly + 170, 20, 20, palace=P, icon="亭", rank=2,
         note="龙池（文泰殿）西北。李白《清平调》即作于此。今兴庆宫公园内有重建的沉香亭，此处位置示意", t=T714)


# ---------------------------------------------------------------------------
# 皇城：内街与百官衙署
# ---------------------------------------------------------------------------

def imperial(B, out):
    """皇城“南北七街，东西五街”。横街自北数：第一横街即承天门前横街。
    各衙署“在第 n 横街之北”，按文献次序在街区内等宽排布（示意）。"""
    top = B.Y_PAL_S - B.HENGJIE_W
    gate_y = (B.ROWS[4][1] + B.ROWS[3][0]) / 2       # 景风门、顺义门所对横街（第四横街）
    SW_ = 40.0                                         # 皇城内一般街宽（示意）
    s7 = (B.IMP_WALL_HALF, B.IMP_WALL_HALF + 20)
    s4 = (gate_y - SW_ / 2, gate_y + SW_ / 2)
    h_up = (top - s4[1] - 2 * SW_) / 3
    h_dn = (s4[0] - s7[1] - 2 * SW_) / 3
    blocks = {
        4: (s4[1], s4[1] + h_up), 3: (s4[1] + h_up + SW_, s4[1] + 2 * h_up + SW_), 2: (top - h_up, top),
        7: (s7[1], s7[1] + h_dn), 6: (s7[1] + h_dn + SW_, s7[1] + 2 * h_dn + SW_), 5: (s4[0] - h_dn, s4[0]),
    }
    streets_y = {2: (blocks[2][0] - SW_, blocks[2][0]), 3: (blocks[3][0] - SW_, blocks[3][0]), 4: s4,
                 5: (blocks[5][0] - SW_, blocks[5][0]), 6: (blocks[6][0] - SW_, blocks[6][0]), 7: s7}
    anshang = -B.to_xy(108.92769, B.LAT0)[0]   # 安上门街中线（与含光门对称）
    hanguang = B.to_xy(108.92769, B.LAT0)[0]   # 含光门街中线（含光门遗址）
    ns_e = (anshang + B.X_IMP_E) / 2 + 30
    ns_w = (hanguang + B.X_IMP_W) / 2
    STW = 50.0
    xe_in, xw_in = B.X_IMP_E - B.IMP_WALL_HALF, B.X_IMP_W + B.IMP_WALL_HALF
    seg = {
        ("E", "A"): (73.5, anshang - STW / 2), ("E", "B"): (anshang + STW / 2, ns_e - 15), ("E", "C"): (ns_e + 15, xe_in),
        ("W", "A"): (hanguang + STW / 2, -73.5), ("W", "B"): (ns_w + 15, hanguang - STW / 2),
    }
    # 内街（白色路面）
    def street(name, x0, y0, x1, y1, note):
        out["street-areas"].append(B.feat("Polygon", B.rect(x0, y0, x1, y1), kind="street-area", name=name, note=note, **B.T()))
    nt = "皇城“城中南北七街，东西五街”（唐两京城坊考卷一）。街宽未见实测，此处为示意"
    street("安上门街", anshang - STW / 2, B.Y_IMP_S + B.IMP_WALL_HALF, anshang + STW / 2, top, nt)
    street("含光门街", hanguang - STW / 2, B.Y_IMP_S + B.IMP_WALL_HALF, hanguang + STW / 2, top, nt)
    street("皇城东南北街", ns_e - 15, B.Y_IMP_S + B.IMP_WALL_HALF, ns_e + 15, top, nt)
    street("皇城西南北街", ns_w - 15, B.Y_IMP_S + B.IMP_WALL_HALF, ns_w + 15, top, nt)
    names = {2: "第二横街", 3: "第三横街", 4: "第四横街（景风门—顺义门）", 5: "第五横街", 6: "第六横街", 7: "第七横街"}
    for k, (a, b) in streets_y.items():
        x0, x1 = xw_in, xe_in
        if k == 5:   # “横街抵此而绝”：东止安上门街，西止含光门街
            x0, x1 = hanguang - STW / 2, anshang + STW / 2
        if k == 2:   # 西止含光门街
            x0 = hanguang - STW / 2
        street("皇城" + names[k], x0, a, x1, b, nt)
    # 衙署
    with open(os.path.join(B.SRC, "imperial_offices.csv"), encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    undated = {"start": None, "end": None, "date_cert": "未详",
               "date_note": "据《唐两京城坊考》（本于《长安志》，主要反映唐中后期）所列。各衙署设置、改名年代未逐一考订"}
    for r in rows:
        row, side, sg = int(r["row"]), r["side"], r["seg"]
        items = r["offices"].split("|")
        sx0, sx1 = seg[(side, sg)]
        by0, by1 = blocks[row]
        n = len(items)
        wslot = (sx1 - sx0) / n
        merged = []
        for i, it in enumerate(items):    # 相邻同名（太庙、太社）合并为一格
            if merged and merged[-1][0] == it:
                merged[-1][2] = i
            else:
                merged.append([it, i, i])
        for it, i0, i1 in merged:
            # 东侧自西（中轴）向东排；西侧自东（中轴）向西排
            if side == "E":
                a, b = sx0 + i0 * wslot, sx0 + (i1 + 1) * wslot
            else:
                a, b = sx1 - (i1 + 1) * wslot, sx1 - i0 * wslot
            parts = it.split("/")
            hs = (by1 - by0) / len(parts)
            for j, nm in enumerate(parts):
                pad = 8
                cx0, cy0, cx1, cy1 = a + pad, by0 + j * hs + pad, b - pad, by0 + (j + 1) * hs - pad
                icon = "庙" if "庙" in nm else "社" if nm == "太社" else "署"
                rank = 1 if nm in ("尚书省", "太庙", "太社") else 2
                props = dict(kind="office", name=nm, palace="皇城", phrase=r["phrase"], src=SRC_XUSONG1 + "（本于长安志卷七）",
                             confidence=CONF_TEXT + "（街区与次序据文献，等宽排布）", icon=icon, rank=rank,
                             note=("左宗庙，右社稷。" if nm in ("太庙", "太社") else "") + "皇城之内惟列府寺，不使杂居（隋文帝之制）", **undated)
                out["buildings"].append(B.feat("Polygon", B.rect(cx0, cy0, cx1, cy1), **props))
                out["building-labels"].append(B.point((cx0 + cx1) / 2, (cy0 + cy1) / 2, kind="building-label", name=nm, icon=icon, rank=rank, **undated))


# ---------------------------------------------------------------------------
# 水系
# ---------------------------------------------------------------------------

def water(B, out, osm):
    C, R = B.COLS, B.ROWS
    yn, ys, xe, xw = B.Y_N_WALL, B.Y_S_WALL, B.X_E_WALL, B.X_W_WALL

    def canal(name, pts, note, conf=CONF_TEXT_LOW, src=SRC_XUSONG4, t=None, width=3):
        out["water"].append(B.line(pts, kind="canal", name=name, note=note, src=src, confidence=conf, width=width, **B.T(**(t or {}))))

    def gap_x(a, b):     # 两列坊之间街道中线（a 在西）
        return (C[a][1] + C[b][0]) / 2

    def gap_y(n, s):     # 两行坊之间街道中线（n 在北）
        return (R[n][0] + R[s][1]) / 2

    T583 = dict(start=583, cert="确", note="隋开皇三年（583）开")
    # 永安渠：经大安坊西街，北流经大通、敦义、永安、延福、崇贤、延康六坊之西，又经西市之东，又北经布政、颁政、辅兴、修德四坊之西，入苑
    x = gap_x("W4", "W3") + 10
    canal("永安渠", [(x, ys - 400), (x, ys), (x, yn), (x, yn + 500)],
          "亦谓之交渠。引交水西北流，入京城之南，经大安坊之西街，北流经大通、敦义、永安、延福、崇贤、延康六坊之西，又经西市之东，又北流经布政、颁政、辅兴、修德四坊及兴福寺之西，入芳林园，又北入苑，注于渭（唐两京城坊考卷四）。沿街示意",
          t=T583)
    # 清明渠
    xa = C["W2"][0] - 12
    xs_in = gap_x("W3", "W2")
    y_she = 300.0
    hg = B.to_xy(108.92769, B.LAT0)[0]
    canal("清明渠", [(xs_in, ys - 400), (xs_in, ys + 15), (xa, ys + 15), (xa, y_she), (B.X_IMP_W, y_she),
                    (hg - 40, y_she), (hg - 40, B.Y_PAL_S - B.HENGJIE_W / 2), (-340, B.Y_PAL_S - B.HENGJIE_W / 2),
                    (-340, B.Y_PAL_S + 400), (-380, B.Y_PAL_S + 600)],
          "引泬水自丈八沟分支，入京城之南，经大安坊之东街，屈而东经安乐坊之西南隅，屈而北流，经安乐、昌明、丰安、宣义、怀贞、崇德、兴化、通义、太平九坊之西，又北经布政坊之东、右金吾卫之东南，屈而东南流入皇城，经大社北，又东至含光门西，屈而北流，经尚舍局东，又北经将作监、内侍省东，北入宫城广运门，注为南海，又北注为西海、北海（唐两京城坊考卷四）。沿街示意",
          t=dict(start=583, cert="约", note="亦隋开皇初开"))
    # 龙首渠
    lx, ly = centroid(osm_ring_xy(B, osm, "兴庆湖"))
    y34 = (R[3][0] + R[4][1]) / 2
    x0 = B.XINGQING[0]
    sf_y = 330.0     # 少府监之南（皇城第六横街附近，示意）
    an = -hg
    canal("龙首渠", [(xe + 1600, y34 - 300), (xe + 900, y34 + 300), (xe, y34 + 10), (C["E5"][1] - 200, y34 + 10),
                    (lx + 150, ly + 120), (lx, ly), (x0, ly), (B.X_IMP_E, sf_y), (an + 40, sf_y),
                    (an + 40, B.Y_PAL_S - B.HENGJIE_W / 2), (340, B.Y_PAL_S - B.HENGJIE_W / 2), (340, B.Y_PAL_S + 500), (440, B.Y_PAL_S + 900)],
          "一名浐水渠。自东南龙首堰下支分浐水，北流至长乐坡西北分为二渠。西渠经通化门南西流入城，经永嘉坊南，又西南入兴庆宫垣注龙池，又出而西流，经胜业坊、崇仁坊景龙观，又西入皇城，经少府监南，屈而北流，经都水监、东宫仆寺、内坊之西，北入宫城长乐门，北注为山水池，又北注为东海（唐两京城坊考卷四）。城外段与城内经行均为示意",
          t=T583)
    canal("龙首渠（东渠）", [(xe + 900, y34 + 300), (xe + 120, B.EW["tonghua"][1]), (xe + 120, yn + 120),
                          (B.X_IMP_E + B.DAMING_S + 250, yn + 300)],
          "东渠北流，经通化门外至京城东北隅，折而西流，入东内苑为龙首池，余水经大明宫前下马桥下。走向示意", t=T583)
    # 黄渠
    qx, qy = centroid(osm_ring_xy(B, osm, "曲江池"))
    canal("黄渠", [(qx + 900, ys - 1500), (qx + 500, ys - 800), (qx + 150, qy - 250)],
          "自义谷口分水，北流十里分两渠，一渠东北流经少陵原而北，入自京城之东南隅，注为曲江（唐两京城坊考卷四）。走向示意",
          t=dict(start=None, cert="未详"))
    # 漕渠
    a, b = B.EW["chunming"]
    xm = C["W4"][0]
    w_mkt_e = (C["W4"][0] + C["W4"][1]) / 2 + B.MARKET_EW / 2
    yr67 = gap_y(6, 7)
    canal("漕渠", [(xw - 600, (a + b) / 2 - 300), (xw, (a + b) / 2 - 10), ((xm + w_mkt_e) / 2 - 300, (a + b) / 2 - 10),
                  ((xm + w_mkt_e) / 2 - 300, R[5][1] - 160)],
          "天宝元年（742）京兆尹韩朝宗分潏水，入自金光门，置潭于西市之街以贮材木（唐两京城坊考卷四）。沿街示意",
          t=dict(start=742, cert="确", note="天宝元年（742）开"))
    x12 = gap_x("E1", "E2")
    xe23 = (C["E2"][1] + C["E3"][0]) / 2 + 30
    canal("漕渠（永泰引渠）", [(w_mkt_e, yr67), (x12 + 8, yr67), (x12 + 8, (a + b) / 2 - 20), (xe23, (a + b) / 2 - 20),
                          (xe23, B.Y_N_WALL)],
          "永泰二年（766）京兆尹黎干自西市引渠，经光德坊京兆府东，至开化坊荐福寺东街，北至务本坊国子监东，由子城东街逾景风、延喜门入苑。渠阔八尺，深一丈（唐两京城坊考卷四）。沿街示意",
          t=dict(start=766, cert="确", note="永泰二年（766）开"))
    pond(B, out, "西市潭", (xm + w_mkt_e) / 2 - 300, R[5][1] - 200, 60, 40, src=SRC_XUSONG4,
         note="漕渠所置之潭，以贮材木。西市内另有放生池。位置示意", t=dict(start=742, cert="确", note="天宝元年（742）"))
    # 水面：太液池、龙池、曲江池（今遗址上恢复的水面）
    out["water"].append(B.feat("Polygon", osm_poly(osm, "太液池"), kind="water", name="太液池",
                               note="又名蓬莱池，池中有蓬莱山（今蓬莱岛遗址）。分东西两池。水面范围取今大明宫遗址公园依考古发掘（2001–2005 年中日联合发掘）恢复的水面",
                               src="考古发掘；OpenStreetMap relation 7155284", confidence="位置：高；岸线：中（今恢复水面）", **B.T(start=634, cert="约", note="与大明宫同期营建")))
    out["water"].append(B.feat("Polygon", osm_poly(osm, "兴庆湖"), kind="water", name="龙池",
                               note="武后时隆庆坊平地涌泉成池，号隆庆池，后为兴庆宫龙池。今兴庆宫公园兴庆湖于 1958 年在龙池故址开挖，此处用其岸线，形状不等于唐代原状",
                               src="唐两京城坊考卷一；OpenStreetMap relation 7099838", confidence="位置：中；形状：今貌参考",
                               **B.T(start=690, cert="约", names="690-713:隆庆池|714-904:龙池", note="武后时成池，号隆庆池；开元二年（714）入兴庆宫")))
    out["water"].append(B.feat("Polygon", osm_poly(osm, "曲江池"), kind="water", name="曲江池",
                               note="黄渠入自京城东南隅，注为曲江。唐代曲江池面积远大于今，此处用今曲江池遗址公园（2008 年在原池址恢复）的水面，形状、大小仅作参考",
                               src="唐两京城坊考卷四；OpenStreetMap relation 3366810", confidence="位置：中；形状：今貌参考", **B.T()))
    py = osm_ring_xy(B, osm, "蓬莱岛遗址")
    cx, cy = centroid(py)
    hall(B, out, "蓬莱山", cx, cy, 0, 0, palace="大明宫", kind="park", icon="园", rank=2, ring=osm_poly(osm, "蓬莱岛遗址"),
         conf=CONF_OSM + "（OSM way 246278203）", src="考古发掘；OpenStreetMap", note="太液池中的岛山，今为蓬莱岛遗址", t=dict(start=634, cert="约"))
