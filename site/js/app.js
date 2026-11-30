/* 历代都城地图 —— 通用查看器
 * 每座城市在 data/cities.json 登记，数据为若干 GeoJSON 文件（见 data/<city>/）。
 * 以后加入其他朝代、城市，只需新增数据目录并在 cities.json 登记。
 */
(function () {
  'use strict';

  var STYLE = {
    city: { color: '#6b4a2b', weight: 0, fillColor: '#e6d8b8', fillOpacity: 1 },
    ward: { color: '#b9a57a', weight: 1, fillColor: '#f8f1df', fillOpacity: 1 },
    palace: { color: '#a0442c', weight: 1.5, fillColor: '#f0cfc0', fillOpacity: 1 },
    imperial: { color: '#8a5a2b', weight: 1.5, fillColor: '#eedcc0', fillOpacity: 1 },
    market: { color: '#b07a2a', weight: 1.5, fillColor: '#f3d39c', fillOpacity: 1 },
    park: { color: '#7f9a5a', weight: 1, fillColor: '#dce7c9', fillOpacity: 1 },
    water: { color: '#6d9cbb', weight: 1, fillColor: '#a9cbe0', fillOpacity: 1 },
    'street-area': { color: '#c9b48a', weight: 0, fillColor: '#e6d8b8', fillOpacity: 1 },
    'site-area': { color: '#b5523b', weight: 1, dashArray: '4 3', fillColor: '#e9c9b0', fillOpacity: 0.55 },
    'outer-wall': { color: '#5a3a1e', weight: 4, opacity: 1 },
    'outer-wall-uncertain': { color: '#5a3a1e', weight: 3, opacity: 0.8, dashArray: '8 8' },
    'inner-wall': { color: '#7c2e1b', weight: 2.5, opacity: 1 },
    jiacheng: { color: '#7c2e1b', weight: 1.5, opacity: 0.8, dashArray: '2 4' },
    'ward-street': { color: '#e6d8b8', weight: 3, opacity: 1 },
    'main-street': { color: '#d8c49a', weight: 1, opacity: 0 }
  };
  var TYPE_COLOR = { '寺': '#b5523b', '塔': '#b5523b', '观': '#3d7a5e', '祠': '#6a4c93', '宅': '#6b6b6b', '署': '#2f5d8a', '庙': '#9a6b2f', '园': '#5f8f3e', '其他': '#888888' };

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
    return p.start <= YEAR && YEAR <= p.end;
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
  var tangPanes = ['tang-base', 'tang-areas', 'tang-lines', 'tang-points', 'tang-labels'];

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
    } else if (p.kind === 'site') {
      h += '<h3>' + esc(nameAt(p)) + '<small>' + esc(p.type) + '</small></h3><dl>' + row('所在', p.ward) + row('古籍所记方位', p.phrase) + row('图上位置', p.located) + row('备注', p.note) + '</dl>';
    } else if (p.kind === 'gate') {
      h += '<h3>' + esc(nameAt(p)) + '<small>' + esc(p.side === '皇城' || p.side === '宫城' ? p.side + '门' : '外郭城' + p.side + '面') + '</small></h3><dl>' + row('说明', p.note) + '</dl>';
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

  function labelIcon(cls, text) {
    return L.divIcon({ className: 'lbl ' + cls, html: '<span>' + esc(text) + '</span>', iconSize: null });
  }

  function addPolygons(gj, pane, groupKey, interactive) {
    var layer = L.geoJSON(gj, {
      pane: pane,
      filter: function (f) { return alive(f.properties); },
      interactive: interactive !== false,
      style: function (f) {
        var st = STYLE[f.properties.kind] || STYLE.ward;
        if (destroyed845(f.properties)) st = L.extend({}, st, { fillOpacity: 0.12, opacity: 0.4 });
        return st;
      },
      onEachFeature: function (f, l) {
        if (interactive === false) return;
        l.bindPopup(popupFor(f.properties), { maxWidth: 340 });
        if (f.properties.kind !== 'street-area') indexFeature(nameAt(f.properties), l, f.properties.kind);
      }
    });
    group(groupKey).addLayer(layer);
    return layer;
  }

  function group(key) {
    if (!groups[key]) groups[key] = L.layerGroup();
    return groups[key];
  }

  function indexFeature(name, layer, kind) {
    if (!name) return;
    searchIndex.push({ name: name, layer: layer, kind: kind });
  }

  function build(data) {
    // 底色：全城（街道颜色）
    addPolygons(data.city, 'tang-base', 'base', false);
    addPolygons(data.wards, 'tang-areas', 'wards');
    addPolygons(data.palaces, 'tang-areas', 'palaces');
    addPolygons(data['site-areas'], 'tang-lines', 'sites');

    // 坊内街道（高缩放级别才显示）
    L.geoJSON(data['ward-streets'], { pane: 'tang-lines', interactive: false, style: function () { return STYLE['ward-street']; } })
      .addTo(group('wardStreets'));
    // 城墙
    L.geoJSON(data.walls, {
      pane: 'tang-lines',
      filter: function (f) { return alive(f.properties); },
      style: function (f) { return STYLE[f.properties.kind]; },
      onEachFeature: function (f, l) { if (f.properties.note) l.bindPopup(popupFor(f.properties)); }
    }).addTo(group('walls'));
    // 主干道（透明线，供点击）
    L.geoJSON(data.streets, {
      pane: 'tang-lines',
      filter: function (f) { return alive(f.properties); },
      style: function () { return { color: '#000', opacity: 0, weight: 14 }; },
      onEachFeature: function (f, l) { l.bindPopup(popupFor(f.properties)); indexFeature(f.properties.name, l, 'street'); }
    }).addTo(group('streets'));

    // 城门
    data.gates.features.forEach(function (f) {
      var c = f.geometry.coordinates, p = f.properties;
      if (!alive(p)) return;
      var ll = [c[1], c[0]];
      var major = p.side !== '皇城' && p.side !== '宫城' && ['兴安门', '建福门', '望仙门', '延政门'].indexOf(p.name) < 0;
      var m = L.marker(ll, { pane: 'tang-points', icon: L.divIcon({ className: 'gate-mark', iconSize: null }), title: p.name, keyboard: false })
        .bindPopup(popupFor(p));
      group('gates').addLayer(m);
      group('gates').addLayer(L.marker(ll, { pane: 'tang-labels', interactive: false, keyboard: false, icon: labelIcon('lbl-gate' + (major ? '' : ' minor'), nameAt(p)) }));
      indexFeature(nameAt(p), m, 'gate');
    });

    // 寺观宅第
    data.sites.features.forEach(function (f) {
      var c = f.geometry.coordinates, p = f.properties;
      (sitesByWard[p.ward] = sitesByWard[p.ward] || []).push(p);
      if (!alive(p)) return;
      var real = /实测/.test(p.located || '');
      var undated = p.start == null;
      var gone = destroyed845(p);
      var col = TYPE_COLOR[p.type] || '#888';
      var m = L.circleMarker([c[1], c[0]], {
        pane: 'tang-points', radius: real ? 6 : 4.5, weight: real ? 3 : (undated ? 2 : 1),
        color: real ? '#a0442c' : (undated ? col : '#ffffff'), dashArray: undated ? '2 2' : null,
        fillColor: real ? '#ffffff' : (undated ? '#fffaf0' : col), fillOpacity: gone ? 0.25 : 1, opacity: gone ? 0.4 : 1
      }).bindPopup(popupFor(p));
      group('sites').addLayer(m);
      var nm = nameAt(p) + (gone ? '（毁）' : '');
      group('siteLabels').addLayer(L.marker([c[1], c[0]], { pane: 'tang-labels', interactive: false, keyboard: false, icon: labelIcon('lbl-site' + (gone ? ' gone' : '') + (undated ? ' undated' : ''), nm) }));
      indexFeature(nameAt(p), m, 'site');
    });

    // 文字标注
    data.labels.features.forEach(function (f) {
      var c = f.geometry.coordinates, p = f.properties;
      if (!alive(p)) return;
      var cls = p.kind === 'ward-label' ? 'lbl-ward' : p.kind === 'area-label' ? 'lbl-area' + (p.size === 'm' ? ' m' : '') : 'lbl-street' + (p.vertical ? ' v' : '');
      var key = p.kind === 'street-label' ? 'streets' : p.kind === 'ward-label' ? 'wards' : 'palaces';
      group(key).addLayer(L.marker([c[1], c[0]], { pane: 'tang-labels', interactive: false, keyboard: false, icon: labelIcon(cls, nameAt(p)) }));
    });
  }

  function rebuild() {
    Object.keys(groups).forEach(function (k) { groups[k].clearLayers(); });
    searchIndex = [];
    sitesByWard = {};
    build(DATA);
    var t = document.getElementById('city-title');
    t.textContent = YEAR < 618 ? '隋大兴城' : cfg.title;
    document.getElementById('year-label').textContent = YEAR + ' 年 · ' + eraName(YEAR);
    var y = document.getElementById('year');
    if (+y.value !== YEAR) y.value = YEAR;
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
      timer = setTimeout(rebuild, 120);
    });
    var box = document.getElementById('year-presets');
    PRESETS.forEach(function (pr) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = pr[1];
      b.title = pr[0] + ' 年';
      b.addEventListener('click', function () { YEAR = pr[0]; rebuild(); });
      box.appendChild(b);
    });
    document.getElementById('year-minus').addEventListener('click', function () { if (YEAR > 582) { YEAR--; rebuild(); } });
    document.getElementById('year-plus').addEventListener('click', function () { if (YEAR < 904) { YEAR++; rebuild(); } });
  }

  var OVERLAYS = [
    ['wards', '坊与坊名', true],
    ['palaces', '宫城、皇城、市、苑', true],
    ['walls', '城墙与夹城', true],
    ['gates', '城门', true],
    ['streets', '主要街道名', true],
    ['sites', '寺观、宅第、官署', true],
    ['wardStreets', '坊内十字街（放大后显示）', true]
  ];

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
      var id = 'base-' + i;
      var lab = document.createElement('label');
      lab.innerHTML = '<input type="radio" name="base" id="' + id + '"' + (i === 0 ? ' checked' : '') + '> ' + esc(name);
      lab.querySelector('input').addEventListener('change', function () {
        if (current) map.removeLayer(current);
        current = bases[name];
        if (current) current.addTo(map);
        var op = document.getElementById('opacity');
        // 切到现代底图时，默认把唐代图层调成半透明
        if (current && +op.value === 100) { op.value = 60; applyOpacity(); }
        if (!current && +op.value < 100) { op.value = 100; applyOpacity(); }
      });
      baseList.appendChild(lab);
    });

    var ol = document.getElementById('overlay-list');
    OVERLAYS.forEach(function (o) {
      var lab = document.createElement('label');
      lab.innerHTML = '<input type="checkbox"' + (o[2] ? ' checked' : '') + '> ' + esc(o[1]);
      var cb = lab.querySelector('input');
      cb.addEventListener('change', function () {
        groups[o[0]].__wanted = cb.checked;
        if (o[0] === 'sites') groups.siteLabels.__wanted = cb.checked;
        refreshZoomGroups();
        if (o[0] !== 'wardStreets' && o[0] !== 'sites') {
          if (cb.checked) groups[o[0]].addTo(map); else map.removeLayer(groups[o[0]]);
        }
      });
      ol.appendChild(lab);
    });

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
    tangPanes.forEach(function (p) {
      var el = map.getPane(p);
      if (!el) return;
      el.style.opacity = p === 'tang-labels' || p === 'tang-points' ? Math.max(v, 0.85) : v;
    });
  }

  // 随缩放级别增减的图层
  function refreshZoomGroups() {
    var z = map.getZoom();
    var rules = { wardStreets: 15, sites: 15, siteLabels: 16 };
    Object.keys(rules).forEach(function (k) {
      var g = groups[k];
      if (!g) return;
      var want = g.__wanted !== false && z >= rules[k];
      if (want && !map.hasLayer(g)) g.addTo(map);
      if (!want && map.hasLayer(g)) map.removeLayer(g);
    });
    var el = map.getContainer();
    el.className = el.className.replace(/\bz\d+\b/g, '').trim() + ' z' + Math.round(z);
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
      if (l.getBounds) map.fitBounds(l.getBounds(), { maxZoom: 16, padding: [40, 40] });
      else map.setView(l.getLatLng(), Math.max(map.getZoom(), 16));
      setTimeout(function () { l.openPopup && l.openPopup(); }, 350);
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
    var c = map.getCenter();
    if (!map) return;
    var h = 'city=' + cfg.id + '&year=' + YEAR + '&z=' + map.getZoom() + '&lat=' + c.lat.toFixed(5) + '&lng=' + c.lng.toFixed(5);
    history.replaceState(null, '', '#' + h);
  }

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
      map.attributionControl.addAttribution('复原：本项目，据《长安志》《唐两京城坊考》与考古资料');
      L.control.scale({ imperial: false }).addTo(map);
      var z = 400;
      tangPanes.forEach(function (p) { map.createPane(p).style.zIndex = String(z += 10); });
      map.getPane('tang-labels').style.pointerEvents = 'none';

      var names = ['city', 'wards', 'ward-streets', 'palaces', 'walls', 'gates', 'streets', 'sites', 'site-areas', 'labels'];
      return Promise.all(names.map(function (n) { return fetchJSON(cfg.data + n + '.geojson'); })).then(function (arr) {
        var data = {};
        names.forEach(function (n, i) { data[n] = arr[i]; });
        DATA = data;
        build(data);
        group('base').addTo(map);
        ['wards', 'palaces', 'walls', 'gates', 'streets'].forEach(function (k) { group(k).addTo(map); });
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
