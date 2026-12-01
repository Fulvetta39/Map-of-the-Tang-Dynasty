# 历代都城地图 · Map of Tang

像 Google 地图一样可以放大查看街巷的中国古代都城复原地图。第一座城市是**唐长安城**，固定画天宝元年（742）的样子。

在线地图：<https://fulvetta39.github.io/Map-of-the-Tang-Dynasty/>

## 能看到什么

- 外郭城墙与十二座城门、宫城（太极宫、东宫、掖庭宫）、皇城、大明宫、兴庆宫、东西两市、曲江芙蓉园
- 一百零八坊的坊名、坊门、坊内十字街与十六区小巷，点击可看别名沿革和坊内所记寺观宅第
- 一百四十余处寺观、宅第、官署，按古籍所记“西南隅”“南门之东”等方位画出占地范围，配分类图标；现存遗址用实测坐标
- 宫城、大明宫、兴庆宫内的殿、门、阁，皇城内六十余处衙署（含元殿、宣政殿、紫宸殿、麟德殿、太液池用遗址实测范围）
- 水系：龙首渠、永安渠、清明渠、黄渠、漕渠，太液池、龙池、曲江池
- 越放大越详细（连续缩放，文字自动避让）：缩小时只看宫城、皇城、两市和城门，逐级放大显示坊名、寺观、殿阁衙署名、坊内小巷和坊门
- 点任何地物，桌面在左侧、手机在底部打开详情：文献所记、742 年状况、年代依据、出处及其成书年代、可信度
- 城外背景：今日地形晕渲、今日河道（明确标“今”，不冒充唐代河道）、汉未央宫遗址、禁苑范围示意
- 可切换现代浅色、现代街道、卫星影像底图并调节唐代图层透明度，对照今天的西安
- 搜索坊名、寺观、宫殿、城门：支持别名、分类浏览、键盘上下选择、最近搜索；按 `/` 聚焦搜索框

## 数据从哪里来

坊名依宋敏求《长安志》与徐松《唐两京城坊考》，尺寸依 1950–60 年代考古实测及近年发掘简报，并用小雁塔、大雁塔、含光门、宫城南墙、丹凤门等现存遗址的今日坐标校准。每一项的出处与可信度见：

- [cities/tang-changan/SOURCES.md](cities/tang-changan/SOURCES.md)：来源、方法、可信度、已知问题
- [cities/tang-changan/CALIBRATION.md](cities/tang-changan/CALIBRATION.md)：遗址校准检验表
- [cities/tang-changan/wards.csv](cities/tang-changan/wards.csv)、[sites.csv](cities/tang-changan/sites.csv)、[imperial_offices.csv](cities/tang-changan/imperial_offices.csv)：坊表、地点表、皇城衙署表

## 目录结构

```
cities/<城市>/        原始数据表与来源说明（人工编辑的部分）
  osm/features.json   从 OpenStreetMap 取得的遗址实测范围
  osm/context.json    城外今日河道、汉未央宫遗址（OpenStreetMap）
tools/build_*.py      由数据表生成 GeoJSON 的脚本（几何参数与出处写在脚本里）
tools/changan_detail.py  宫内殿阁、皇城衙署、水系等细部
tools/changan_context.py 城外背景（今河道、禁苑示意、地形地名）
site/                 网页（直接部署到 GitHub Pages）
  data/cities.json    城市登记表：新增朝代、城市在这里登记
  data/<城市>/         生成的 GeoJSON
  js/app.js           通用地图查看器（MapLibre GL JS，矢量渲染）
.github/workflows/    自动部署
```

## 本地预览与修改

```bash
python3 tools/build_changan.py      # 修改 cities/tang-changan/*.csv 或脚本参数后重新生成
cd site && python3 -m http.server 8000
# 浏览器打开 http://localhost:8000
```

## 加入新的城市

1. 在 `cities/<id>/` 下建数据表与 `SOURCES.md`；
2. 写一个生成脚本，输出与 `site/data/tang-changan/` 相同结构的 GeoJSON（每个地物带 `start`、`end`、`date_cert` 等时间字段）；
3. 在 `site/data/cities.json` 登记城市（名称、朝代、所画年份 `year`、缩放范围、数据目录）。

查看器按网址中的 `city=` 选择城市，无需改动网页代码。
