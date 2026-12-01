/* 历代都城地图 —— 通用查看器（MapLibre GL 版）
 * 每座城市在 data/cities.json 登记，数据为若干 GeoJSON 文件（见 data/<city>/）。
 * 本图固定为一个年份（cities.json 的 year，唐长安为天宝元年 742）：
 * 数据里仍保留每个地物的起止年代，载入时只取该年存在的地物；改年份只需改 cities.json。
 */
(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // 配色：暖象牙底、同一色温的低饱和色系（朱红只留给宫城轮廓与城墙）
  var C = {
    bg: '#f2ede1', city: '#fcfaf4', ward: '#ece3cf', wardLine: '#ddd1b8',
    palace: '#f2e3d9', palaceLine: '#a8604f', imperial: '#ece6da', imperialLine: '#b8a58c',
    market: '#f2e6cc', marketLine: '#c8ad7f', park: '#e2e5cf', parkLine: '#adb592',
    street: '#fcfaf4', mainStreet: '#f9eed0', mainStreetLine: '#d8c9ad', streetLine: '#e2d7c2',
    wardStreet: '#f8f4ea', wardLane: '#f3ecdd',
    hall: '#ead9cc', hallLine: '#b48d78', office: '#e8e2d6', officeLine: '#b5a68d',
    water: '#bdd7dc', waterLine: '#9bbfc8', canal: '#8db7c3', canalBank: '#d3e2df',
    wall: '#6e5240', wallTop: '#b49a7c', wallShadow: 'rgba(70,50,30,0.16)', innerWall: '#9b5545', innerWallTop: '#cfa58f',
    shadow: 'rgba(90,70,40,0.13)',
    river: '#a9c8d2', riverText: '#5a8295',
    label: '#6f5f48', area: '#8a3324', halo: '#fbf8f0'
  };
  var SITE_AREA = {
    '寺': ['#f0e0d6', '#cfa08f'], '塔': ['#f0e0d6', '#cfa08f'], '观': ['#e1e8d6', '#9fb38c'], '祠': ['#e8e0ea', '#b3a0bd'],
    '宅': ['#e9e4da', '#bdb2a0'], '署': ['#e6e1d6', '#b9ab93'], '庙': ['#efe4cf', '#c9a874'], '园': ['#e0e6cc', '#aab98e'], '其他': ['#ebe7df', '#bbb3a5']
  };
  // [图标底色, 文字色]
  var CAT = {
    '寺': ['#b55a4c', '#97463a'], '观': ['#4f8763', '#3a6b4b'], '祠': ['#87649f', '#6c4d84'], '宅': ['#7d776d', '#5f5a52'],
    '署': ['#5f7891', '#4a6077'], '庙': ['#a8823f', '#86652d'], '园': ['#6b8f4b', '#527238'], '宫': ['#a3402f', '#8a3324'],
    '阁': ['#ad5c43', '#8f4733'], '社': ['#a8823f', '#86652d'], '其他': ['#888', '#666']
  };
  CAT['塔'] = CAT['寺']; CAT['楼'] = CAT['阁']; CAT['亭'] = CAT['阁'];

  var ICON = {
    '寺': 'M12 1 8 4h8zM5 5h14l-1.5 2.5h-11zM8 8.5h8V10H8zM4 11h16l-1.5 2.5h-13zM8 14.5h8V16H8zM3 17h18l-1.5 2.5h-15zM8 20.5h8V23H8z',
    '观': 'M12 2a10 10 0 1 0 0 20 5 5 0 0 0 0-10 5 5 0 0 1 0-10zm0 3.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm0 10a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z',
    '祠': 'M12 1c1 4 6 6.5 6 12a6 6 0 0 1-12 0c0-3.5 2.2-5 2.5-8 2 1.5 3 3.5 3 6 1.5-2.5.5-6.5.5-10z',
    '宅': 'M2 11 12 3l10 8h-3v10h-5v-6h-4v6H5V11z',
    '署': 'M2 9 12 3l10 6zM4 10h3v8H4zM10.5 10h3v8h-3zM17 10h3v8h-3zM2 19h20v3H2z',
    '庙': 'M1 9c5-.5 8.5-3.5 11-7 2.5 3.5 6 6.5 11 7zM4 10h16v2H4zM5 13h2.5v7H5zM10.75 13h2.5v7h-2.5zM16.5 13H19v7h-2.5zM3 20h18v2.5H3z',
    '园': 'M12 1.5a6.5 6.5 0 0 1 6.5 6.5 5.5 5.5 0 0 1-5 5.45V18h4v3h-11v-3h4v-4.55a5.5 5.5 0 0 1-5-5.45A6.5 6.5 0 0 1 12 1.5z',
    '宫': 'M0 8.5C5 8 9 5 12 1.5 15 5 19 8 24 8.5zM3 9.5h18v2H3zM4 12.5h2.5v7H4zM10.75 12.5h2.5v7h-2.5zM17.5 12.5H20v7h-2.5zM1 20h22v2.5H1z',
    '阁': 'M1 10c5-.5 8-3.5 11-7.5 3 4 6 7 11 7.5zM5.5 11h2.5v9H5.5zM16 11h2.5v9H16zM3 20h18v2.5H3z',
    '社': 'M3 15h18v6H3zM6 10h12v4H6zM9.5 4h5v5h-5z',
    '门': 'M1 7.5 12 2l11 5.5V10H1zM2.5 11h4.5v11H2.5zM17 11h4.5v11H17zM8.5 11h7v4h-7z',
    '其他': 'M12 6a6 6 0 1 1 0 12 6 6 0 0 1 0-12z'
  };
  ICON['塔'] = ICON['寺']; ICON['楼'] = ICON['阁']; ICON['亭'] = ICON['阁'];
  function svg(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (ICON[k] || ICON['其他']) + '"/></svg>'; }

  var TYPE_NAME = { '寺': '佛寺', '塔': '塔', '观': '道观', '祠': '祆祠、波斯胡寺', '宅': '宅第', '署': '官署', '庙': '庙', '园': '园池', '宫': '殿', '阁': '阁楼亭', '社': '社稷', '其他': '其他' };
  var KIND_NAME = {
    ward: '坊', palace: '宫', imperial: '皇城', market: '市', park: '苑囿', 'street-area': '街', 'main-street-area': '大街',
    hall: '殿阁', office: '衙署', water: '池', canal: '渠', 'outer-wall': '城墙', 'outer-wall-uncertain': '城墙', 'inner-wall': '宫墙、皇城墙',
    jiacheng: '夹城', gate: '城门', pgate: '宫门', 'main-street': '大街', 'river-modern': '今日河道', 'han-wall': '汉代遗址',
    jinyuan: '苑囿（范围示意）', 'terrain-label': '地形', 'context-label': '地名', city: '外郭城'
  };

  // 出处的成书 / 发表年代（“出处”一栏后面注明，便于判断离 742 年多远）
  var SRC_DATE = [
    ['唐六典', '唐开元二十六年（738）成书'],
    ['唐会要', '北宋王溥撰，建隆二年（961）成书'],
    ['长安志', '北宋宋敏求撰，熙宁九年（1076）成书'],
    ['雍录', '南宋程大昌撰'],
    ['唐两京城坊考', '清徐松撰，道光二十八年（1848）刊'],
    ['马得志', '马得志《唐长安大明宫》，科学出版社 1959'],
    ['宿白 1978', '宿白《隋唐长安城和洛阳城》，《考古》1978 年第 6 期'],
    ['OpenStreetMap', '今日遗址或地物测绘'],
    ['考古', '现代考古资料']
  ];

  var ERAS = [[581, '开皇'], [601, '仁寿'], [605, '大业'], [617, '义宁'], [618, '武德'], [627, '贞观'], [650, '永徽'], [656, '显庆'], [661, '龙朔'], [664, '麟德'], [666, '乾封'], [668, '总章'], [670, '咸亨'], [674, '上元'], [676, '仪凤'], [679, '调露'], [680, '永隆'], [681, '开耀'], [682, '永淳'], [683, '弘道'], [684, '光宅'], [685, '垂拱'], [689, '载初'], [690, '天授'], [692, '长寿'], [694, '延载'], [695, '天册万岁'], [696, '万岁通天'], [697, '神功'], [698, '圣历'], [700, '久视'], [701, '长安'], [705, '神龙'], [707, '景龙'], [710, '景云'], [712, '先天'], [713, '开元'], [742, '天宝'], [756, '至德'], [758, '乾元'], [760, '上元'], [762, '宝应'], [763, '广德'], [765, '永泰'], [766, '大历'], [780, '建中'], [784, '兴元'], [785, '贞元'], [805, '永贞'], [806, '元和'], [821, '长庆'], [825, '宝历'], [827, '大和'], [836, '开成'], [841, '会昌'], [847, '大中'], [860, '咸通'], [874, '乾符'], [880, '广明'], [881, '中和'], [885, '光启'], [888, '文德'], [889, '龙纪'], [890, '大顺'], [892, '景福'], [894, '乾宁'], [898, '光化'], [901, '天复'], [904, '天祐']];
  var NUM = ['', '元', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  function cnNum(n) {
    if (n === 1) return '元';
    if (n <= 10) return NUM[n];
    if (n < 20) return '十' + NUM[n - 10];
    var t = Math.floor(n / 10), u = n % 10;
    return NUM[t] + '十' + (u ? NUM[u] : '');
  }
  function eraName(y) {
    var e = ERAS[0];
    for (var i = 0; i < ERAS.length; i++) if (ERAS[i][0] <= y) e = ERAS[i];
    var n = y - e[0] + 1;
    var unit = (e[1] === '天宝' && n >= 3) || e[1] === '至德' ? '载' : '年';
    return e[1] + cnNum(n) + unit;
  }

  // ---------------------------------------------------------------------------
  var YEAR = 742;
  var FONT = '"Noto Serif SC","Source Han Serif SC","Source Han Serif CN","Songti SC","STSong","SimSun","Noto Serif CJK SC",serif';

  function alive(p) {
    if (p.start == null) return true;
    return p.start <= YEAR && YEAR <= (p.end == null ? 9999 : p.end);
  }
  function nameAt(p) {
    if (p.names) for (var i = 0; i < p.names.length; i++) {
      var n = p.names[i];
      if (n[0] <= YEAR && YEAR <= n[1]) return n[2];
    }
    return p.name;
  }
  // 地图上的字由浏览器本地字体绘制（localIdeographFontFamily）。
  // 只有中日韩字符和全角符号走本地字体，所以把半角字符、破折号、间隔号换成全角，避免去下载字形文件。
  function fw(s) {
    return String(s == null ? '' : s)
      .replace(/[!-~]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) + 0xFEE0); })
      .replace(/ /g, '　').replace(/[—–]/g, '－').replace(/·/g, '・');
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  // ---------------------------------------------------------------------------
  // 地物登记：每个地物有编号 _i，悬停、点击、搜索都通过编号找回完整属性
  var FEAT = [];
  function reg(f, extra) {
    var i = FEAT.length;
    FEAT.push({ p: f.properties, g: f.geometry, link: null });
    var props = { _i: i };
    for (var k in extra) props[k] = extra[k];
    return { type: 'Feature', properties: props, geometry: f.geometry, _i: i };
  }
  function fc(arr) { return { type: 'FeatureCollection', features: arr }; }

  function siteRank(p) {
    if (/实测/.test(p.located || '') || /范围示意/.test(p.located || '')) return 1;
    if (p.type === '宅' || p.type === '园' || p.type === '其他') return 3;
    return 2;
  }

  var SRC = {};          // MapLibre 数据源内容
  var sitesByWard = {};  // 坊 → 坊内寺观宅第编号
  var byName = {};       // 名称 → 编号（搜索、链接）

  function prepare(D) {
    // 外郭城底
    SRC.city = fc(D.city.features.filter(fAlive).map(function (f) { return reg(f, {}); }));
    SRC.wards = fc(D.wards.features.filter(fAlive).map(function (f) { return reg(f, { kind: 'ward' }); }));
    SRC.palaces = fc(D.palaces.features.filter(fAlive).map(function (f) { return reg(f, { kind: f.properties.kind }); }));
    SRC.streetareas = fc(D['street-areas'].features.filter(fAlive).map(function (f) { return reg(f, { kind: f.properties.kind }); }));
    SRC.wardstreets = fc(D['ward-streets'].features.filter(fAlive).map(function (f) {
      return { type: 'Feature', properties: { kind: f.properties.kind }, geometry: f.geometry };
    }));
    SRC.water = fc(D.water.features.filter(fAlive).map(function (f) {
      return reg(f, { kind: f.properties.kind, dashed: f.properties.date_cert === '未详' });
    }));
    SRC.canals = fc(canalPieces(SRC.water.features.filter(function (f) { return f.properties.kind === 'canal'; }), SRC.streetareas.features));
    // 寺观宅第的占地示意
    var siteIdx = {};
    var sitePts = [];
    D.sites.features.filter(fAlive).forEach(function (f) {
      var p = f.properties, r = siteRank(p);
      var real = /实测/.test(p.located || '');
      var t = p.type in ICON ? p.type : '其他';
      var g = reg(f, {
        L: 'site' + r, icon: 'poi-' + t + (real ? '-r' : ''), label: fw(nameAt(p)),
        tc: (CAT[t] || CAT['其他'])[1], u: p.start == null, sk: r * 10 + (real ? 0 : 1)
      });
      siteIdx[p.ward + '|' + p.name] = g._i;
      (sitesByWard[p.ward] = sitesByWard[p.ward] || []).push(g._i);
      sitePts.push(g);
    });
    SRC.siteareas = fc(D['site-areas'].features.filter(fAlive).map(function (f) {
      var p = f.properties, c = SITE_AREA[p.type] || SITE_AREA['其他'];
      var g = reg(f, { fill: c[0], line: c[1] });
      FEAT[g._i].link = siteIdx[p.ward + '|' + p.name];
      return g;
    }));
    // 殿阁、衙署：多边形与标注一一对应（同序）
    var bl = D['building-labels'].features, bLinks = [];
    SRC.buildings = fc(D.buildings.features.map(function (f, k) {
      if (!fAlive(f)) return null;
      var g = reg(f, { kind: f.properties.kind });
      bLinks[k] = g._i;
      return g;
    }).filter(Boolean));
    var bPts = [];
    bl.forEach(function (f, k) {
      if (!fAlive(f) || bLinks[k] == null) return;
      var p = f.properties, r = p.rank || 3, t = p.icon || '宫';
      var target = FEAT[bLinks[k]].p.name === p.name ? bLinks[k] : null;
      var g = { type: 'Feature', geometry: f.geometry, properties: {
        _i: target != null ? target : reg(f, {})._i,
        L: 'b' + r, icon: 'poi-' + (t in ICON ? t : '其他'), label: fw(nameAt(p)), tc: (CAT[t] || CAT['宫'])[1],
        u: p.start == null, sk: r
      } };
      bPts.push(g);
    });
    SRC.walls = fc(D.walls.features.filter(fAlive).map(function (f) { return reg(f, { kind: f.properties.kind }); }));
    SRC.streets = fc(D.streets.features.filter(fAlive).map(function (f) { return reg(f, { label: fw(f.properties.name) }); }));
    var gatePts = D.gates.features.filter(fAlive).map(function (f) {
      var p = f.properties;
      var major = p.side !== '皇城' && p.side !== '宫城' && ['兴安门', '建福门', '望仙门', '延政门'].indexOf(p.name) < 0;
      return reg(f, { L: major ? 'gmaj' : 'gmin', icon: major ? 'gate' : 'gate-s', label: fw(nameAt(p)), sk: major ? 0 : 1, gs: gateSide(p, f.geometry.coordinates) });
    });
    var pgPts = D['palace-gates'].features.filter(fAlive).map(function (f) {
      var p = f.properties;
      return reg(f, { L: p.rank === 1 ? 'pg1' : 'pg2', icon: 'gate-s', label: fw(nameAt(p)), sk: p.rank || 2 });
    });
    var wgPts = D['ward-gates'].features.filter(fAlive).map(function (f) {
      return { type: 'Feature', geometry: f.geometry, properties: { L: 'wg', icon: 'gate-w' } };
    });
    SRC.points = fc(sitePts.concat(bPts, gatePts, pgPts, wgPts));
    SRC.labels = fc(D.labels.features.filter(function (f) { return fAlive(f) && f.properties.kind !== 'street-label'; }).map(function (f) {
      var p = f.properties;
      var target = null;
      if (p.kind === 'ward-label') target = findIn(SRC.wards, nameAt(p));
      else target = findIn(SRC.palaces, p.name) || findIn(SRC.palaces, nameAt(p));
      return { type: 'Feature', geometry: f.geometry, properties: {
        _i: target, kind: p.kind, size: p.size || 'm', label: fw(nameAt(p))
      } };
    }));
    SRC.context = fc(D.context.features.filter(fAlive).map(function (f) {
      var p = f.properties;
      return reg(f, { kind: p.kind, label: fw(p.label || p.name), size: p.size || 'm' });
    }));

    FEAT.forEach(function (F, i) {
      var n = nameAt(F.p);
      if (n && !(n in byName)) byName[n] = i;
    });
  }
  function fAlive(f) { return alive(f.properties); }

  // 城门名标在城墙外侧（S 南、N 北、E 东、W 西）
  var GATE_SIDE = { '朱雀门': 'S', '安上门': 'S', '含光门': 'S', '景风门': 'E', '延喜门': 'E', '顺义门': 'W', '安福门': 'W', '承天门': 'S', '玄武门': 'N' };
  function gateSide(p, ll) {
    if (GATE_SIDE[p.name]) return GATE_SIDE[p.name];
    if (p.side === '南') return 'S';
    if (p.side === '东') return 'E';
    if (p.side === '西') return 'W';
    // 北墙东段的门（兴安门以东）是大明宫南门，北面是宫内，名字放在墙南
    return ll[0] > 108.95 ? 'S' : 'N';
  }

  // ---------------------------------------------------------------------------
  // 水渠：拐角改成圆弧，再按是否在大街内切段——
  // 顺着大街走的段画在街面之上（否则会被街面盖住），横穿大街的段画在街面之下（街面压过去，像桥）。
  var MX = 92030, MY = 110950; // 北纬 34.25° 附近，1 度经度、纬度约合的米数
  function smoothLine(c, R) {
    if (c.length < 3) return c.slice();
    var out = [c[0]];
    function dist(a, b) { return Math.hypot((b[0] - a[0]) * MX, (b[1] - a[1]) * MY); }
    function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
    for (var i = 1; i < c.length - 1; i++) {
      var a = c[i - 1], v = c[i], b = c[i + 1];
      var la = dist(a, v), lb = dist(v, b);
      var d = Math.min(R, la * 0.45, lb * 0.45);
      if (d < 1) { out.push(v); continue; }
      var p0 = lerp(v, a, d / la), p2 = lerp(v, b, d / lb);
      for (var k = 0; k <= 8; k++) {
        var t = k / 8, u = 1 - t;
        out.push([u * u * p0[0] + 2 * u * t * v[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * v[1] + t * t * p2[1]]);
      }
    }
    out.push(c[c.length - 1]);
    return out;
  }
  function canalPieces(canals, streets) {
    var rects = streets.map(function (f) {
      var r = FEAT[f._i].g.coordinates[0], x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      r.forEach(function (q) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); });
      return { x0: x0, x1: x1, y0: y0, y1: y1, h: (x1 - x0) * MX > (y1 - y0) * MY };
    });
    function part(a, b) {
      var mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      var h = Math.abs(b[0] - a[0]) * MX >= Math.abs(b[1] - a[1]) * MY, over = false;
      for (var i = 0; i < rects.length; i++) {
        var r = rects[i];
        if (mx < r.x0 || mx > r.x1 || my < r.y0 || my > r.y1) continue;
        if (r.h !== h) return 'u';
        over = true;
      }
      return over ? 'o' : 'u';
    }
    var out = [];
    canals.forEach(function (f) {
      var F = FEAT[f._i];
      var c = smoothLine(F.g.coordinates, 60);
      F.g = { type: 'LineString', coordinates: c };   // 悬停、选中也用圆角后的线
      var dense = [c[0]];
      for (var i = 1; i < c.length; i++) {
        var a = c[i - 1], b = c[i], n = Math.max(1, Math.ceil(Math.hypot((b[0] - a[0]) * MX, (b[1] - a[1]) * MY) / 12));
        for (var k = 1; k <= n; k++) dense.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
      }
      var cur = null, run = null;
      for (i = 1; i < dense.length; i++) {
        var t = part(dense[i - 1], dense[i]);
        if (t !== cur) {
          if (run) out.push(run);
          cur = t;
          run = { type: 'Feature', properties: { _i: f._i, part: t, dashed: f.properties.dashed }, geometry: { type: 'LineString', coordinates: [dense[i - 1]] } };
        }
        run.geometry.coordinates.push(dense[i]);
      }
      if (run) out.push(run);
    });
    return out;
  }
  function findIn(col, name) {
    for (var i = 0; i < col.features.length; i++) {
      var f = col.features[i];
      if (nameAt(FEAT[f._i].p) === name || FEAT[f._i].p.name === name) return f._i;
    }
    // 曲江·芙蓉园 ↔ 芙蓉园
    for (i = 0; i < col.features.length; i++) {
      if ((FEAT[col.features[i]._i].p.name || '').indexOf(name) >= 0) return col.features[i]._i;
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // 图标：用画布画成位图（圆底 + 白色图形），2 倍分辨率
  function addIcons(map) {
    function glyph(x, key, cx, cy, s) {
      x.save();
      x.translate(cx - s / 2, cy - s / 2);
      x.scale(s / 24, s / 24);
      x.fillStyle = '#fff';
      x.fill(new Path2D(ICON[key] || ICON['其他']));
      x.restore();
    }
    Object.keys(ICON).forEach(function (k) {
      var col = (CAT[k] || CAT['其他'])[0];
      [false, true].forEach(function (ring) {
        var S = ring ? 26 : 22;
        var id = 'poi-' + k + (ring ? '-r' : '');
        var c = document.createElement('canvas'), r = 2;
        c.width = c.height = S * r;
        var x = c.getContext('2d');
        x.scale(r, r);
        var m = S / 2;
        if (ring) {
          x.beginPath(); x.arc(m, m, m - 0.5, 0, 7); x.fillStyle = '#fff'; x.fill();
          x.lineWidth = 2; x.strokeStyle = '#c0392b'; x.stroke();
        }
        x.beginPath(); x.arc(m, m, 9.5, 0, 7); x.fillStyle = '#fff'; x.fill();
        x.beginPath(); x.arc(m, m, 8.5, 0, 7); x.fillStyle = col; x.fill();
        glyph(x, k, m, m, 11);
        map.addImage(id, x.getImageData(0, 0, S * r, S * r), { pixelRatio: r });
      });
    });
    [['gate', 20, '#6e5240', 12], ['gate-s', 16, '#9a7a60', 10]].forEach(function (g) {
      var S = g[1], r = 2, c = document.createElement('canvas');
      c.width = c.height = S * r;
      var x = c.getContext('2d');
      x.scale(r, r);
      x.fillStyle = '#fff';
      roundRect(x, 0.5, 0.5, S - 1, S - 1, 4); x.fill();
      x.fillStyle = g[2];
      roundRect(x, 1.5, 1.5, S - 3, S - 3, 3.5); x.fill();
      glyph(x, '门', S / 2, S / 2, g[3]);
      map.addImage(g[0], x.getImageData(0, 0, S * r, S * r), { pixelRatio: r });
    });
    (function () {
      var S = 8, r = 2, c = document.createElement('canvas');
      c.width = c.height = S * r;
      var x = c.getContext('2d');
      x.scale(r, r);
      x.fillStyle = '#fff'; x.fillRect(0.5, 0.5, 7, 7);
      x.fillStyle = '#b29b7c'; x.fillRect(1.5, 1.5, 5, 5);
      map.addImage('gate-w', x.getImageData(0, 0, S * r, S * r), { pixelRatio: r });
    })();
  }
  function roundRect(x, a, b, w, h, r) {
    x.beginPath();
    x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r);
    x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath();
  }

  // ---------------------------------------------------------------------------
  // 样式
  var Z = function (stops) { return ['interpolate', ['linear'], ['zoom']].concat(stops); };
  var ZE = function (stops) { return ['interpolate', ['exponential', 1.6], ['zoom']].concat(stops); };
  var TEXT_REG = ['Noto Serif SC Regular'], TEXT_BOLD = ['Noto Serif SC Bold'];
  // 淡入：minzoom 处透明，+0.5 级完全显示；年代未详的打七折
  function fadeIn(z0, full) { return Z([z0, 0, z0 + 0.5, full == null ? 1 : full]); }
  function fadeInU(z0) { return Z([z0, 0, z0 + 0.5, ['case', ['==', ['get', 'u'], true], 0.62, 1]]); }

  // 不透明度可随现代底图调整的图层：[图层, 属性, 原值]
  var OPAC = [];
  // 文字光晕：与城内底色相融的柔和描边
  var HALO = 'rgba(251,248,240,0.94)', HALO_OUT = 'rgba(242,237,225,0.92)';

  function poiLayer(id, L, minzoom, size) {
    return {
      id: id, type: 'symbol', source: 'points', minzoom: minzoom, filter: ['==', ['get', 'L'], L],
      layout: {
        'icon-image': ['get', 'icon'], 'icon-size': Z([minzoom, 0.8, minzoom + 2, 1]),
        'text-field': ['get', 'label'], 'text-font': TEXT_REG, 'text-size': Z([minzoom, size - 1.5, 18, size + 2]),
        'text-variable-anchor': ['right', 'left', 'top', 'bottom'], 'text-radial-offset': 0.95, 'text-justify': 'auto',
        'text-optional': true, 'text-max-width': 6, 'text-padding': 2, 'icon-padding': 1,
        'symbol-sort-key': ['get', 'sk']
      },
      paint: {
        'text-color': ['get', 'tc'], 'text-halo-color': HALO, 'text-halo-width': 1.8, 'text-halo-blur': 0.6,
        'text-opacity': fadeInU(minzoom), 'icon-opacity': fadeInU(minzoom)
      }
    };
  }

  function buildStyle(cfg) {
    var attrTang = '复原：本项目据《长安志》《唐两京城坊考》与考古资料 · <a href="' + cfg.sources + '" target="_blank" rel="noopener">数据来源</a>';
    var style = {
      version: 8,
      glyphs: 'fonts/{fontstack}/{range}.pbf',
      sources: {
        dem: {
          // 只取到第 10 级：放大时由低分辨率插值，晕渲自然柔化，不出现碎纹
          type: 'raster-dem', encoding: 'terrarium', tileSize: 256, maxzoom: 10,
          tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
          attribution: '地形晕渲：今日 DEM（Mapzen Terrain Tiles / AWS Open Data，SRTM 等）'
        },
        'base-osm': { type: 'raster', tileSize: 256, maxzoom: 19, tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 贡献者' },
        'base-carto': { type: 'raster', tileSize: 256, maxzoom: 19,
          tiles: ['a', 'b', 'c', 'd'].map(function (s) { return 'https://' + s + '.basemaps.cartocdn.com/light_all/{z}/{x}/{y}@2x.png'; }),
          attribution: '&copy; OpenStreetMap 贡献者 &copy; CARTO' },
        'base-esri': { type: 'raster', tileSize: 256, maxzoom: 19,
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
          attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics' },
        hl: { type: 'geojson', data: fc([]) },
        sel: { type: 'geojson', data: fc([]) }
      },
      layers: [{ id: 'bg', type: 'background', paint: { 'background-color': C.bg } }]
    };
    Object.keys(SRC).forEach(function (k) {
      style.sources[k] = { type: 'geojson', data: SRC[k], tolerance: 0.3 };
    });
    style.sources.context.attribution = '今河道、汉未央宫遗址 &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 贡献者';
    style.sources.city.attribution = attrTang;
    var L = style.layers;
    function add(l) { L.push(l); return l; }
    function op(id, prop, v) { OPAC.push([id, prop, v]); return v; }

    ['osm', 'carto', 'esri'].forEach(function (b) {
      add({ id: 'base-' + b, type: 'raster', source: 'base-' + b, layout: { visibility: 'none' } });
    });
    add({ id: 'hillshade', type: 'hillshade', source: 'dem', paint: {
      'hillshade-exaggeration': 0.45, 'hillshade-illumination-direction': 315,
      'hillshade-shadow-color': 'rgba(110,90,60,0.2)', 'hillshade-highlight-color': 'rgba(255,253,246,0.16)',
      'hillshade-accent-color': 'rgba(110,90,60,0.06)'
    } });

    // ---------- 城外背景 ----------
    add({ id: 'jinyuan-fill', type: 'fill', source: 'context', filter: ['==', ['get', 'kind'], 'jinyuan'],
      paint: { 'fill-color': '#b3b994', 'fill-opacity': 0.14 } });
    add({ id: 'jinyuan-line', type: 'line', source: 'context', filter: ['==', ['get', 'kind'], 'jinyuan'],
      paint: { 'line-color': '#97a07a', 'line-width': Z([10, 1, 15, 1.8]), 'line-dasharray': [4, 3], 'line-opacity': 0.75 } });
    add({ id: 'river', type: 'line', source: 'context', filter: ['==', ['get', 'kind'], 'river-modern'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': C.river, 'line-width': ZE([9, 1, 13, 2.2, 17, 6]), 'line-opacity': 0.9 } });
    add({ id: 'han-wall', type: 'line', source: 'context', filter: ['==', ['get', 'kind'], 'han-wall'],
      paint: { 'line-color': '#9c8664', 'line-width': Z([11, 1, 16, 3]), 'line-opacity': 0.9 } });

    // ---------- 城内 ----------
    add({ id: 'city-shadow', type: 'line', source: 'city', paint: { 'line-color': 'rgba(90,70,40,0.10)', 'line-width': ZE([10, 4, 14, 12, 17, 30]), 'line-blur': ZE([10, 4, 14, 12, 17, 30]), 'line-opacity': op('city-shadow', 'line-opacity', 1) } });
    add({ id: 'city', type: 'fill', source: 'city', paint: { 'fill-color': C.city, 'fill-opacity': op('city', 'fill-opacity', 1) } });
    add({ id: 'wards-fill', type: 'fill', source: 'wards', paint: { 'fill-color': C.ward, 'fill-opacity': op('wards-fill', 'fill-opacity', 1) } });
    add({ id: 'wards-line', type: 'line', source: 'wards', paint: { 'line-color': C.wardLine, 'line-width': Z([11, 0.4, 14, 0.9, 17, 1.6]), 'line-opacity': op('wards-line', 'line-opacity', 1) } });
    var PK = ['match', ['get', 'kind'], 'palace', C.palace, 'imperial', C.imperial, 'market', C.market, 'park', C.park, C.street];
    var PL = ['match', ['get', 'kind'], 'palace', C.palaceLine, 'imperial', C.imperialLine, 'market', C.marketLine, 'park', C.parkLine, C.street];
    add({ id: 'palaces-fill', type: 'fill', source: 'palaces', paint: { 'fill-color': PK, 'fill-opacity': op('palaces-fill', 'fill-opacity', 1) } });
    add({ id: 'palaces-line', type: 'line', source: 'palaces', filter: ['!=', ['get', 'kind'], 'street-area'],
      paint: { 'line-color': PL, 'line-width': Z([11, 0.6, 14, 1.2, 17, 2]), 'line-opacity': op('palaces-line', 'line-opacity', 1) } });
    // 水渠（横穿大街的段）：画在街面之下，街面压过去即成桥
    var CW = ['interpolate', ['exponential', 2], ['zoom'], 11, 1, 13, 1.6, 14, 2.3, 16, 4.6, 18, 13];
    var CB = ['interpolate', ['exponential', 2], ['zoom'], 11, 2, 14, 4.5, 16, 8.5, 18, 21];
    function canal(id, part, dashed, cap) {
      var f = ['all', ['==', ['get', 'dashed'], dashed]];
      if (part) f.push(['==', ['get', 'part'], part]);
      add({ id: id + '-bank', type: 'line', source: 'canals', filter: f, minzoom: 13,
        layout: { 'line-cap': cap, 'line-join': 'round' },
        paint: { 'line-color': C.canalBank, 'line-width': CB, 'line-opacity': op(id + '-bank', 'line-opacity', Z([13, 0, 13.6, 0.9])) } });
      var l = add({ id: id, type: 'line', source: 'canals', filter: f,
        layout: { 'line-cap': cap, 'line-join': 'round' },
        paint: { 'line-color': C.canal, 'line-width': CW, 'line-opacity': op(id, 'line-opacity', 1) } });
      if (dashed) l.paint['line-dasharray'] = [2, 1.5];
    }
    canal('canal-u', 'u', false, 'round');
    canal('canal-d', null, true, 'butt');
    // 大街：先画极细暖灰描边，再盖不透明街面，十字路口不会叠出色块
    add({ id: 'streetareas-casing', type: 'line', source: 'streetareas', minzoom: 11.5,
      paint: { 'line-color': ['match', ['get', 'kind'], 'main-street-area', C.mainStreetLine, C.streetLine],
        'line-width': Z([11.5, 0.6, 14, 1.4, 17, 2.6]), 'line-opacity': op('streetareas-casing', 'line-opacity', Z([11.5, 0, 12.5, 1])) } });
    add({ id: 'streetareas', type: 'fill', source: 'streetareas',
      paint: { 'fill-color': ['match', ['get', 'kind'], 'main-street-area', C.mainStreet, C.street], 'fill-opacity': op('streetareas', 'fill-opacity', 1) } });
    add({ id: 'wardstreets', type: 'fill', source: 'wardstreets', minzoom: 12.8, filter: ['==', ['get', 'kind'], 'ward-street'],
      paint: { 'fill-color': C.wardStreet, 'fill-opacity': op('wardstreets', 'fill-opacity', Z([12.8, 0, 13.4, 1])) } });
    add({ id: 'wardlanes', type: 'fill', source: 'wardstreets', minzoom: 14.6, filter: ['==', ['get', 'kind'], 'ward-lane'],
      paint: { 'fill-color': C.wardLane, 'fill-opacity': op('wardlanes', 'fill-opacity', Z([14.6, 0, 15.2, 1])) } });
    // 水渠（顺着大街走的段）：画在街面之上，平头收口，不伸进横街
    canal('canal-o', 'o', false, 'butt');
    // 城内微地形（今 DEM）：极淡，能看出乐游原等高地
    add({ id: 'hillshade-in', type: 'hillshade', source: 'dem', minzoom: 10, maxzoom: 16, paint: {
      'hillshade-exaggeration': 0.6, 'hillshade-illumination-direction': 315,
      'hillshade-shadow-color': 'rgba(110,90,60,0.10)', 'hillshade-highlight-color': 'rgba(255,255,255,0.06)',
      'hillshade-accent-color': 'rgba(110,90,60,0.03)'
    } });
    add({ id: 'water-fill', type: 'fill', source: 'water', filter: ['==', ['get', 'kind'], 'water'],
      paint: { 'fill-color': C.water, 'fill-opacity': op('water-fill', 'fill-opacity', 1) } });
    add({ id: 'water-line', type: 'line', source: 'water', filter: ['==', ['get', 'kind'], 'water'],
      paint: { 'line-color': C.waterLine, 'line-width': Z([12, 0.5, 16, 1.4]), 'line-opacity': op('water-line', 'line-opacity', 0.8) } });
    // 寺观宅第、殿阁衙署：淡色实底 + 极轻投影 + 实线轮廓
    add({ id: 'siteareas-shadow', type: 'fill', source: 'siteareas', minzoom: 14,
      paint: { 'fill-color': C.shadow, 'fill-translate': [1, 1.5], 'fill-antialias': false, 'fill-opacity': op('siteareas-shadow', 'fill-opacity', Z([14, 0, 14.5, 1])) } });
    add({ id: 'siteareas', type: 'fill', source: 'siteareas', minzoom: 14,
      paint: { 'fill-color': ['get', 'fill'], 'fill-opacity': op('siteareas', 'fill-opacity', Z([14, 0, 14.5, 1])) } });
    add({ id: 'siteareas-line', type: 'line', source: 'siteareas', minzoom: 14,
      paint: { 'line-color': ['get', 'line'], 'line-width': Z([14, 0.7, 17, 1.2]), 'line-opacity': op('siteareas-line', 'line-opacity', Z([14, 0, 14.5, 0.9])) } });
    add({ id: 'buildings-shadow', type: 'fill', source: 'buildings', minzoom: 13.4,
      paint: { 'fill-color': C.shadow, 'fill-translate': [1, 1.5], 'fill-antialias': false, 'fill-opacity': op('buildings-shadow', 'fill-opacity', Z([13.4, 0, 14, 1])) } });
    add({ id: 'buildings-fill', type: 'fill', source: 'buildings', minzoom: 13.4,
      paint: { 'fill-color': ['match', ['get', 'kind'], 'hall', C.hall, 'office', C.office, C.park],
        'fill-opacity': op('buildings-fill', 'fill-opacity', Z([13.4, 0, 14, 1])) } });
    add({ id: 'buildings-line', type: 'line', source: 'buildings', minzoom: 13.4,
      paint: { 'line-color': ['match', ['get', 'kind'], 'hall', C.hallLine, 'office', C.officeLine, C.parkLine],
        'line-width': Z([14, 0.6, 17, 1.2]), 'line-opacity': op('buildings-line', 'line-opacity', Z([13.4, 0, 14, 1])) } });

    // 城墙
    var W = function (a, b, c) { return ZE([11, a, 14, b, 17, c]); };
    var isOuter = ['==', ['get', 'kind'], 'outer-wall'], isInner = ['==', ['get', 'kind'], 'inner-wall'];
    // 单侧柔和投影（向东南偏移），让城墙有厚度
    [['wall-shadow', ['any', isOuter, ['==', ['get', 'kind'], 'outer-wall-uncertain']], W(2.6, 6, 15), W(1.5, 3, 7)],
     ['wall-shadow-in', isInner, W(1.6, 3.5, 8), W(1, 2, 4)]].forEach(function (w) {
      add({ id: w[0], type: 'line', source: 'walls', filter: w[1], layout: { 'line-join': 'round' },
        paint: { 'line-color': C.wallShadow, 'line-width': w[2], 'line-blur': w[3], 'line-translate': [1.5, 2],
          'line-opacity': op(w[0], 'line-opacity', 1) } });
    });
    add({ id: 'wall-outer', type: 'line', source: 'walls', filter: isOuter,
      layout: { 'line-join': 'round' }, paint: { 'line-color': C.wall, 'line-width': W(1.8, 4, 10), 'line-opacity': op('wall-outer', 'line-opacity', 1) } });
    add({ id: 'wall-outer-u', type: 'line', source: 'walls', filter: ['==', ['get', 'kind'], 'outer-wall-uncertain'],
      paint: { 'line-color': C.wall, 'line-width': W(1.5, 3.4, 8.5), 'line-dasharray': [2, 1.6], 'line-opacity': op('wall-outer-u', 'line-opacity', 0.85) } });
    add({ id: 'wall-inner', type: 'line', source: 'walls', filter: isInner,
      layout: { 'line-join': 'round' }, paint: { 'line-color': C.innerWall, 'line-width': W(1.1, 2.6, 6), 'line-opacity': op('wall-inner', 'line-opacity', 1) } });
    // 墙顶一道浅色细线：放大后城墙成为“双线”的墙体，而不是一根铁丝
    [['wall-top', isOuter, C.wallTop, W(0.3, 1, 3.2)], ['wall-top-in', isInner, C.innerWallTop, W(0.2, 0.6, 1.8)]].forEach(function (w) {
      add({ id: w[0], type: 'line', source: 'walls', minzoom: 13, filter: w[1], layout: { 'line-join': 'round' },
        paint: { 'line-color': w[2], 'line-width': w[3], 'line-opacity': op(w[0], 'line-opacity', Z([13, 0, 13.8, 0.9])) } });
    });
    add({ id: 'wall-jiacheng', type: 'line', source: 'walls', filter: ['==', ['get', 'kind'], 'jiacheng'],
      paint: { 'line-color': C.innerWall, 'line-width': W(0.8, 1.8, 3.6), 'line-dasharray': [1, 2], 'line-opacity': op('wall-jiacheng', 'line-opacity', 0.85) } });
    // 主干道点击区（透明）
    add({ id: 'streets-hit', type: 'line', source: 'streets', paint: { 'line-color': '#000', 'line-opacity': 0, 'line-width': Z([11, 6, 16, 24]) } });

    // 悬停 / 选中
    add({ id: 'hl-fill', type: 'fill', source: 'hl', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#c8794f', 'fill-opacity': 0.12 } });
    add({ id: 'hl-line', type: 'line', source: 'hl', filter: ['!=', ['geometry-type'], 'Point'], paint: { 'line-color': '#c8794f', 'line-width': 2.2, 'line-opacity': 0.9 } });
    add({ id: 'sel-fill', type: 'fill', source: 'sel', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#b5402c', 'fill-opacity': 0.12 } });
    add({ id: 'sel-line', type: 'line', source: 'sel', filter: ['!=', ['geometry-type'], 'Point'], paint: { 'line-color': '#b5402c', 'line-width': 3 } });
    add({ id: 'hl-pt', type: 'circle', source: 'hl', filter: ['==', ['geometry-type'], 'Point'],
      paint: { 'circle-radius': 15, 'circle-color': 'rgba(200,121,79,0.18)', 'circle-stroke-color': '#c8794f', 'circle-stroke-width': 1.5 } });
    add({ id: 'sel-pt', type: 'circle', source: 'sel', filter: ['==', ['geometry-type'], 'Point'],
      paint: { 'circle-radius': 17, 'circle-color': 'rgba(181,64,44,0.15)', 'circle-stroke-color': '#b5402c', 'circle-stroke-width': 2.5 } });

    // ---------- 文字与图标：越靠后，避让时越优先 ----------
    add({ id: 'sym-wg', type: 'symbol', source: 'points', minzoom: 15.8, filter: ['==', ['get', 'L'], 'wg'],
      layout: { 'icon-image': 'gate-w', 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'icon-size': Z([15.8, 0.7, 18, 1.1]) },
      paint: { 'icon-opacity': fadeIn(15.8) } });
    add({ id: 'sym-river', type: 'symbol', source: 'context', minzoom: 10, filter: ['==', ['get', 'kind'], 'river-modern'],
      layout: { 'symbol-placement': 'line', 'text-field': ['get', 'label'], 'text-font': TEXT_REG, 'text-size': Z([10, 10.5, 15, 13]),
        'symbol-spacing': 420, 'text-letter-spacing': 0.15, 'text-max-angle': 35 },
      paint: { 'text-color': C.riverText, 'text-halo-color': HALO_OUT, 'text-halo-width': 1.6, 'text-halo-blur': 0.6 } });
    add({ id: 'sym-street', type: 'symbol', source: 'streets', minzoom: 12.6,
      layout: { 'symbol-placement': 'line', 'text-field': ['get', 'label'], 'text-font': TEXT_REG, 'text-size': Z([12.6, 10.5, 16, 14]),
        'symbol-spacing': 360, 'text-letter-spacing': 0.5, 'text-max-angle': 20 },
      paint: { 'text-color': '#8c7046', 'text-halo-color': C.mainStreet, 'text-halo-width': 1.8, 'text-halo-blur': 0.6, 'text-opacity': fadeIn(12.6) } });
    add({ id: 'sym-terrain', type: 'symbol', source: 'context', minzoom: 10, maxzoom: 15,
      filter: ['==', ['get', 'kind'], 'terrain-label'],
      layout: { 'text-field': ['get', 'label'], 'text-font': TEXT_REG, 'text-size': Z([10, 12, 14, 15]), 'text-letter-spacing': 0.6 },
      paint: { 'text-color': '#8a7650', 'text-halo-color': HALO_OUT, 'text-halo-width': 1.8, 'text-halo-blur': 0.8 } });
    add(poiLayer('sym-site3', 'site3', 15.6, 12));
    add(poiLayer('sym-b3', 'b3', 15.8, 12));
    add(poiLayer('sym-pg2', 'pg2', 15.6, 11.5));
    add(poiLayer('sym-site2', 'site2', 14.6, 12));
    add(poiLayer('sym-b2', 'b2', 14.8, 12.5));
    add(poiLayer('sym-pg1', 'pg1', 14.6, 12));
    add(poiLayer('sym-site1', 'site1', 13.6, 12.5));
    add(poiLayer('sym-b1', 'b1', 13.8, 13));
    add({ id: 'sym-ward', type: 'symbol', source: 'labels', minzoom: 12.9, filter: ['==', ['get', 'kind'], 'ward-label'],
      layout: { 'text-field': ['get', 'label'], 'text-font': TEXT_REG, 'text-size': Z([12.9, 10, 14, 12, 16, 15, 18, 18]),
        'text-letter-spacing': 0.15, 'text-padding': 3, 'text-max-width': 8 },
      // 光晕取坊的底色：压到坊内街巷时把线条遮住，字不显得“压线”
      paint: { 'text-color': C.label, 'text-halo-color': C.ward, 'text-halo-width': 2, 'text-halo-blur': 0.8, 'text-opacity': fadeIn(12.9) } });
    add(poiLayer('sym-gmin', 'gmin', 13.6, 12));
    add({ id: 'sym-context', type: 'symbol', source: 'context', minzoom: 10, filter: ['==', ['get', 'kind'], 'context-label'],
      layout: { 'text-field': ['get', 'label'], 'text-font': TEXT_REG,
        'text-size': Z([10, ['match', ['get', 'size'], 'l', 13, 11], 14, ['match', ['get', 'size'], 'l', 17, 14]]), 'text-letter-spacing': 0.35, 'text-max-width': 20 },
      paint: { 'text-color': '#6f7556', 'text-halo-color': HALO_OUT, 'text-halo-width': 1.8, 'text-halo-blur': 0.8 } });
    var gm = poiLayer('sym-gmaj', 'gmaj', 11.2, 12);
    gm.layout['text-letter-spacing'] = 0.12;
    gm.paint['text-opacity'] = fadeIn(11.7);
    add(gm);
    // 城门名：放在城墙外侧，不压墙线；外侧放不下再退到两旁
    var GATE_ANCHOR = ['match', ['get', 'gs'],
      'S', ['literal', ['top', [0, 1], 'left', [0.9, 0.2], 'right', [-0.9, 0.2]]],
      'N', ['literal', ['bottom', [0, -1], 'left', [0.9, -0.2], 'right', [-0.9, -0.2]]],
      'E', ['literal', ['left', [1, 0], 'top', [0.2, 0.9], 'bottom', [0.2, -0.9]]],
      ['literal', ['right', [-1, 0], 'top', [-0.2, 0.9], 'bottom', [-0.2, -0.9]]]];
    L.forEach(function (l) {
      if (l.id !== 'sym-gmaj' && l.id !== 'sym-gmin') return;
      delete l.layout['text-variable-anchor'];
      delete l.layout['text-radial-offset'];
      l.layout['text-variable-anchor-offset'] = GATE_ANCHOR;
    });
    L.forEach(function (l) { if (/^sym-(g|pg)/.test(l.id)) l.paint['text-color'] = '#5e4535'; });
    add({ id: 'sym-area', type: 'symbol', source: 'labels', minzoom: 10, maxzoom: 15.6, filter: ['==', ['get', 'kind'], 'area-label'],
      layout: { 'text-field': ['get', 'label'], 'text-font': TEXT_BOLD,
        'text-size': Z([10, ['match', ['get', 'size'], 'l', 11, 9.5], 12, ['match', ['get', 'size'], 'l', 14, 11.5],
          13, ['match', ['get', 'size'], 'l', 17, 13], 15, ['match', ['get', 'size'], 'l', 21, 16]]),
        'text-letter-spacing': 0.4, 'text-padding': 4, 'text-allow-overlap': false },
      paint: { 'text-color': C.area, 'text-halo-color': HALO, 'text-halo-width': 2, 'text-halo-blur': 0.8,
        'text-opacity': Z([14.8, 1, 15.5, 0]) } });
    return style;
  }

  // ---------------------------------------------------------------------------
  // 图层开关
  var GROUPS = [
    ['坊与坊名', ['wards-fill', 'wards-line', 'sym-ward'], true],
    ['宫城、皇城、市、苑', ['palaces-fill', 'palaces-line', 'sym-area'], true],
    ['大街与街名', ['streetareas', 'streetareas-casing', 'sym-street'], true],
    ['水系（池、渠）', ['water-fill', 'water-line', 'canal-u', 'canal-u-bank', 'canal-o', 'canal-o-bank', 'canal-d', 'canal-d-bank'], true],
    ['城墙与城门', ['wall-shadow', 'wall-shadow-in', 'wall-outer', 'wall-outer-u', 'wall-inner', 'wall-top', 'wall-top-in', 'wall-jiacheng', 'sym-gmaj', 'sym-gmin'], true],
    ['宫殿、衙署（放大后显示）', ['buildings-shadow', 'buildings-fill', 'buildings-line', 'sym-b1', 'sym-b2', 'sym-b3', 'sym-pg1', 'sym-pg2'], true],
    ['寺观、宅第（放大后显示）', ['siteareas-shadow', 'siteareas', 'siteareas-line', 'sym-site1', 'sym-site2', 'sym-site3'], true],
    ['坊内街巷与坊门', ['wardstreets', 'wardlanes', 'sym-wg'], true],
    ['地形晕渲（今日地形）', ['hillshade', 'hillshade-in', 'sym-terrain'], true],
    ['今日河道（非唐代河道）', ['river', 'sym-river'], true],
    ['禁苑、汉城遗址（示意）', ['jinyuan-fill', 'jinyuan-line', 'han-wall', 'sym-context'], true]
  ];
  var BASES = [
    ['none', '复原图', 'linear-gradient(135deg,#fcfaf4 0 45%,#f2ede1 45%)'],
    ['carto', '现代浅色', 'linear-gradient(135deg,#f2f2f0 0 50%,#dfe7ec 50%)'],
    ['osm', '现代街道', 'linear-gradient(135deg,#f2efe9 0 40%,#fcd6a4 40% 52%,#f2efe9 52%)'],
    ['esri', '卫星影像', 'linear-gradient(135deg,#566b4a,#8c8a6a 60%,#4b5b45)']
  ];

  // 点击 / 悬停可响应的图层（越靠前越优先）
  var HIT = ['sym-area', 'sym-gmaj', 'sym-context', 'sym-gmin', 'sym-ward', 'sym-b1', 'sym-site1', 'sym-pg1', 'sym-b2', 'sym-site2',
    'sym-pg2', 'sym-b3', 'sym-site3', 'sym-terrain', 'buildings-fill', 'siteareas', 'water-fill', 'canal-o', 'canal-u', 'canal-d',
    'streets-hit', 'palaces-fill', 'wards-fill', 'han-wall', 'river', 'jinyuan-fill'];

  // ---------------------------------------------------------------------------
  var map, cfg, isMobile = function () { return window.matchMedia('(max-width: 640px)').matches; };
  var hoverI = null, selI = null;

  function hitAt(pt) {
    var pad = 4;
    // 只认已经淡入的图层（刚过 minzoom 时几乎透明，不应被点中）
    var z = map.getZoom();
    var layers = HIT.filter(function (id) {
      var l = map.getLayer(id);
      return l && map.getLayoutProperty(id, 'visibility') !== 'none' && z >= (l.minzoom || 0) + 0.25;
    });
    var feats = map.queryRenderedFeatures([[pt.x - pad, pt.y - pad], [pt.x + pad, pt.y + pad]], { layers: layers });
    var best = null, bestRank = 1e9;
    feats.forEach(function (f) {
      if (f.properties._i == null) return;
      var r = HIT.indexOf(f.layer.id);
      if (r < bestRank) { bestRank = r; best = f; }
    });
    return best ? resolve(+best.properties._i) : null;
  }
  function resolve(i) {
    var F = FEAT[i];
    return F && F.link != null ? F.link : i;
  }
  function geomFor(i) {
    var F = FEAT[i];
    return F ? { type: 'Feature', properties: {}, geometry: F.g } : null;
  }
  function setHover(i) {
    if (i === hoverI) return;
    hoverI = i;
    map.getSource('hl').setData(fc(i == null || i === selI ? [] : [geomFor(i)]));
    map.getCanvas().style.cursor = i == null ? '' : 'pointer';
  }
  function kindLabel(p) {
    if (p.kind === 'site' || p.kind === 'site-area') return TYPE_NAME[p.type] || p.type;
    if (p.kind === 'building-label') return '';
    if (p.kind === 'palace' && /池|园|苑/.test(p.name)) return '苑囿';
    return KIND_NAME[p.kind] || '';
  }

  // ---------------------------------------------------------------------------
  // 详情
  function row(k, v) { return v ? '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>' : ''; }
  function confLevel(p) {
    var t = p.confidence || '';
    if (!t && p.kind === 'site') t = /实测/.test(p.located || '') ? '高（遗址实测）' : /范围示意/.test(p.located || '') ? '中：按文献所记范围示意' : '低：按文献方位示意';
    if (!t) return null;
    var m = /(?:^|[：:])\s*(高|中|低)/.exec(t);
    var w = m ? m[1] : /实测/.test(t) ? '高' : '低';
    return [{ '高': 'hi', '中': 'mid', '低': 'lo' }[w], t, w];
  }
  function certText(p) {
    if (p.start == null) return ['lo', '年代未详'];
    return { '确': ['hi', '史有明文'], '约': ['mid', '约数'], '推': ['mid', '据人物生卒推定'], '未详': ['lo', '年代未详'] }[p.date_cert] || ['mid', p.date_cert || ''];
  }
  function srcDates(src) {
    if (!src) return '';
    var out = [];
    SRC_DATE.forEach(function (s) { if (src.indexOf(s[0]) >= 0 && out.indexOf(s[1]) < 0) out.push(s[1]); });
    return out.join('；');
  }
  function status742(p) {
    var y = YEAR + ' 年（' + eraName(YEAR) + '）';
    if (p.kind === 'river-modern') return '这是今日河道，用来对照方位；唐代河道与之不同，本图未画。';
    if (p.kind === 'terrain-label' || p.kind === 'han-wall' || p.kind === 'context-label') return '';
    if (p.start == null) return '文献未记兴废年代。本图照常画出，但不能确定 ' + y + '时是否存在。';
    var span = p.start + '–' + p.end + ' 年';
    if (p.date_cert === '推') return '据人物生卒推定存在于 ' + span + '，包含 ' + y + '。';
    if (p.date_cert === '约') return '大约存在于 ' + span + '，包含 ' + y + '。';
    return '存在于 ' + span + '，' + y + '时在。';
  }
  function detailHTML(i) {
    var p = FEAT[i].p;
    var name = nameAt(p);
    var kind = kindLabel(p);
    var h = '<header class="d-head">';
    if (kind) h += '<div class="d-kicker">' + esc(kind) + (p.palace ? ' · ' + esc(p.palace) : p.ward ? ' · ' + esc(p.ward) : '') + '</div>';
    h += '<h2>' + esc(name) + '</h2>';
    if (p.name_trad && p.name_trad !== name && p.name_trad !== '—') h += '<div class="d-sub">' + esc(p.name_trad) + '</div>';
    h += '</header>';
    var cl = confLevel(p), ct = certText(p);
    h += '<div class="chips">';
    if (cl) h += '<span class="chip ' + cl[0] + '" title="位置与形状的可信度（详见下方）">可信度 · ' + cl[2] + '</span>';
    if (!/river-modern|terrain-label|han-wall|context-label/.test(p.kind)) h += '<span class="chip ' + ct[0] + '" title="年代依据">年代 · ' + esc(ct[1]) + '</span>';
    h += '</div>';

    h += '<dl>';
    if (p.kind === 'ward') {
      h += row('位置', p.position) + row('所属', p.county) + row('坊门', p.gates) + row('别名、沿革', p.alias) + row('尺寸', p.size_m);
    } else if (p.kind === 'site' || p.kind === 'site-area') {
      h += row('所在', p.ward) + row('古籍所记方位', p.phrase) + row('图上位置', p.located) + row('备注', p.note);
    } else if (p.kind === 'gate') {
      h += row('位置', p.side === '皇城' || p.side === '宫城' ? p.side + '门' : '外郭城' + p.side + '面') + row('说明', p.note);
    } else {
      h += row('文献所记', p.phrase) + row('说明', p.note) + row('尺寸', p.size_m);
    }
    h += '</dl>';

    if (p.kind === 'ward') {
      var list = (sitesByWard[p.name] || []).map(function (k) {
        var q = FEAT[k].p;
        return '<li><button type="button" class="linkish" data-i="' + k + '"><i class="dot" style="background:' + (CAT[q.type] || CAT['其他'])[0] + '"></i>' +
          esc(nameAt(q)) + '</button>' + (q.phrase && q.phrase.charAt(0) !== '（' ? '<small>' + esc(q.phrase) + '</small>' : '') + '</li>';
      });
      (p.others || []).forEach(function (o) { list.push('<li><span>' + esc(o) + '</span></li>'); });
      if (list.length) h += '<section class="d-sec"><h3>坊内所记</h3><ul class="inward">' + list.join('') + '</ul></section>';
    }

    var st = status742(p);
    var names = p.names && p.names.length > 1 ? p.names.map(function (n) { return n[0] + '–' + n[1] + ' ' + n[2]; }).join('；') : '';
    var sd = srcDates(p.src);
    h += '<section class="d-sec basis"><h3>' + (st ? YEAR + ' 年状况与依据' : '依据') + '</h3><dl>' +
      row(YEAR + ' 年', st) + row('年代依据', p.date_note) + row('名称沿革', names) +
      row('出处', p.src) + row('出处年代', sd) + row('可信度', cl ? cl[1] : '') + '</dl></section>';
    return h;
  }
  function aboutHTML() {
    return '<header class="d-head"><div class="d-kicker">关于这张图</div><h2>' + esc(cfg.title) + '</h2>' +
      '<div class="d-sub">' + esc(eraName(YEAR)) + '（' + YEAR + '）的长安</div></header>' +
      '<section class="d-sec"><p>本图固定画天宝元年（742）的长安城。坊名、宫殿、寺观宅第取当年存在者；文献没有记下 742 年当年情形的，用前后几十年间的记载，只要期间没有改变的证据。每个地物的年代依据、出处（含成书年代）与可信度都写在详情里，年代未详者以淡色显示。</p>' +
      '<p>坊名与位置据宋敏求《长安志》、徐松《唐两京城坊考》；城墙、宫城、皇城等尺寸据考古实测，并用小雁塔、大雁塔、含光门、丹凤门等现存遗址校准，误差一般在 50–100 米以内。寺观宅第按古籍所记“西南隅”“南门之东”等方位画在坊内十六区中相应一区，是示意。</p>' +
      '<p>城外的地形晕渲、河道都是<b>今日</b>的（DEM 与 OpenStreetMap），只用来对照方位：唐代渭河在今河道以南，浐、灞、潏诸水也多有变迁，本图没有画唐代河道。禁苑只有文献四至，范围是示意。</p>' +
      '<p><a href="' + esc(cfg.sources) + '" target="_blank" rel="noopener">数据来源与可信度说明</a> · <a href="' + esc(cfg.calibration) + '" target="_blank" rel="noopener">校准检验表</a></p></section>';
  }

  var drawer, drawerBody;
  function openDrawer(html) {
    drawerBody.innerHTML = html;
    drawer.hidden = false;
    drawer.scrollTop = 0;
    document.body.classList.add('has-detail');
    drawer.classList.remove('full');
  }
  function closeDrawer() {
    drawer.hidden = true;
    document.body.classList.remove('has-detail');
    select(null);
  }
  function padding() {
    if (isMobile()) return { top: 90, left: 30, right: 30, bottom: Math.round(window.innerHeight * 0.45) + 20 };
    return { top: 80, left: drawer.hidden ? 60 : 420, right: 70, bottom: 50 };
  }
  function bboxOf(g) {
    var b = [180, 90, -180, -90];
    (function walk(c) {
      if (typeof c[0] === 'number') { b[0] = Math.min(b[0], c[0]); b[1] = Math.min(b[1], c[1]); b[2] = Math.max(b[2], c[0]); b[3] = Math.max(b[3], c[1]); }
      else c.forEach(walk);
    })(g.coordinates);
    return b;
  }
  function select(i, opts) {
    opts = opts || {};
    selI = i;
    map.getSource('sel').setData(fc(i == null ? [] : [geomFor(i)]));
    if (i == null) { writeHash(); return; }
    setHover(null);
    openDrawer(detailHTML(i));
    if (opts.fly) {
      var g = FEAT[i].g, b = bboxOf(g);
      if (g.type === 'Point') {
        map.easeTo({ center: g.coordinates, zoom: Math.max(map.getZoom(), opts.zoom || 16.2), padding: padding(), duration: 900 });
      } else {
        map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: padding(), maxZoom: 16.5, duration: 900 });
      }
    }
    writeHash();
  }

  // ---------------------------------------------------------------------------
  // 搜索
  var INDEX = [];
  var RECENT_KEY = 'tang-map-recent';
  var CAT_ORDER = { palace: 0, imperial: 0, market: 0, park: 1, ward: 1, gate: 2, hall: 3, office: 3, pgate: 4, water: 4, canal: 4, 'main-street': 4, site: 5 };
  function buildIndex() {
    var seen = {};
    FEAT.forEach(function (F, i) {
      var p = F.p;
      if (!p.name || F.link != null || p.kind === 'building-label' || p.kind === 'street-area' || p.kind === 'city' || /wall|jiacheng/.test(p.kind || '')) return;
      var n = nameAt(p);
      var key = n + '|' + (p.ward || p.palace || '');
      if (seen[key]) return;
      seen[key] = 1;
      var alt = [];
      if (p.names) p.names.forEach(function (x) { if (x[2] !== n) alt.push(x[2]); });
      if (p.name !== n) alt.push(p.name);
      if (p.name_trad && p.name_trad !== '—') alt.push(p.name_trad);
      INDEX.push({ i: i, n: n, alt: alt, k: kindLabel(p) || '', w: p.ward || p.palace || '', o: CAT_ORDER[p.kind] != null ? CAT_ORDER[p.kind] : 6,
        t: p.kind === 'site' ? p.type : p.kind });
    });
  }
  var QUICK = [['坊', function (e) { return e.t === 'ward'; }], ['佛寺', function (e) { return e.t === '寺' || e.t === '塔'; }],
    ['道观', function (e) { return e.t === '观'; }], ['宫殿', function (e) { return e.t === 'hall' || e.t === 'palace'; }],
    ['衙署', function (e) { return e.t === 'office' || e.t === '署'; }], ['城门', function (e) { return e.t === 'gate'; }],
    ['宅第', function (e) { return e.t === '宅'; }]];
  function search(q) {
    q = q.trim();
    if (!q) return [];
    var res = [];
    INDEX.forEach(function (e) {
      var s = -1;
      if (e.n === q) s = 0;
      else if (e.n.indexOf(q) === 0) s = 1;
      else if (e.n.indexOf(q) > 0) s = 2;
      else if (e.alt.some(function (a) { return a.indexOf(q) >= 0; })) s = 3;
      else if (e.w && e.w.indexOf(q) === 0) s = 4;
      if (s >= 0) res.push([s, e]);
    });
    res.sort(function (a, b) { return a[0] - b[0] || a[1].o - b[1].o || a[1].n.length - b[1].n.length; });
    return res.slice(0, 50).map(function (r) { return r[1]; });
  }
  function recent() {
    try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); } catch (e) { return []; }
  }
  function pushRecent(n) {
    try {
      var r = recent().filter(function (x) { return x !== n; });
      r.unshift(n);
      localStorage.setItem(RECENT_KEY, JSON.stringify(r.slice(0, 6)));
    } catch (e) { /* 隐私模式等情况下忽略 */ }
  }
  function setupSearch() {
    var input = document.getElementById('q'), box = document.getElementById('results'), clr = document.getElementById('q-clear');
    var items = [], active = -1;
    function itemHTML(e, k) {
      var F = FEAT[e.i].p, t = F.kind === 'site' ? F.type : null;
      var ic = t ? '<i class="r-ic" style="background:' + (CAT[t] || CAT['其他'])[0] + '">' + svg(t in ICON ? t : '其他') + '</i>'
        : '<i class="r-ic plain">' + svg(F.kind === 'gate' || F.kind === 'pgate' ? '门' : F.kind === 'office' ? '署' : /hall|palace/.test(F.kind) ? '宫' : F.kind === 'ward' ? '其他' : /water|canal/.test(F.kind) ? '其他' : '其他') + '</i>';
      var alt = e.alt.length ? '<small class="r-alt">又名 ' + esc(e.alt.slice(0, 2).join('、')) + '</small>' : '';
      return '<div class="r" role="option" id="r-' + k + '" data-k="' + k + '"' + (FEAT[e.i].p.start == null ? ' data-u="1"' : '') + '>' + ic +
        '<div class="r-t"><b>' + esc(e.n) + '</b>' + alt + '<small>' + esc([e.k, e.w].filter(Boolean).join(' · ')) + '</small></div></div>';
    }
    function render(list, head) {
      items = list;
      active = list.length ? 0 : -1;
      var h = head || '';
      h += list.map(itemHTML).join('');
      if (!list.length && !head) h = '<div class="r-empty">没有找到。可以试试坊名（如“平康坊”）、寺名或城门名。</div>';
      box.innerHTML = h;
      box.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      mark();
    }
    function mark() {
      Array.prototype.forEach.call(box.querySelectorAll('.r'), function (el) {
        var on = +el.dataset.k === active;
        el.classList.toggle('on', on);
        el.setAttribute('aria-selected', on ? 'true' : 'false');
        if (on) { el.scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', el.id); }
      });
    }
    function home() {
      var r = recent().map(function (n) { return INDEX.filter(function (e) { return e.n === n; })[0]; }).filter(Boolean);
      var chips = '<div class="quick">' + QUICK.map(function (q, k) { return '<button type="button" data-q="' + k + '">' + q[0] + '</button>'; }).join('') + '</div>';
      render(r, chips + (r.length ? '<div class="r-head">最近搜索</div>' : ''));
    }
    function close() { box.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }
    function choose(e) {
      if (!e) return;
      input.value = e.n;
      clr.hidden = false;
      pushRecent(e.n);
      close();
      input.blur();
      select(e.i, { fly: true });
    }
    input.addEventListener('input', function () {
      clr.hidden = !input.value;
      if (!input.value.trim()) home(); else render(search(input.value));
    });
    input.addEventListener('focus', function () { if (!input.value.trim()) home(); else render(search(input.value)); });
    input.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowDown') { ev.preventDefault(); if (items.length) { active = (active + 1) % items.length; mark(); } }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); if (items.length) { active = (active - 1 + items.length) % items.length; mark(); } }
      else if (ev.key === 'Enter') { ev.preventDefault(); choose(items[active] || items[0]); }
      else if (ev.key === 'Escape') { if (!box.hidden) close(); else { input.value = ''; clr.hidden = true; } }
    });
    box.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
    box.addEventListener('click', function (ev) {
      var q = ev.target.closest('[data-q]');
      if (q) {
        var f = QUICK[+q.dataset.q];
        render(INDEX.filter(f[1]).sort(function (a, b) { return a.n.localeCompare(b.n, 'zh'); }), '<div class="r-head">' + f[0] + '（' + INDEX.filter(f[1]).length + '）</div>');
        return;
      }
      var r = ev.target.closest('.r');
      if (r) choose(items[+r.dataset.k]);
    });
    box.addEventListener('mousemove', function (ev) {
      var r = ev.target.closest('.r');
      if (r && +r.dataset.k !== active) { active = +r.dataset.k; mark(); }
    });
    input.addEventListener('blur', function () { setTimeout(close, 120); });
    clr.addEventListener('click', function () { input.value = ''; clr.hidden = true; input.focus(); });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === '/' && document.activeElement !== input && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { ev.preventDefault(); input.focus(); }
    });
  }

  // ---------------------------------------------------------------------------
  // 图层面板
  var baseNow = 'none', tangOpacity = 0.7;
  function applyOpacity() {
    var f = baseNow === 'none' ? 1 : tangOpacity;
    OPAC.forEach(function (o) {
      if (!map.getLayer(o[0])) return;
      var v = f === 1 ? o[2] : typeof o[2] === 'number' ? o[2] * f : scaleExpr(o[2], f);
      map.setPaintProperty(o[0], o[1], v);
    });
  }
  function scaleExpr(e, f) {
    // interpolate 表达式：把各级输出乘以 f
    if (Array.isArray(e) && e[0] === 'interpolate') {
      var out = e.slice(0, 3);
      for (var k = 3; k < e.length; k += 2) out.push(e[k], typeof e[k + 1] === 'number' ? e[k + 1] * f : e[k + 1]);
      return out;
    }
    return e;
  }
  function setupLayers() {
    var bl = document.getElementById('base-list');
    BASES.forEach(function (b) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'base' + (b[0] === 'none' ? ' on' : '');
      btn.innerHTML = '<i style="background:' + b[2] + '"></i><span>' + esc(b[1]) + '</span>';
      btn.setAttribute('aria-pressed', b[0] === 'none' ? 'true' : 'false');
      btn.addEventListener('click', function () {
        baseNow = b[0];
        ['osm', 'carto', 'esri'].forEach(function (k) { map.setLayoutProperty('base-' + k, 'visibility', k === baseNow ? 'visible' : 'none'); });
        map.setLayoutProperty('bg', 'visibility', 'visible');
        Array.prototype.forEach.call(bl.children, function (c) { c.classList.toggle('on', c === btn); c.setAttribute('aria-pressed', c === btn ? 'true' : 'false'); });
        document.getElementById('opacity-row').hidden = baseNow === 'none';
        applyOpacity();
      });
      bl.appendChild(btn);
    });
    document.getElementById('opacity').addEventListener('input', function (e) { tangOpacity = +e.target.value / 100; applyOpacity(); });
    var ol = document.getElementById('overlay-list');
    GROUPS.forEach(function (g) {
      var lab = document.createElement('label');
      lab.innerHTML = '<input type="checkbox"' + (g[2] ? ' checked' : '') + '> <span>' + esc(g[0]) + '</span>';
      lab.querySelector('input').addEventListener('change', function (e) {
        g[1].forEach(function (id) { if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', e.target.checked ? 'visible' : 'none'); });
      });
      ol.appendChild(lab);
    });
    var lg = document.getElementById('legend');
    function sw(fill, line, extra) { return '<i class="sw" style="background:' + fill + ';border-color:' + line + (extra || '') + '"></i>'; }
    lg.innerHTML = [
      '<li>' + sw(C.ward, C.wardLine) + '坊 ' + sw(C.mainStreet, C.mainStreetLine) + '通城门的大街</li>',
      '<li>' + sw(C.palace, C.palaceLine) + '宫城 ' + sw(C.hall, C.hallLine) + '殿阁 ' + sw(C.imperial, C.imperialLine) + '皇城 ' + sw(C.office, C.officeLine) + '衙署</li>',
      '<li>' + sw(C.market, C.marketLine) + '东市、西市 ' + sw(C.park, C.parkLine) + '苑囿 ' + sw(C.water, C.waterLine) + '池、渠</li>',
      '<li class="icons">' + ['寺', '观', '祠', '宅', '署', '庙', '园', '宫', '阁'].map(function (k) {
        return '<span><i class="poi" style="background:' + CAT[k][0] + '">' + svg(k) + '</i>' + esc(TYPE_NAME[k]) + '</span>';
      }).join('') + '<span><i class="poi gate">' + svg('门') + '</i>门</span></li>',
      '<li><i class="poi ring" style="background:' + CAT['寺'][0] + '">' + svg('寺') + '</i>红圈：现存或已发掘遗址（实测位置）</li>',
      '<li><i class="poi" style="background:' + CAT['宅'][0] + ';opacity:.6">' + svg('宅') + '</i><span>淡色：年代未详，未必在 742 年存在</span></li>',
      '<li><i class="ln" style="border-color:' + C.river + '"></i>今日河道（唐代河道与之不同）</li>',
      '<li><i class="ln dash" style="border-color:#97a07a"></i>禁苑范围示意（只有文献四至）</li>'
    ].join('');
    var btn = document.getElementById('layers-btn'), panel = document.getElementById('layers');
    btn.addEventListener('click', function () {
      panel.hidden = !panel.hidden;
      btn.setAttribute('aria-expanded', String(!panel.hidden));
    });
  }

  // ---------------------------------------------------------------------------
  function readHash() {
    var h = {};
    location.hash.replace(/^#/, '').split('&').forEach(function (kv) {
      var p = kv.split('=');
      if (p[0]) h[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || '');
    });
    return h;
  }
  var hashTimer = null;
  function writeHash() {
    clearTimeout(hashTimer);
    hashTimer = setTimeout(function () {
      if (!map) return;
      var c = map.getCenter();
      var h = 'city=' + cfg.id + '&z=' + map.getZoom().toFixed(2) + '&lat=' + c.lat.toFixed(5) + '&lng=' + c.lng.toFixed(5);
      if (selI != null) h += '&sel=' + encodeURIComponent(nameAt(FEAT[selI].p));
      history.replaceState(null, '', '#' + h);
    }, 250);
  }

  function fetchJSON(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error(url + ' ' + r.status);
      return r.json();
    });
  }
  var FILES = ['city', 'wards', 'ward-streets', 'ward-gates', 'street-areas', 'palaces', 'buildings', 'building-labels', 'palace-gates',
    'water', 'walls', 'gates', 'streets', 'sites', 'site-areas', 'labels', 'context'];

  function fail(msg) {
    var el = document.getElementById('loading');
    el.hidden = false;
    el.querySelector('p').textContent = '地图载入失败：' + msg;
    el.classList.add('error');
  }

  function cityBounds() {
    var b = bboxOf(FEAT[SRC.city.features[0]._i].g);
    // 把大明宫（在外郭城北墙以外）也包进初始视野
    SRC.palaces.features.forEach(function (f) { var q = bboxOf(FEAT[f._i].g); b[3] = Math.max(b[3], q[3]); });
    return [[b[0], b[1]], [b[2], b[3]]];
  }

  function init() {
    if (!window.maplibregl) { fail('地图引擎未能载入'); return; }
    drawer = document.getElementById('detail');
    drawerBody = document.getElementById('detail-body');
    fetchJSON('data/cities.json').then(function (reg0) {
      var h = readHash();
      cfg = reg0.cities.filter(function (c) { return c.id === h.city; })[0] || reg0.cities[0];
      YEAR = cfg.year || 742;
      document.getElementById('city-title').textContent = cfg.title;
      document.getElementById('era-label').textContent = eraName(YEAR) + ' · ' + YEAR;
      document.title = '历代都城地图 · ' + cfg.title + '（' + eraName(YEAR) + '）';
      return Promise.all(FILES.map(function (n) { return fetchJSON(cfg.data + n + '.geojson'); })).then(function (arr) {
        var D = {};
        FILES.forEach(function (n, i) { D[n] = arr[i]; });
        prepare(D);
        buildIndex();
        start(h);
      });
    }).catch(function (e) { fail(e.message); });
  }

  function start(h) {
    var bounds = cityBounds();
    var opts = {
      container: 'map', style: buildStyle(cfg),
      localIdeographFontFamily: FONT,
      minZoom: cfg.minZoom, maxZoom: cfg.maxZoom,
      maxBounds: cfg.maxBounds,
      attributionControl: false, dragRotate: true, pitchWithRotate: false, touchPitch: false,
      fadeDuration: 220, hash: false
    };
    if (h.lat && h.lng && h.z) { opts.center = [+h.lng, +h.lat]; opts.zoom = +h.z; }
    else { opts.bounds = bounds; opts.fitBoundsOptions = { padding: initPad() }; }
    map = new maplibregl.Map(opts);
    window.tangMap = map; // 便于在控制台调试
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 110, unit: 'metric' }), 'bottom-left');
    map.on('styleimagemissing', function () { /* 图标都在 load 前加好 */ });
    addIcons(map);

    map.on('load', function () {
      setupLayers();
      setupSearch();
      setupNav(bounds);
      setupPointer();
      if (h.sel && byName[h.sel] != null) select(byName[h.sel]);
      var at = document.querySelector('.maplibregl-ctrl-attrib');
      if (at) at.classList.remove('maplibregl-compact-show');
      // 首次画完（idle）即撤下载入提示；地形等外部瓦片慢时最多等 6 秒
      var shown = false;
      function reveal() {
        if (shown) return;
        shown = true;
        var el = document.getElementById('loading');
        el.classList.add('done');
        setTimeout(function () { el.hidden = true; }, 400);
      }
      map.once('idle', reveal);
      setTimeout(reveal, 6000);
    });
    map.on('moveend', writeHash);
    map.on('error', function (e) {
      // 地形瓦片取不到时不影响主图
      if (e && e.sourceId === 'dem') return;
      if (window.console) console.warn(e && e.error ? e.error.message : e);
    });
  }
  function initPad() {
    var w = window.innerWidth, hh = window.innerHeight;
    if (w <= 640) return { top: 120, bottom: 40, left: 16, right: 16 };
    return { top: 84, bottom: 56, left: Math.min(80, w * 0.05), right: Math.min(90, w * 0.06) };
  }
  function setupNav(bounds) {
    document.getElementById('zoom-in').addEventListener('click', function () { map.zoomIn(); });
    document.getElementById('zoom-out').addEventListener('click', function () { map.zoomOut(); });
    var cmp = document.getElementById('compass');
    cmp.addEventListener('click', function () { map.easeTo({ bearing: 0, pitch: 0 }); });
    map.on('rotate', function () { cmp.querySelector('svg').style.transform = 'rotate(' + (-map.getBearing()) + 'deg)'; });
    document.getElementById('home').addEventListener('click', function () { map.fitBounds(bounds, { padding: initPad(), bearing: 0 }); });
    document.getElementById('brand').addEventListener('click', function () { select(null); openDrawer(aboutHTML()); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-close]'), function (b) {
      b.addEventListener('click', function () {
        var t = b.getAttribute('data-close');
        if (t === 'detail') closeDrawer();
        else { document.getElementById(t).hidden = true; document.getElementById('layers-btn').setAttribute('aria-expanded', 'false'); }
      });
    });
    drawerBody.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-i]');
      if (b) select(+b.dataset.i, { fly: true, zoom: 16.5 });
    });
    // 手机：点把手展开 / 收起
    drawer.querySelector('.grab').addEventListener('click', function () { drawer.classList.toggle('full'); });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !drawer.hidden && document.activeElement.id !== 'q') closeDrawer();
    });
  }
  function setupPointer() {
    var tip = document.getElementById('tip'), raf = null, last = null;
    var canHover = window.matchMedia('(hover: hover)').matches;
    map.on('mousemove', function (e) {
      last = e;
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = null;
        var i = hitAt(last.point);
        setHover(i);
        if (i == null || !canHover) { tip.hidden = true; return; }
        var p = FEAT[i].p, k = kindLabel(p);
        tip.innerHTML = '<b>' + esc(nameAt(p)) + '</b>' + (k ? '<span>' + esc(k) + '</span>' : '');
        tip.hidden = false;
        var x = last.point.x + 14, y = last.point.y + 16;
        var r = map.getContainer().getBoundingClientRect();
        if (x + tip.offsetWidth > r.width - 8) x = last.point.x - tip.offsetWidth - 10;
        if (y + tip.offsetHeight > r.height - 8) y = last.point.y - tip.offsetHeight - 10;
        tip.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      });
    });
    map.getCanvas().addEventListener('mouseleave', function () { setHover(null); tip.hidden = true; });
    map.on('movestart', function () { tip.hidden = true; });
    map.on('click', function (e) {
      var i = hitAt(e.point);
      if (i == null) { if (!drawer.hidden) closeDrawer(); return; }
      select(i);
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
