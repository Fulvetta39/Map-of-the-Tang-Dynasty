/* 历代都城地图 —— 通用查看器
 * 每座城市在 data/cities.json 登记，数据为若干 GeoJSON 文件（见 data/<city>/）。
 * 以后加入其他朝代、城市，只需新增数据目录并在 cities.json 登记。
 */
(function () {
  'use strict';

  // ---------- 样式（仿 Google 地图的分级配色） ----------
  var STYLE = {
    city: { color: '#ffffff', weight: 0, fillColor: '#ffffff', fillOpacity: 1 },
    ward: { color: '#d6cfbf', weight: 0.8, fillColor: '#f2eee5', fillOpacity: 1 },
    palace: { color: '#a0604f', weight: 2, fillColor: '#f6e8e1', fillOpacity: 1 },
    imperial: { color: '#b9a48c', weight: 1, fillColor: '#eeeae2', fillOpacity: 1 },
    market: { color: '#ddb56f', weight: 1, fillColor: '#f8e3bd', fillOpacity: 1 },
    park: { color: '#a9cc92', weight: 1, fillColor: '#cfe5bf', fillOpacity: 1 },
    water: { color: '#84bfe8', weight: 1, fillColor: '#aadaff', fillOpacity: 1 },
    canal: { color: '#6fb0e3', weight: 2.5, opacity: 1, lineCap: 'round', lineJoin: 'round' },
    'street-area': { color: '#ffffff', weight: 0, fillColor: '#ffffff', fillOpacity: 1 },
    'main-street-area': { color: '#eccb63', weight: 0.6, fillColor: '#fde9a6', fillOpacity: 1 },
    'ward-street': { color: '#ffffff', weight: 0, fillColor: '#ffffff', fillOpacity: 1 },
    'ward-lane': { color: '#fbfaf6', weight: 0, fillColor: '#fbfaf6', fillOpacity: 1 },
    hall: { color: '#b07d68', weight: 1, fillColor: '#e8d3c6', fillOpacity: 1 },
    office: { color: '#94a8c4', weight: 1, fillColor: '#dfe6f0', fillOpacity: 1 },
    'outer-wall': { color: '#8d6e5a', weight: 3.5, opacity: 1 },
    'outer-wall-uncertain': { color: '#8d6e5a', weight: 3, opacity: 0.8, dashArray: '8 8' },
    'inner-wall': { color: '#a0604f', weight: 2.2, opacity: 1 },
    jiacheng: { color: '#a0604f', weight: 1.5, opacity: 0.8, dashArray: '2 4' }
  };
  var SITE_AREA = {
    '寺': ['#f3ddd5', '#d39b88'], '塔': ['#f3ddd5', '#d39b88'], '观': ['#d6ecdf', '#86bd9d'], '祠': ['#ebe0f3', '#b598cf'],
    '宅': ['#e9e7e3', '#b9b4ab'], '署': ['#e0e8f2', '#9fb3cf'], '庙': ['#f1e6d3', '#cfaa71'], '园': ['#d6ebc8', '#9fcb88'], '其他': ['#eee', '#bbb']
  };

  // ---------- 图标（白色线条图形，放在彩色圆标里） ----------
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
  var TYPE_NAME = { '寺': '佛寺', '塔': '塔', '观': '道观', '祠': '祆祠、波斯胡寺', '宅': '宅第', '署': '官署', '庙': '庙', '园': '园池', '宫': '殿', '阁': '阁楼亭' };

  // 年号表（起始年、名称），用于年份显示；改元多在年中，显示取当年最后启用的年号
  var ERAS = [[581,'开皇'],[601,'仁寿'],[605,'大业'],[617,'义宁'],[618,'武德'],[627,'贞观'],[650,'永徽'],[656,'显庆'],[661,'龙朔'],[664,'麟德'],[666,'乾封'],[668,'总章'],[670,'咸亨'],[674,'上元'],[676,'仪凤'],[679,'调露'],[680,'永隆'],[681,'开耀'],[682,'永淳'],[683,'弘道'],[684,'光宅'],[685,'垂拱'],[689,'载初'],[690,'天授'],[692,'长寿'],[694,'延载'],[695,'天册万岁'],[696,'万岁通天'],[697,'神功'],[698,'圣历'],[700,'久视'],[701,'长安'],[705,'神龙'],[707,'景龙'],[710,'景云'],[712,'先天'],[713,'开元'],[742,'天宝'],[756,'至德'],[758,'乾元'],[760,'上元'],[762,'宝应'],[763,'广德'],[765,'永泰'],[766,'大历'],[780,'建中'],[784,'兴元'],[785,'贞元'],[805,'永贞'],[806,'元和'],[821,'长庆'],[825,'宝历'],[827,'大和'],[836,'开成'],[841,'会昌'],[847,'大中'],[860,'咸通'],[874,'乾符'],[880,'广明'],[881,'中和'],[885,'光启'],[888,'文德'],[889,'龙纪'],[890,'大顺'],[892,'景福'],[894,'乾宁'],[898,'光化'],[901,'天复'],[904,'天祐']];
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
    return (y < 618 ? '隋' : '唐') + e[1] + cnNum(n) + unit;
  }
  var PRESETS = [[582, '隋建大兴城'], [663, '高宗移居大明宫'], [742, '天宝元年'], [845, '会昌毁佛'], [904, '朱温毁城']];
  var RETAINED_845 = ['大慈恩寺', '大雁塔', '大荐福寺', '荐福寺浮图院（小雁塔）', '西明寺', '大庄严寺'];
  var YEAR = 742;
  var DATA = null;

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
  function destroyed845(p) {
    return YEAR === 845 && (p.type === '寺' || p.type === '塔') && RETAINED_845.indexOf(p.name) < 0;
  }
  function dateLine(p) {
    if (p.start == null && p.date_cert === '未详') return '年代未详';
    if (p.start == null) return '';
    var cert = { '确': '史有明文', '约': '约数', '推': '据人物生卒推定' }[p.date_cert] || p.date_cert || '';
    return p.start + '–' + p.end + ' 年' + (cert ? '（' + cert + '）' : '');
  }
  function namesLine(p) {
    if (!p.names || p.names.length < 2) return '';
    return p.names.map(function (n) { return n[0] + '–' + n[1] + ' ' + n[2]; }).join('；');
  }

  var map, cfg, registry;
  var groups = {};
  var searchIndex = [];
  var PANES = ['tang-base', 'tang-areas', 'tang-streets', 'tang-water', 'tang-buildings', 'tang-lines', 'tang-points', 'tang-labels'];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function row(k, v) { return v ? '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>' : ''; }

  function popupFor(p) {
    var h = '<div class="pop">';
    if (p.kind === 'ward') {
      h += '<h3>' + esc(nameAt(p)) + (p.name_trad && p.name_trad !== p.name && p.name_trad !== '—' ? '<small>' + esc(p.name_trad) + '</small>' : '') + '</h3><dl>' +
        row('位置', p.position) + row('所属', p.county) + row('坊门', p.gates) + row('别名/沿革', p.alias) + row('尺寸', p.size_m) + '</dl>';
      var inWard = (sitesByWard[p.name] || []).filter(alive).map(function (s) { return s.name + (s.phrase && s.phrase.charAt(0) !== '（' ? '（' + s.phrase + '）' : ''); });
      var all = inWard.concat(p.others || []);
      if (all.length) h += '<div><b>坊内所记：</b><ul>' + all.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
    } else if (p.kind === 'site' || p.kind === 'site-area') {
      h += '<h3>' + esc(nameAt(p)) + '<small>' + esc(TYPE_NAME[p.type] || p.type) + '</small></h3><dl>' + row('所在', p.ward) + row('古籍所记方位', p.phrase) + row('图上位置', p.located) + row('备注', p.note) + '</dl>';
    } else if (p.kind === 'gate') {
      h += '<h3>' + esc(nameAt(p)) + '<small>' + esc(p.side === '皇城' || p.side === '宫城' ? p.side + '门' : '外郭城' + p.side + '面') + '</small></h3><dl>' + row('说明', p.note) + '</dl>';
    } else if (p.kind === 'hall' || p.kind === 'office' || p.kind === 'pgate' || (p.kind === 'park' && p.palace)) {
      h += '<h3>' + esc(nameAt(p)) + '<small>' + esc(p.palace || '') + '</small></h3><dl>' + row('文献所记', p.phrase) + row('说明', p.note) + '</dl>';
    } else {
      h += '<h3>' + esc(nameAt(p)) + '</h3><dl>' + row('说明', p.note) + row('尺寸', p.size_m) + '</dl>';
    }
    h += '<dl>' + row('存在年代', dateLine(p)) + row('名称沿革', namesLine(p)) + row('年代依据', p.date_note) + '</dl>';
    if (destroyed845(p)) h += '<div class="conf">会昌五年（845）敕毁天下佛寺，长安只留慈恩、荐福、西明、庄严四寺；次年宣宗即位后部分恢复。</div>';
    if (p.src) h += '<div class="src">出处：' + esc(p.src) + '</div>';
    if (p.confidence) h += '<div class="conf">可信度：' + esc(p.confidence) + '</div>';
    return h + '</div>';
  }

  var sitesByWard = {};

  function fetchJSON(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error(url + ' ' + r.status);
      return r.json();
    });
  }

  function zc(min, max) { return (min ? ' zmin-' + min : '') + (max ? ' zmax-' + max : ''); }

  function labelIcon(cls, text) {
    return L.divIcon({ className: 'lbl ' + cls, html: '<span>' + esc(text) + '</span>', iconSize: null });
  }
  function addLabel(key, ll, cls, text) {
    group(key).addLayer(L.marker(ll, { pane: 'tang-labels', interactive: false, keyboard: false, icon: labelIcon(cls, text) }));
  }

  function group(key) {
    if (!groups[key]) groups[key] = L.layerGroup();
    return groups[key];
  }

  function indexFeature(name, layer, kind) {
    if (!name) return;
    searchIndex.push({ name: name, layer: layer, kind: kind });
  }

  function addGeo(gj, pane, groupKey, opts) {
    opts = opts || {};
    var layer = L.geoJSON(gj, {
      pane: pane,
      filter: function (f) { return alive(f.properties) && (!opts.filter || opts.filter(f.properties)); },
      interactive: opts.interactive !== false,
      style: function (f) {
        var p = f.properties;
        var st = opts.style ? opts.style(p) : (STYLE[p.kind] || STYLE.ward);
        if (destroyed845(p)) st = L.extend({}, st, { fillOpacity: 0.25, opacity: 0.4 });
        if (p.kind === 'canal') st = L.extend({}, st, { dashArray: p.date_cert === '未详' ? '6 5' : null });
        return st;
      },
      onEachFeature: function (f, l) {
        if (opts.interactive === false) return;
        l.bindPopup(popupFor(f.properties), { maxWidth: 340 });
        if (opts.index !== false && f.properties.kind !== 'street-area') indexFeature(nameAt(f.properties), l, f.properties.kind);
      }
    });
    group(groupKey).addLayer(layer);
    return layer;
  }

  function poiMarker(ll, iconKey, text, nameCls, extraCls, rankMin, labelMin, popup) {
    var html = '<i class="poi c-' + esc(iconKey) + ' ' + extraCls + zc(rankMin) + '">' + svg(iconKey) + '</i>' +
      '<span class="poi-name tc-' + esc(iconKey) + ' ' + nameCls + zc(labelMin) + '">' + esc(text) + '</span>';
    var m = L.marker(ll, { pane: 'tang-points', keyboard: false, title: text,
      icon: L.divIcon({ className: 'poi-wrap', html: html, iconSize: [0, 0] }) });
    if (popup) m.bindPopup(popup, { maxWidth: 340, offset: [0, -6] });
    return m;
  }

  function siteRank(p) {
    if (/实测/.test(p.located || '') || /范围示意/.test(p.located || '')) return 1;
    if (p.type === '宅' || p.type === '园' || p.type === '其他') return 3;
    return 2;
  }

  function build(data) {
    addGeo(data.city, 'tang-base', 'base', { interactive: false });
    addGeo(data.wards, 'tang-areas', 'wards');
    addGeo(data.palaces, 'tang-areas', 'palaces');
    addGeo(data['street-areas'], 'tang-streets', 'streetAreas', { index: false });
    addGeo(data['ward-streets'], 'tang-streets', 'wardStreets', { interactive: false, filter: function (p) { return p.kind === 'ward-street'; } });
    addGeo(data['ward-streets'], 'tang-streets', 'wardLanes', { interactive: false, filter: function (p) { return p.kind === 'ward-lane'; } });
    addGeo(data.water, 'tang-water', 'water');
    addGeo(data['site-areas'], 'tang-buildings', 'siteAreas', {
      index: false,
      style: function (p) { var c = SITE_AREA[p.type] || SITE_AREA['其他']; return { color: c[1], weight: 1, dashArray: '3 3', fillColor: c[0], fillOpacity: 1 }; }
    });
    addGeo(data.buildings, 'tang-buildings', 'buildings');

    // 城墙
    addGeo(data.walls, 'tang-lines', 'walls', { index: false, filter: function (p) { return true; } });
    // 主干道（透明线，供点击、搜索）
    L.geoJSON(data.streets, {
      pane: 'tang-lines',
      filter: function (f) { return alive(f.properties); },
      style: function () { return { color: '#000', opacity: 0, weight: 14 }; },
      onEachFeature: function (f, l) { l.bindPopup(popupFor(f.properties)); indexFeature(f.properties.name, l, 'street'); }
    }).addTo(group('streets'));

    // 外郭城门、皇城宫城门
    data.gates.features.forEach(function (f) {
      var c = f.geometry.coordinates, p = f.properties;
      if (!alive(p)) return;
      var ll = [c[1], c[0]];
      var major = p.side !== '皇城' && p.side !== '宫城' && ['兴安门', '建福门', '望仙门', '延政门'].indexOf(p.name) < 0;
      var m = L.marker(ll, { pane: 'tang-points', title: nameAt(p), keyboard: false,
        icon: L.divIcon({ className: 'gate-mark' + (major ? '' : ' minor'), html: svg('门'), iconSize: null }) }).bindPopup(popupFor(p));
      group('gates').addLayer(m);
      addLabel('gates', ll, 'lbl-gate' + zc(major ? 12 : 15), nameAt(p));
      indexFeature(nameAt(p), m, 'gate');
    });
    // 宫内门
    data['palace-gates'].features.forEach(function (f) {
      var c = f.geometry.coordinates, p = f.properties;
      if (!alive(p)) return;
      var ll = [c[1], c[0]];
      var m = L.marker(ll, { pane: 'tang-points', title: nameAt(p), keyboard: false,
        icon: L.divIcon({ className: 'gate-mark minor', html: svg('门'), iconSize: null }) }).bindPopup(popupFor(p));
      group('palaceGates').addLayer(m);
      addLabel('palaceGates', ll, 'lbl-gate' + zc(p.rank === 1 ? 16 : 17), nameAt(p));
      indexFeature(nameAt(p), m, 'gate');
    });
    // 坊门
    data['ward-gates'].features.forEach(function (f) {
      var c = f.geometry.coordinates, p = f.properties;
      if (!alive(p)) return;
      group('wardGates').addLayer(L.marker([c[1], c[0]], { pane: 'tang-points', interactive: false, keyboard: false,
        icon: L.divIcon({ className: 'gate-mark ward', html: svg('门'), iconSize: null }) }));
    });

    // 殿阁、衙署标注（带图标）
    data['building-labels'].features.forEach(function (f) {
      var c = f.geometry.coordinates, p = f.properties;
      if (!alive(p)) return;
      var r = p.rank || 3;
      var min = r === 1 ? 15 : r === 2 ? 16 : 17;
      group('buildingLabels').addLayer(poiMarker([c[1], c[0]], p.icon || '宫', nameAt(p), '', '', min, min, null));
    });

    // 寺观宅第（图标 + 名称）
    data.sites.features.forEach(function (f) {
      var c = f.geometry.coordinates, p = f.properties;
      (sitesByWard[p.ward] = sitesByWard[p.ward] || []).push(p);
      if (!alive(p)) return;
      var real = /实测/.test(p.located || '');
      var undated = p.start == null;
      var gone = destroyed845(p);
      var r = siteRank(p);
      var iconMin = r === 1 ? 15 : r === 2 ? 15 : 16;
      var nameMin = r === 3 ? 17 : 15;
      var cls = (real ? ' real' : '') + (undated ? ' undated' : '') + (gone ? ' gone' : '');
      var m = poiMarker([c[1], c[0]], p.type in ICON ? p.type : '其他', nameAt(p) + (gone ? '（毁）' : ''), cls, cls, iconMin, nameMin, popupFor(p));
      group('sites').addLayer(m);
      indexFeature(nameAt(p), m, 'site');
    });

    // 文字标注
    data.labels.features.forEach(function (f) {
      var c = f.geometry.coordinates, p = f.properties;
      if (!alive(p)) return;
      var ll = [c[1], c[0]];
      if (p.kind === 'ward-label') addLabel('wards', ll, 'lbl-ward' + zc(13), nameAt(p));
      else if (p.kind === 'area-label') addLabel('palaces', ll, 'lbl-area' + (p.size === 'm' ? ' m' : '') + zc(13, 16), nameAt(p));
      else addLabel('streets', ll, 'lbl-street' + (p.vertical ? ' v' : '') + zc(14, 17), nameAt(p));
    });
  }

  function rebuild() {
    Object.keys(groups).forEach(function (k) { groups[k].clearLayers(); });
    searchIndex = [];
    sitesByWard = {};
    build(DATA);
    document.getElementById('city-title').textContent = YEAR < 618 ? '隋大兴城' : cfg.title;
    document.getElementById('year-label').textContent = YEAR + ' 年 · ' + eraName(YEAR);
    var y = document.getElementById('year');
    if (+y.value !== YEAR) y.value = YEAR;
    var sel = document.getElementById('year-presets');
    sel.value = PRESETS.some(function (p) { return p[0] === YEAR; }) ? String(YEAR) : '';
    fillSearchList();
    writeHash();
  }

  function setupYear() {
    var y = document.getElementById('year');
    y.min = 582; y.max = 904; y.value = YEAR;
    var timer = null;
    y.addEventListener('input', function () {
      YEAR = +y.value;
      document.getElementById('year-label').textContent = YEAR + ' 年 · ' + eraName(YEAR);
      clearTimeout(timer);
      timer = setTimeout(rebuild, 150);
    });
    var sel = document.getElementById('year-presets');
    sel.innerHTML = '<option value="">跳到…</option>' + PRESETS.map(function (pr) {
      return '<option value="' + pr[0] + '">' + pr[0] + ' ' + esc(pr[1]) + '</option>';
    }).join('');
    sel.addEventListener('change', function () { if (sel.value) { YEAR = +sel.value; rebuild(); } });
    document.getElementById('year-minus').addEventListener('click', function () { if (YEAR > 582) { YEAR--; rebuild(); } });
    document.getElementById('year-plus').addEventListener('click', function () { if (YEAR < 904) { YEAR++; rebuild(); } });
  }

  // [组, 名称, 默认开, 显示所需最小缩放]
  var OVERLAYS = [
    ['wards', '坊与坊名', true, 0],
    ['palaces', '宫城、皇城、市、苑', true, 0],
    ['streetAreas', '大街路面', true, 0],
    ['water', '水系（池、渠）', true, 0],
    ['walls', '城墙与夹城', true, 0],
    ['gates', '城门', true, 0],
    ['streets', '主要街道名', true, 0],
    ['buildings', '宫殿、衙署（放大后显示）', true, 15],
    ['sites', '寺观、宅第、官署', true, 15],
    ['wardStreets', '坊内十字街', true, 14],
    ['wardLanes', '坊内小巷（示意）', true, 16],
    ['wardGates', '坊门', true, 17]
  ];
  // 跟随某个开关、但有自己最小缩放的组
  var LINKED = { buildingLabels: ['buildings', 15], palaceGates: ['buildings', 15], siteAreas: ['sites', 15] };

  function setupPanel() {
    var bases = {
      '复原图（无现代底图）': null,
      '现代街道（OpenStreetMap）': L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 贡献者'
      }),
      '现代浅色（CARTO）': L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
        maxZoom: 19, subdomains: 'abcd', attribution: '&copy; OpenStreetMap 贡献者 &copy; CARTO'
      }),
      '卫星影像（Esri）': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 19, attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics'
      })
    };
    var baseList = document.getElementById('base-list');
    var current = null;
    Object.keys(bases).forEach(function (name, i) {
      var lab = document.createElement('label');
      lab.innerHTML = '<input type="radio" name="base"' + (i === 0 ? ' checked' : '') + '> ' + esc(name);
      lab.querySelector('input').addEventListener('change', function () {
        if (current) map.removeLayer(current);
        current = bases[name];
        if (current) current.addTo(map);
        var op = document.getElementById('opacity');
        if (current && +op.value === 100) { op.value = 60; applyOpacity(); }
        if (!current && +op.value < 100) { op.value = 100; applyOpacity(); }
      });
      baseList.appendChild(lab);
    });

    var ol = document.getElementById('overlay-list');
    OVERLAYS.forEach(function (o) {
      group(o[0]).__wanted = o[2];
      var lab = document.createElement('label');
      lab.innerHTML = '<input type="checkbox"' + (o[2] ? ' checked' : '') + '> ' + esc(o[1]);
      var cb = lab.querySelector('input');
      cb.addEventListener('change', function () { group(o[0]).__wanted = cb.checked; refreshZoomGroups(); });
      ol.appendChild(lab);
    });

    var li = document.getElementById('legend-icons');
    li.innerHTML = ['寺', '观', '祠', '宅', '署', '庙', '园', '宫', '阁'].map(function (k) {
      return '<i class="poi c-' + k + '" style="position:static;transform:none">' + svg(k) + '</i>' + esc(TYPE_NAME[k]);
    }).join(' ') + ' <i class="gate-mark" style="margin:0">' + svg('门') + '</i>门';

    document.getElementById('opacity').addEventListener('input', applyOpacity);
    var btn = document.getElementById('panel-toggle'), panel = document.getElementById('panel');
    btn.addEventListener('click', function () {
      panel.hidden = !panel.hidden;
      btn.setAttribute('aria-expanded', String(!panel.hidden));
    });
    if (window.innerWidth > 1500) { panel.hidden = false; btn.setAttribute('aria-expanded', 'true'); }
  }

  function applyOpacity() {
    var v = +document.getElementById('opacity').value / 100;
    PANES.forEach(function (p) {
      var el = map.getPane(p);
      if (!el) return;
      el.style.opacity = p === 'tang-labels' || p === 'tang-points' ? Math.max(v, 0.85) : v;
    });
  }

  // 随缩放级别增减的图层与标注
  function refreshZoomGroups() {
    var z = map.getZoom();
    function want(key, min) {
      var g = group(key);
      var on = g.__wanted !== false && z >= min;
      if (on && !map.hasLayer(g)) g.addTo(map);
      if (!on && map.hasLayer(g)) map.removeLayer(g);
    }
    OVERLAYS.forEach(function (o) { want(o[0], o[3]); });
    Object.keys(LINKED).forEach(function (k) {
      group(k).__wanted = group(LINKED[k][0]).__wanted;
      want(k, LINKED[k][1]);
    });
    if (!map.hasLayer(group('base'))) group('base').addTo(map);
    var el = map.getContainer();
    var cls = el.className.replace(/\bge\d+\b/g, '').replace(/\s+/g, ' ').trim();
    for (var i = 11; i <= z; i++) cls += ' ge' + i;
    el.className = cls;
  }

  function fillSearchList() {
    var dl = document.getElementById('search-list');
    dl.innerHTML = '';
    var seen = {};
    searchIndex.forEach(function (s) {
      if (seen[s.name]) return;
      seen[s.name] = 1;
      var o = document.createElement('option');
      o.value = s.name;
      dl.appendChild(o);
    });
  }

  function setupSearch() {
    fillSearchList();
    var input = document.getElementById('search');
    function go() {
      var q = input.value.trim();
      if (!q) return;
      var hit = searchIndex.filter(function (s) { return s.name === q; })[0] ||
        searchIndex.filter(function (s) { return s.name.indexOf(q) >= 0; })[0];
      if (!hit) { input.setCustomValidity('所选年份中未找到'); input.reportValidity(); return; }
      input.setCustomValidity('');
      var l = hit.layer;
      if (l.getBounds) map.fitBounds(l.getBounds(), { maxZoom: 17, padding: [40, 40] });
      else map.setView(l.getLatLng(), Math.max(map.getZoom(), 17));
      setTimeout(function () { l.openPopup && l.openPopup(); }, 400);
    }
    input.addEventListener('change', go);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
  }

  function readHash() {
    var h = {};
    location.hash.replace(/^#/, '').split('&').forEach(function (kv) {
      var p = kv.split('=');
      if (p[0]) h[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || '');
    });
    return h;
  }

  function writeHash() {
    if (!map) return;
    var c = map.getCenter();
    var h = 'city=' + cfg.id + '&year=' + YEAR + '&z=' + map.getZoom() + '&lat=' + c.lat.toFixed(5) + '&lng=' + c.lng.toFixed(5);
    history.replaceState(null, '', '#' + h);
  }

  var FILES = ['city', 'wards', 'ward-streets', 'ward-gates', 'street-areas', 'palaces', 'buildings', 'building-labels', 'palace-gates',
    'water', 'walls', 'gates', 'streets', 'sites', 'site-areas', 'labels'];

  function init() {
    fetchJSON('data/cities.json').then(function (reg) {
      registry = reg.cities;
      var h = readHash();
      cfg = registry.filter(function (c) { return c.id === h.city; })[0] || registry[0];
      if (h.year && +h.year >= 582 && +h.year <= 904) YEAR = Math.round(+h.year); else if (cfg.defaultYear) YEAR = cfg.defaultYear;
      var sel = document.getElementById('city-select');
      registry.forEach(function (c) {
        var o = document.createElement('option');
        o.value = c.id;
        o.textContent = c.dynasty + ' · ' + c.name;
        if (c.id === cfg.id) o.selected = true;
        sel.appendChild(o);
      });
      sel.addEventListener('change', function () { location.hash = 'city=' + sel.value; location.reload(); });
      document.getElementById('city-title').textContent = cfg.title;
      document.getElementById('city-period').textContent = cfg.period;
      document.title = '历代都城地图 · ' + cfg.title;
      document.getElementById('sources-link').href = cfg.sources;
      document.getElementById('calib-link').href = cfg.calibration;

      map = L.map('map', {
        center: h.lat ? [+h.lat, +h.lng] : cfg.center,
        zoom: h.z ? +h.z : cfg.zoom,
        minZoom: cfg.minZoom, maxZoom: cfg.maxZoom,
        zoomSnap: 1, attributionControl: true
      });
      map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
      map.attributionControl.addAttribution('复原：本项目，据《长安志》《唐两京城坊考》与考古资料；遗址范围 &copy; OpenStreetMap 贡献者');
      L.control.scale({ imperial: false, position: 'bottomright' }).addTo(map);
      var z = 400;
      PANES.forEach(function (p) { map.createPane(p).style.zIndex = String(z += 10); });
      map.getPane('tang-labels').style.pointerEvents = 'none';

      return Promise.all(FILES.map(function (n) { return fetchJSON(cfg.data + n + '.geojson'); })).then(function (arr) {
        var data = {};
        FILES.forEach(function (n, i) { data[n] = arr[i]; });
        DATA = data;
        setupPanel();
        setupSearch();
        setupYear();
        rebuild();
        map.on('zoomend', refreshZoomGroups);
        map.on('moveend', writeHash);
        refreshZoomGroups();
      });
    }).catch(function (e) {
      document.getElementById('map').innerHTML = '<p style="padding:24px">地图数据加载失败：' + esc(e.message) + '</p>';
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
