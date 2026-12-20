/* XROTA · motor de rotas inteligentes
   Roteamento real (Valhalla) + leitura do pavimento e das restrições no OpenStreetMap (Overpass).
   Regra de ouro: nada é inventado. Trecho sem dado de pavimento é marcado como "sem dados".
   Desenvolvimento · X DIGITAL · Inteligência Digital */
(function (root) {
  'use strict';
  const E = {};
  const C = () => root.XR_CONFIG || {};

  /* ============ geometria ============ */
  E.decode = function (str, precision) {
    const f = Math.pow(10, precision || 6); const out = [];
    let i = 0, lat = 0, lon = 0;
    while (i < str.length) {
      let b, s = 0, r = 0;
      do { b = str.charCodeAt(i++) - 63; r |= (b & 0x1f) << s; s += 5; } while (b >= 0x20);
      lat += (r & 1) ? ~(r >> 1) : (r >> 1);
      s = 0; r = 0;
      do { b = str.charCodeAt(i++) - 63; r |= (b & 0x1f) << s; s += 5; } while (b >= 0x20);
      lon += (r & 1) ? ~(r >> 1) : (r >> 1);
      out.push([lat / f, lon / f]);
    }
    return out;
  };
  E.encode = function (pts, precision) {
    const f = Math.pow(10, precision || 6); let out = '', pa = 0, pb = 0;
    const enc = v => { v = v < 0 ? ~(v << 1) : (v << 1); let s = ''; while (v >= 0x20) { s += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5; } return s + String.fromCharCode(v + 63); };
    for (const p of pts) { const a = Math.round(p[0] * f), b = Math.round(p[1] * f); out += enc(a - pa) + enc(b - pb); pa = a; pb = b; }
    return out;
  };
  const RAD = Math.PI / 180, RE = 6371008.8;
  E.dist = function (a, b) {
    const dLa = (b[0] - a[0]) * RAD, dLo = (b[1] - a[1]) * RAD;
    const s = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.sin(dLo / 2) ** 2;
    return 2 * RE * Math.asin(Math.min(1, Math.sqrt(s)));
  };
  E.bearing = function (a, b) {
    const y = Math.sin((b[1] - a[1]) * RAD) * Math.cos(b[0] * RAD);
    const x = Math.cos(a[0] * RAD) * Math.sin(b[0] * RAD) - Math.sin(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.cos((b[1] - a[1]) * RAD);
    return (Math.atan2(y, x) / RAD + 360) % 360;
  };
  E.cumulative = function (shape) {
    const c = new Float64Array(shape.length);
    for (let i = 1; i < shape.length; i++) c[i] = c[i - 1] + E.dist(shape[i - 1], shape[i]);
    return c;
  };
  function idxAt(cum, d) { let lo = 0, hi = cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= d) lo = m; else hi = m; } return lo; }
  E.pointAt = function (shape, cum, d) {
    if (shape.length < 2) return shape[0];
    d = Math.max(0, Math.min(cum[cum.length - 1], d));
    const i = idxAt(cum, d), seg = cum[i + 1] - cum[i], t = seg ? (d - cum[i]) / seg : 0;
    return [shape[i][0] + (shape[i + 1][0] - shape[i][0]) * t, shape[i][1] + (shape[i + 1][1] - shape[i][1]) * t];
  };
  E.slice = function (shape, cum, a, b) {
    if (b <= a) return [];
    const out = [E.pointAt(shape, cum, a)];
    for (let i = idxAt(cum, a) + 1; i < shape.length && cum[i] < b; i++) out.push(shape[i]);
    out.push(E.pointAt(shape, cum, b));
    return out;
  };
  E.resample = function (shape, cum, step) {
    const total = cum[cum.length - 1], out = [];
    for (let d = 0; d <= total; d += step) out.push({ along: d, p: E.pointAt(shape, cum, d) });
    if (!out.length || out[out.length - 1].along < total) out.push({ along: total, p: shape[shape.length - 1] });
    return out;
  };
  function projSeg(p, a, b) {
    const kx = Math.cos(p[0] * RAD) * 111320, ky = 110574;
    const ax = (a[1] - p[1]) * kx, ay = (a[0] - p[0]) * ky, bx = (b[1] - p[1]) * kx, by = (b[0] - p[0]) * ky;
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    let t = L ? -(ax * dx + ay * dy) / L : 0; t = Math.max(0, Math.min(1, t));
    return { t, d: Math.hypot(ax + t * dx, ay + t * dy) };
  }
  /* encaixa um ponto (GPS, ocorrência, posto) na rota: distância até ela e km percorrido */
  E.snap = function (shape, cum, p, hint) {
    const n = shape.length; if (n < 2) return { i: 0, t: 0, d: E.dist(p, shape[0]), along: 0 };
    let best = null;
    const scan = (a, b) => { for (let i = a; i < b; i++) { const r = projSeg(p, shape[i], shape[i + 1]); if (!best || r.d < best.d) best = { i, t: r.t, d: r.d }; } };
    if (hint != null && hint >= 0) { scan(Math.max(0, hint - 40), Math.min(n - 1, hint + 500)); if (best && best.d > 200) { best = null; scan(0, n - 1); } }
    else scan(0, n - 1);
    return { i: best.i, t: best.t, d: best.d, along: cum[best.i] + best.t * (cum[best.i + 1] - cum[best.i]) };
  };

  /* ============ rede ============ */
  async function post(url, body, ctype, ms) {
    const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), ms || 60000);
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': ctype }, body, signal: ac.signal });
      const txt = await r.text(); let j = null; try { j = JSON.parse(txt); } catch (e) { /* resposta não-JSON */ }
      if (!r.ok) { const er = new Error((j && (j.error || j.remark)) || ('HTTP ' + r.status)); er.code = j && j.error_code; er.status = r.status; throw er; }
      return j;
    } catch (e) {
      if (e.name === 'AbortError') { const er = new Error('Tempo esgotado'); er.code = 'timeout'; throw er; }
      if (!e.status && !e.code) e.code = 'rede';
      throw e;
    } finally { clearTimeout(tm); }
  }
  E.valhalla = (ep, body, ms) => post(C().VALHALLA_URL.replace(/\/$/, '') + '/' + ep, JSON.stringify(body), 'text/plain;charset=UTF-8', ms);
  /* tenta o servidor principal e, se ele falhar ou demorar, os reservas */
  E.overpass = async (q, ms) => {
    const urls = [C().OVERPASS_URL].concat(C().OVERPASS_RESERVAS || []).filter(Boolean); let err;
    for (const u of urls) { try { return await post(u, 'data=' + encodeURIComponent(q), 'application/x-www-form-urlencoded;charset=UTF-8', ms || 60000); } catch (e) { err = e; } }
    throw err;
  };
  async function pool(items, n, fn) { let k = 0; const run = async () => { while (k < items.length) { const i = k++; await fn(items[i], i); } }; await Promise.all(Array.from({ length: Math.min(n, items.length) }, run)); }

  /* ============ veículos ============ */
  E.CATEGORIAS = {
    carro: { n: 'Carro de passeio', g: 'Carros', costing: 'auto', h: 1.5, w: 1.8, l: 4.5, t: 1.5, e: 2, kml: 11 },
    suv: { n: 'SUV', g: 'Carros', costing: 'auto', h: 1.75, w: 1.9, l: 4.7, t: 2.1, e: 2, kml: 9 },
    picape: { n: 'Picape', g: 'Carros', costing: 'auto', h: 1.85, w: 1.95, l: 5.4, t: 2.9, e: 2, kml: 9 },
    moto: { n: 'Motocicleta', g: 'Motos', costing: 'motorcycle', h: 1.2, w: 0.8, l: 2.1, t: 0.3, e: 2, kml: 30 },
    motoneta: { n: 'Motoneta', g: 'Motos', costing: 'motorcycle', h: 1.1, w: 0.7, l: 1.9, t: 0.2, e: 2, kml: 40, lento: true },
    caminhao: { n: 'Caminhão (toco)', g: 'Veículos pesados', costing: 'truck', h: 3.6, w: 2.6, l: 9, t: 16, e: 2, kml: 3.5 },
    trucado: { n: 'Caminhão trucado', g: 'Veículos pesados', costing: 'truck', h: 3.8, w: 2.6, l: 12, t: 23, e: 3, kml: 3 },
    carreta: { n: 'Carreta', g: 'Veículos pesados', costing: 'truck', h: 4.4, w: 2.6, l: 18.6, t: 45, e: 5, kml: 2.4 },
    bitrem: { n: 'Bitrem', g: 'Veículos pesados', costing: 'truck', h: 4.4, w: 2.6, l: 19.8, t: 57, e: 7, kml: 2.1 },
    rodotrem: { n: 'Rodotrem', g: 'Veículos pesados', costing: 'truck', h: 4.4, w: 2.6, l: 25, t: 74, e: 9, kml: 1.8 },
    prancha: { n: 'Caminhão-prancha', g: 'Veículos pesados', costing: 'truck', h: 4.4, w: 3.2, l: 20, t: 60, e: 6, kml: 1.9, prancha: true },
    onibus: { n: 'Ônibus', g: 'Veículos pesados', costing: 'bus', h: 3.9, w: 2.6, l: 14, t: 19, e: 3, kml: 3 },
    agricola: { n: 'Máquina agrícola', g: 'Veículos especiais', costing: 'truck', h: 3.8, w: 3.5, l: 8, t: 14, e: 2, kml: 2, lento: true },
    construcao: { n: 'Máquina de construção', g: 'Veículos especiais', costing: 'truck', h: 3.6, w: 3, l: 9, t: 20, e: 2, kml: 2, lento: true },
    especial: { n: 'Veículo com dimensões especiais', g: 'Veículos especiais', costing: 'truck', h: 4.8, w: 3.5, l: 25, t: 80, e: 9, kml: 1.6, prancha: true }
  };
  E.pesado = v => { const c = E.CATEGORIAS[v && v.tipo]; return !!c && (c.costing === 'truck' || c.costing === 'bus'); };
  const num = (v, a, b, d) => { v = +v; return isFinite(v) && v > 0 ? Math.min(b, Math.max(a, v)) : d; };

  /* modo: 'rapida' | 'curta' | 'segura' */
  E.costing = function (v, modo, semTerra) {
    const cat = E.CATEGORIAS[v.tipo] || E.CATEGORIAS.carro;
    const type = cat.costing;
    const o = { exclude_unpaved: !!semTerra, shortest: modo === 'curta' };
    if (modo === 'segura') Object.assign(o, { use_highways: 1, use_tracks: 0, use_living_streets: 0 });
    if (type !== 'motorcycle') { o.height = num(v.altura, 0.5, 10, cat.h); o.width = num(v.largura, 0.5, 10, cat.w); }
    if (type === 'truck') Object.assign(o, {
      length: num(v.comprimento, 2, 50, cat.l), weight: num(v.peso, 0.5, 100, cat.t),
      axle_load: num(v.pesoEixo, 0.5, 40, Math.min(40, num(v.peso, 0.5, 100, cat.t) / Math.max(2, num(v.eixos, 2, 20, cat.e)) * 1.25)),
      axle_count: Math.round(num(v.eixos, 2, 20, cat.e)), hazmat: !!v.perigosa
    });
    if (type === 'motorcycle') Object.assign(o, { use_trails: 0, use_highways: cat.lento ? 0 : 1 });
    const vmax = num(v.velMax, 20, 140, cat.lento ? (type === 'motorcycle' ? 50 : 40) : 0);
    if (vmax) o.top_speed = Math.round(vmax);
    return { type, options: { [type]: o } };
  };

  E.route = async function (o, d, v, modo, semTerra, alternates) {
    const c = E.costing(v, modo, semTerra);
    const loc0 = { lat: o[0], lon: o[1], type: 'break' };
    if (o[2] != null) { loc0.heading = Math.round(o[2]); loc0.heading_tolerance = 60; }
    const body = { locations: [loc0, { lat: d[0], lon: d[1], type: 'break' }], costing: c.type, costing_options: c.options, units: 'kilometers', language: 'pt-BR', directions_type: 'instructions', alternates: alternates || 0 };
    const j = await E.valhalla('route', body, 30000);
    return [j.trip].concat((j.alternates || []).map(a => a.trip)).map(t => ({ trip: t, modo, semTerra: !!semTerra }));
  };

  E.erroAmigavel = function (e) {
    const c = e && e.code;
    if (c === 442 || c === 443) return 'Não existe caminho compatível com este veículo. Algum trecho obrigatório tem restrição de peso, altura, largura ou acesso.';
    if (c === 171 || c === 170) return 'Não há estrada próxima ao ponto escolhido. Escolha um ponto mais perto de uma via.';
    if (c === 154 || c === 150) return 'Distância maior do que o servidor de rotas aceita. Divida a viagem em trechos.';
    if (c === 'rede') return 'Sem conexão com o servidor de rotas. Verifique a internet.';
    if (c === 'timeout') return 'O servidor de rotas demorou demais. Tente de novo.';
    return 'Não foi possível calcular a rota (' + ((e && e.message) || 'erro') + ').';
  };

  /* ============ leitura dos trechos ============ */
  const ATTR = ['edge.way_id', 'edge.surface', 'edge.road_class', 'edge.use', 'edge.unpaved', 'edge.bridge', 'edge.tunnel', 'edge.toll', 'edge.names', 'edge.speed', 'edge.speed_limit', 'edge.begin_shape_index', 'edge.end_shape_index', 'shape'];
  async function traceEdges(shape, cum, v, onStep) {
    const chunks = []; let s = 0;
    while (s < shape.length - 1) { let e = s + 1; while (e < shape.length - 1 && cum[e] - cum[s] < 190000 && e - s < 10000) e++; chunks.push([s, e]); s = e; }
    const out = []; let done = 0; let falhas = 0;
    const c = E.costing(v, 'rapida', false);
    await pool(chunks, 2, async ([a, b]) => {
      const pts = shape.slice(a, b + 1);
      const body = { encoded_polyline: E.encode(pts), costing: c.type, costing_options: c.options, shape_match: 'edge_walk', filters: { attributes: ATTR, action: 'include' } };
      let j = null;
      try { j = await E.valhalla('trace_attributes', body, 30000); }
      catch (e1) { try { body.shape_match = 'map_snap'; j = await E.valhalla('trace_attributes', body, 30000); } catch (e2) { falhas++; } }
      if (j && j.edges && j.shape) {
        const rs = E.decode(j.shape); let hint = a;
        for (const ed of j.edges) {
          const p0 = rs[Math.min(ed.begin_shape_index || 0, rs.length - 1)], p1 = rs[Math.min(ed.end_shape_index || 0, rs.length - 1)];
          const s0 = E.snap(shape, cum, p0, hint); hint = s0.i; const s1 = E.snap(shape, cum, p1, hint); hint = s1.i;
          if (s1.along - s0.along < 1) continue;
          out.push({ a: s0.along, b: s1.along, way: ed.way_id, surface: ed.surface, rc: ed.road_class, use: ed.use, unpaved: !!ed.unpaved, bridge: !!ed.bridge, tunnel: !!ed.tunnel, toll: !!ed.toll, names: ed.names || [], speed: ed.speed, limite: ed.speed_limit && ed.speed_limit > 0 && ed.speed_limit < 200 ? ed.speed_limit : null });
        }
      }
      if (onStep) onStep(++done / chunks.length);
    });
    out.sort((x, y) => x.a - y.a);
    return { edges: out, falhas, partes: chunks.length };
  }

  async function wayTags(ids, onStep, ms) {
    const map = new Map(); let ok = true; const parts = [];
    for (let i = 0; i < ids.length; i += 400) parts.push(ids.slice(i, i + 400));
    let done = 0;
    await pool(parts, 2, async part => {
      try { const j = await E.overpass(`[out:json][timeout:25];way(id:${part.join(',')});out tags;`, ms || 30000); (j.elements || []).forEach(el => map.set(el.id, el.tags || {})); }
      catch (e) { ok = false; }
      if (onStep) onStep(++done / parts.length);
    });
    return { map, ok };
  }

  /* ============ pavimento ============ */
  const S_ASF = new Set(['asphalt', 'chipseal']);
  const S_PAV = new Set(['concrete', 'concrete:plates', 'concrete:lanes', 'paving_stones', 'sett', 'cobblestone', 'unhewn_cobblestone', 'paved', 'metal', 'bricks', 'brick']);
  const S_TER = new Set(['unpaved', 'compacted', 'fine_gravel', 'gravel', 'rock', 'pebblestone', 'dirt', 'earth', 'ground', 'sand', 'clay', 'laterite', 'soil', 'grass_paver']);
  const S_CRI = new Set(['mud', 'grass', 'wood', 'woodchips', 'ice', 'snow', 'salt']);
  E.classify = function (tags, ed) {
    tags = tags || {}; ed = ed || {};
    const sf = String(tags.surface || '').split(';')[0].trim();
    const why = []; let cls, ver = false, fonte = '';
    if (S_ASF.has(sf)) { cls = 'asfalto'; ver = true; }
    else if (S_PAV.has(sf)) { cls = 'pavimentada'; ver = true; }
    else if (S_TER.has(sf)) { cls = 'terra'; ver = true; }
    else if (S_CRI.has(sf)) { cls = 'critico'; ver = true; why.push(sf === 'wood' ? 'Piso de madeira' : sf === 'mud' ? 'Trecho com lama' : 'Piso inadequado (' + sf + ')'); }
    else if (tags.tracktype) {
      const g = tags.tracktype; ver = true;
      if (g === 'grade1') cls = 'pavimentada';
      else if (g === 'grade4' || g === 'grade5') { cls = 'critico'; why.push('Estrada de terra precária'); }
      else cls = 'terra';
    }
    else if (tags.highway === 'track' || ed.use === 'track') { cls = 'terra'; fonte = 'tipo de via'; }
    else if (ed.unpaved || /dirt|gravel|path|impassable|compacted/.test(ed.surface || '')) { cls = 'terra'; fonte = 'motor de rotas'; }
    else cls = 'nv';
    if (/^(horrible|very_horrible|impassable)$/.test(tags.smoothness || '')) { cls = 'critico'; why.push('Via em condição crítica'); }
    if (tags.ford && tags.ford !== 'no') { cls = 'critico'; why.push('Travessia de rio sem ponte (vau)'); }
    return { cls, ver, why, fonte };
  };
  E.ROD_FED = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified']);
  const VICINAL = new Set(['tertiary', 'unclassified', 'residential', 'service_other', 'service']);

  /* ============ limites do veículo ============ */
  E.parseMeasure = function (raw, kind) {
    if (raw == null) return null;
    const s = String(raw).trim().toLowerCase().replace(',', '.');
    if (!s || /^(none|default|unsigned|no|below_default|unknown)$/.test(s)) return null;
    let m = s.match(/^(\d+(?:\.\d+)?)\s*'\s*(?:(\d+(?:\.\d+)?)\s*"?)?$/);
    if (m) return +m[1] * 0.3048 + +(m[2] || 0) * 0.0254;
    m = s.match(/^(\d+(?:\.\d+)?)\s*([a-z]*)/); if (!m) return null;
    let v = +m[1]; const u = m[2];
    if (kind === 'w') { if (u === 'kg') v /= 1000; else if (u === 'lbs' || u === 'lb') v *= 0.000453592; else if (u === 'st') v *= 0.907185; }
    else { if (u === 'cm') v /= 100; else if (u === 'mm') v /= 1000; else if (u === 'ft') v *= 0.3048; }
    return v > 0 ? v : null;
  };
  E.checkLimits = function (tags, v) {
    const out = []; if (!tags) return out;
    const pes = E.pesado(v);
    const W = k => E.parseMeasure(tags[k], 'w'), L = k => E.parseMeasure(tags[k], 'l');
    const lim = [
      ['peso', 'Limite de peso', Math.min(...[W('maxweight:hgv'), W('maxweight')].filter(Boolean)), +v.peso, 't'],
      ['eixo', 'Limite por eixo', W('maxaxleload'), +v.pesoEixo, 't'],
      ['altura', 'Altura máxima', Math.min(...[L('maxheight:physical'), L('maxheight')].filter(Boolean)), +v.altura, 'm'],
      ['largura', 'Largura máxima', Math.min(...[L('maxwidth:physical'), L('maxwidth')].filter(Boolean)), +v.largura, 'm'],
      ['comprimento', 'Comprimento máximo', L('maxlength'), +v.comprimento, 'm']
    ];
    for (const [tipo, nome, limite, valor, un] of lim) {
      if (!isFinite(limite) || !limite) continue;
      out.push({ tipo, nome, limite, valor: valor || null, un, viol: !!(valor && valor > limite + 0.001) });
    }
    if (pes && (tags.hgv === 'no' || (tags.access === 'no' && tags.hgv !== 'yes' && tags.hgv !== 'designated'))) out.push({ tipo: 'proibido', nome: 'Proibido para veículos pesados', viol: true });
    if (pes && tags.hgv === 'destination') out.push({ tipo: 'restricao', nome: 'Caminhões só para carga e descarga no local', viol: false });
    if (tags['hgv:conditional'] || tags['access:conditional']) out.push({ tipo: 'restricao', nome: 'Restrição de horário: ' + (tags['hgv:conditional'] || tags['access:conditional']), viol: false });
    return out;
  };

  /* ============ relevo, curvas, pontos de parada ============ */
  E.relief = async function (shape, cum) {
    const total = cum[cum.length - 1]; const step = Math.max(100, total / 1800);
    const pts = E.resample(shape, cum, step);
    const j = await E.valhalla('height', { shape: pts.map(x => ({ lat: x.p[0], lon: x.p[1] })), range: false }, 60000);
    const h = j && j.height; if (!h || h.length !== pts.length) return [];
    const win = Math.max(1, Math.round(400 / step)); const runs = [];
    for (let i = 0; i + win < pts.length; i++) {
      if (h[i] < -1000 || h[i + win] < -1000) continue;
      const g = (h[i + win] - h[i]) / (pts[i + win].along - pts[i].along) * 100;
      if (Math.abs(g) < 7) continue;
      const sig = Math.sign(g), last = runs[runs.length - 1];
      if (last && last.sig === sig && pts[i].along - last.fim < step * 2) { last.fim = pts[i + win].along; last.max = Math.max(last.max, Math.abs(g)); }
      else runs.push({ sig, ini: pts[i].along, fim: pts[i + win].along, max: Math.abs(g) });
    }
    return runs.map(r => ({ tipo: r.sig > 0 ? 'subida' : 'descida', along: r.ini, p: E.pointAt(shape, cum, r.ini), txt: (r.sig > 0 ? 'Subida íngreme' : 'Descida perigosa') + ' · até ' + Math.round(r.max) + '% · ' + Math.round((r.fim - r.ini) / 10) * 10 + ' m', sev: r.max >= 10 ? 'alto' : 'medio' }));
  };
  E.curves = function (shape, cum, man, speedAt) {
    const pts = E.resample(shape, cum, 20); const out = []; const mA = man.map(m => m.along);
    for (let i = 3; i < pts.length - 3; i++) {
      let d = Math.abs(E.bearing(pts[i].p, pts[i + 3].p) - E.bearing(pts[i - 3].p, pts[i].p)) % 360; if (d > 180) d = 360 - d;
      if (d < 70) continue;
      const al = pts[i].along;
      if ((speedAt(al) || 0) < 50) continue;
      if (mA.some(m => Math.abs(m - al) < 150)) continue;
      const last = out[out.length - 1];
      if (last && al - last.along < 500) { if (d > last.ang) { last.ang = d; } continue; }
      out.push({ along: al, p: pts[i].p, ang: d });
    }
    return out.slice(0, 60).map(c => ({ tipo: 'curva', along: c.along, p: c.p, txt: 'Curva fechada (' + Math.round(c.ang) + '°)', sev: c.ang > 110 ? 'alto' : 'medio' }));
  };
  E.pois = async function (shape, cum) {
    const total = cum[cum.length - 1]; const step = Math.max(2000, total / 180);
    const co = E.resample(shape, cum, step).map(x => x.p[0].toFixed(5) + ',' + x.p[1].toFixed(5)).join(',');
    const q = `[out:json][timeout:90];(nwr(around:500,${co})["amenity"="fuel"];nwr(around:400,${co})["amenity"~"^(restaurant|fast_food)$"];nwr(around:500,${co})["highway"~"^(rest_area|services)$"];nwr(around:500,${co})["amenity"="weighbridge"];nwr(around:500,${co})["amenity"="police"];node(around:300,${co})["barrier"="checkpoint"];node(around:250,${co})["barrier"="toll_booth"];node(around:200,${co})["hazard"];node(around:150,${co})["highway"="speed_camera"];);out center tags;`;
    const j = await E.overpass(q, 120000);
    const out = [];
    for (const el of (j.elements || [])) {
      const t = el.tags || {}; const p = el.type === 'node' ? [el.lat, el.lon] : el.center ? [el.center.lat, el.center.lon] : null; if (!p) continue;
      let tipo, raio = 400;
      if (t.amenity === 'fuel') tipo = 'combustivel';
      else if (t.amenity === 'restaurant' || t.amenity === 'fast_food') { tipo = 'restaurante'; raio = 250; }
      else if (t.highway === 'rest_area' || t.highway === 'services') tipo = 'parada';
      else if (t.amenity === 'weighbridge') tipo = 'pesagem';
      else if (t.amenity === 'police' || t.barrier === 'checkpoint') tipo = 'fiscalizacao';
      else if (t.barrier === 'toll_booth') { tipo = 'pedagio'; raio = 120; }
      else if (t.hazard) { tipo = 'perigo'; raio = 150; }
      else if (t.highway === 'speed_camera') { tipo = 'radar'; raio = 45; }
      else continue;
      const s = E.snap(shape, cum, p); if (s.d > raio) continue;
      const nome = t.name || t.brand || t.operator || '';
      if (tipo === 'radar') { const v = parseInt(t.maxspeed, 10); out.push({ tipo, p, along: s.along, d: s.d, vel: v > 0 ? v : null, fonte: 'OpenStreetMap', id: el.type + el.id }); continue; }
      out.push({ tipo, p, along: s.along, nome: tipo === 'fiscalizacao' && /prf|rodovi/i.test(nome + (t.operator || '')) ? (nome || 'Posto PRF') : nome, d: s.d, diesel: t['fuel:diesel'] === 'yes', caminhao: t.hgv === 'yes' || /caminhoneiro|truck/i.test(nome), horario: t.opening_hours || '', id: el.type + el.id });
    }
    /* radares de lista oficial (dados/radares.json): [lat, lon, vel, velPesado, rodovia, fonte, km, sentido C/D, tipo C/R] */
    try {
      const of = await E.radaresOficiais();
      if (of.length) {
        const [la0, lo0, la1, lo1] = bbox(shape, 0.01); const perto = [];
        for (const r of of) { if (r[0] < la0 || r[0] > la1 || r[1] < lo0 || r[1] > lo1) continue; const s = E.snap(shape, cum, [r[0], r[1]]); if (s.d <= 60) perto.push({ r, along: s.along, d: s.d }); }
        /* sentido da viagem em cada rodovia: o km cresce ou diminui ao longo da rota? */
        const sent = {}; const porRod = {};
        perto.forEach(x => { if (x.r[4] && x.r[6] != null) (porRod[x.r[4]] = porRod[x.r[4]] || []).push(x); });
        for (const rod in porRod) { const L = porRod[rod].sort((a, b) => a.along - b.along); let sobe = 0, desce = 0;
          for (let i = 1; i < L.length; i++) { const dk = L[i].r[6] - L[0].r[6], da = L[i].along - L[0].along; if (da < 300 || Math.abs(dk) < .3) continue; if (dk > 0) sobe++; else desce++; }
          if (sobe !== desce) sent[rod] = sobe > desce ? 'C' : 'D'; }
        for (const x of perto) { const r = x.r;
          if (r[7] && sent[r[4]] && r[7] !== sent[r[4]]) continue; /* radar da outra mão */
          if (out.some(o => o.tipo === 'radar' && Math.abs(o.along - x.along) < 150)) continue;
          out.push({ tipo: 'radar', p: [r[0], r[1]], along: x.along, d: x.d, vel: r[2] || null, velPesado: r[3] || null, rodovia: r[4] || '', km: r[6], lombada: r[8] === 'R', fonte: 'ANTT · ' + (r[5] || ''), sentidoConf: !r[7] || !!sent[r[4]], id: 'of' + r[0] + r[1] }); }
      }
    } catch (e) { /* sem lista oficial */ }
    out.sort((a, b) => a.along - b.along);
    return out;
  };
  let _radOf = null;
  E.radaresOficiais = function () {
    if (!_radOf) _radOf = fetch((E.BASE || '') + 'dados/radares.json').then(r => r.ok ? r.json() : []).then(j => Array.isArray(j) ? j : (j.radares || [])).catch(() => []);
    return _radOf;
  };
  /* postos e restaurantes perto de um ponto (tela principal) */
  E.nearby = async function (p, raio) {
    const r = raio || 5000;
    const q = `[out:json][timeout:30];(nwr(around:${r},${p[0]},${p[1]})["amenity"="fuel"];nwr(around:${r},${p[0]},${p[1]})["amenity"~"^(restaurant|fast_food)$"];nwr(around:${r},${p[0]},${p[1]})["highway"~"^(rest_area|services)$"];);out center tags 120;`;
    const j = await E.overpass(q, 40000);
    return (j.elements || []).map(el => {
      const t = el.tags || {}; const q2 = el.type === 'node' ? [el.lat, el.lon] : el.center ? [el.center.lat, el.center.lon] : null;
      if (!q2) return null;
      const tipo = t.amenity === 'fuel' ? 'combustivel' : (t.highway ? 'parada' : 'restaurante');
      return { tipo, p: q2, nome: t.name || t.brand || '', d: E.dist(p, q2), diesel: t['fuel:diesel'] === 'yes', horario: t.opening_hours || '', id: el.type + el.id };
    }).filter(Boolean).sort((a, b) => a.d - b.d);
  };

  /* ============ SNV do DNIT: situação oficial das rodovias federais ============
     Blocos de 1 grau em dados/snv/, gerados pela rotina ferramentas/snv_build.py.
     DUP duplicada · PAV pavimentada · EOD em obras de duplicação · EOP em obras de pavimentação · IMP/LEN terra */
  const SNV = { idx: undefined, cel: new Map() };
  async function snvIndice() {
    if (SNV.idx !== undefined) return SNV.idx;
    try { const r = await fetch('dados/snv/index.json', { cache: 'no-cache' }); SNV.idx = r.ok ? await r.json() : null; if (SNV.idx) SNV.idx._set = new Set(SNV.idx.blocos); }
    catch (e) { SNV.idx = null; }
    return SNV.idx;
  }
  function snvCelula(k) {
    if (!SNV.cel.has(k)) SNV.cel.set(k, fetch('dados/snv/' + k + '.json').then(r => r.ok ? r.json() : []).catch(() => []).then(segs => {
      const B = new Map(); // grade de 0,01 grau -> pedaços [x0,y0,x1,y1,sit,br]
      for (const [sit, br, , c] of segs) for (let i = 0; i + 3 < c.length; i += 2) {
        const pc = [c[i], c[i + 1], c[i + 2], c[i + 3], sit, br];
        const gx0 = Math.floor(Math.min(c[i], c[i + 2]) * 100), gx1 = Math.floor(Math.max(c[i], c[i + 2]) * 100);
        const gy0 = Math.floor(Math.min(c[i + 1], c[i + 3]) * 100), gy1 = Math.floor(Math.max(c[i + 1], c[i + 3]) * 100);
        for (let gx = gx0; gx <= gx1; gx++) for (let gy = gy0; gy <= gy1; gy++) { const g = gx + ':' + gy; if (!B.has(g)) B.set(g, []); B.get(g).push(pc); }
      }
      return B;
    }));
    return SNV.cel.get(k);
  }
  /* prepara a consulta para uma rota: baixa só os blocos por onde ela passa */
  E.snvPrep = async function (shape) {
    const idx = await snvIndice(); if (!idx) return null;
    const ks = new Set();
    for (let i = 0; i < shape.length; i += 3) { const la = Math.floor(shape[i][0]), lo = Math.floor(shape[i][1]); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = (la + a) + '_' + (lo + b); if (idx._set.has(k)) ks.add(k); } }
    const grades = await Promise.all([...ks].map(snvCelula));
    const fn = p => { // p = [lat, lon] -> {sit, br, d (m)} do trecho mais perto até 60 m
      const x = p[1], y = p[0], gx = Math.floor(x * 100), gy = Math.floor(y * 100), kx = 111320 * Math.cos(y * Math.PI / 180), ky = 110570;
      let best = null;
      for (const B of grades) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const l = B.get((gx + a) + ':' + (gy + b)); if (!l) continue;
        for (const [x0, y0, x1, y1, sit, br] of l) {
          const ax = (x1 - x0) * kx, ay = (y1 - y0) * ky, px = (x - x0) * kx, py = (y - y0) * ky, L = ax * ax + ay * ay;
          const t = L ? Math.max(0, Math.min(1, (px * ax + py * ay) / L)) : 0; const d = Math.hypot(px - t * ax, py - t * ay);
          if (d < 60 && (!best || d < best.d)) best = { sit, br, d };
        }
      }
      return best;
    };
    fn.versao = idx.versao; return fn;
  };
  /* situação do DNIT ao longo de um pedaço da rota (maioria das amostras) */
  function snvTrecho(snv, shape, cum, a, b) {
    const n = Math.max(1, Math.min(12, Math.round((b - a) / 400))); const cont = {}; let ach = 0, br = '';
    for (let i = 0; i < n; i++) { const r = snv(E.pointAt(shape, cum, a + (b - a) * (i + .5) / n)); if (r) { ach++; cont[r.sit] = (cont[r.sit] || 0) + 1; br = br || r.br; } }
    if (ach < n / 2) return null;
    let sit = null, m = 0; for (const k in cont) if (cont[k] > m) { m = cont[k]; sit = k; }
    return { sit, br };
  }

  /* primeira olhada, instantânea: só o traçado da rota + o DNIT (que está dentro do app), sem consultar servidores */
  function trechosSNV(shape, cum, total, snv, man) {
    const out = []; const passo = Math.max(500, Math.min(2000, total / 400));
    const rua = al => { let n = ''; for (const m of man) { if (m.along > al) break; if (m.street_names && m.street_names[0]) n = m.street_names[0]; } return n; };
    for (let a = 0; a < total; a += passo) {
      const b = Math.min(total, a + passo); const r = snv ? snv(E.pointAt(shape, cum, (a + b) / 2)) : null;
      const ed = { a, b, way: null, surface: '', rc: r ? 'trunk' : 'desconhecida', use: 'road', unpaved: false, bridge: false, tunnel: false, toll: false, names: r && r.br ? ['BR-' + r.br.replace(/^0+/, '')] : [rua(a)].filter(Boolean), speed: null, limite: null };
      const u = out[out.length - 1];
      if (u && u.rc === ed.rc && (u.names[0] || '') === (ed.names[0] || '') && u.b - u.a < 20000) u.b = b; else out.push(ed);
    }
    return { edges: out, falhas: 0, partes: 0, sintetico: true };
  }

  /* ============ análise completa de uma rota ============ */
  E.analyze = async function (trip, v, opts, progress) {
    opts = opts || {}; const P = (t, f) => progress && progress(t, f);
    const leg = trip.legs[0];
    const shape = E.decode(leg.shape), cum = E.cumulative(shape), total = cum[cum.length - 1] || 1;
    const man = (leg.maneuvers || []).map(m => Object.assign({}, m, { along: cum[Math.min(m.begin_shape_index, cum.length - 1)] }));
    const notes = [];
    const snv = opts.snv !== undefined ? opts.snv : await E.snvPrep(shape).catch(() => null);

    P('Lendo cada trecho da estrada', 0.05);
    let tr = opts.tr || { edges: [], falhas: 1, partes: 1 };
    if (!opts.tr && opts.semTrace) tr = trechosSNV(shape, cum, total, snv, man);
    else if (!opts.tr) { try { tr = await traceEdges(shape, cum, v, f => P('Lendo cada trecho da estrada', 0.05 + f * 0.8)); } catch (e) { /* segue sem trechos */ } }
    if (tr.falhas && !tr.sintetico) notes.push('Parte do trajeto não pôde ser lida pelo servidor de rotas: esse pedaço aparece como "sem dados".');

    P('Conferindo pavimento e restrições no OpenStreetMap', 0.45);
    const ids = [...new Set(tr.edges.map(e => e.way).filter(Boolean))];
    const etapa = opts.etapa || 'completa'; // 'rapida': só o motor de rotas; 'completa': tudo
    let tg, pois = opts.pois || null, relevo = opts.relevo || null;
    if (opts.tags) tg = { map: opts.tags, ok: opts.tagsOk !== false };
    else if (etapa === 'rapida') tg = { map: new Map(), ok: false };
    else {
      const extrasP = opts.rapido ? Promise.resolve([null, null]) : Promise.all([E.pois(shape, cum).catch(() => null), E.relief(shape, cum).catch(() => null)]);
      tg = await wayTags(ids, f => P('Conferindo pavimento e restrições no OpenStreetMap', 0.45 + f * 0.35));
      P('Procurando postos, pedágios, relevo e curvas', 0.85);
      [pois, relevo] = await extrasP;
    }
    if (etapa !== 'rapida' && !tg.ok) notes.push('O OpenStreetMap não respondeu para todos os trechos: parte do pavimento ficou "sem dados".');
    if (etapa !== 'rapida' && !opts.rapido && !pois && opts.extrasFeitos) notes.push('Postos, pedágios e pontos de parada não puderam ser consultados agora.');
    if (etapa !== 'rapida' && !opts.rapido && !relevo && opts.extrasFeitos) notes.push('Relevo (subidas e descidas) indisponível agora.');

    const km = { asfalto: 0, pavimentada: 0, terra: 0, critico: 0, nv: 0 };
    let nvVicinal = 0, terraVicinal = 0, vicinal = 0, pedagioTrechos = 0, prevToll = false;
    const segs = [], alerts = [], viol = [], limites = {}, roads = new Map(), limitesVel = [];
    let coberto = 0, dupKm = 0, dnitKm = 0, obraAvis = 0, obraDup = 0;
    for (const ed of tr.edges) {
      const len = ed.b - ed.a; coberto += len;
      const tags = tg.map.get(ed.way);
      const c = E.classify(tags, ed);
      /* dado oficial do DNIT para rodovia federal: corrige pavimento desatualizado no OpenStreetMap */
      const sv = snv && E.ROD_FED.has(ed.rc) ? snvTrecho(snv, shape, cum, ed.a, ed.b) : null;
      if (sv) {
        if ((sv.sit === 'PAV' || sv.sit === 'DUP' || sv.sit === 'EOD') && c.cls !== 'critico') { c.cls = 'asfalto'; c.ver = true; c.fonte = 'DNIT'; }
        else if ((sv.sit === 'LEN' || sv.sit === 'IMP' || sv.sit === 'EOP') && c.cls !== 'asfalto' && c.cls !== 'pavimentada') { c.cls = 'terra'; c.ver = true; c.fonte = 'DNIT'; }
        if (sv.sit === 'DUP') dupKm += len;
        if (sv.sit === 'EOP' && !obraAvis) { obraAvis = 1; alerts.push({ tipo: 'obra', along: ed.a, p: E.pointAt(shape, cum, ed.a), sev: 'medio', txt: 'Em obras de pavimentação (DNIT)' + (sv.br ? ' · BR-' + sv.br : '') }); }
        if (sv.sit === 'EOD' && !obraDup) { obraDup = 1; alerts.push({ tipo: 'obra', along: ed.a, p: E.pointAt(shape, cum, ed.a), sev: 'info', txt: 'Em obras de duplicação (DNIT)' + (sv.br ? ' · BR-' + sv.br : '') }); }
        dnitKm += len;
      }
      const lim = E.checkLimits(tags, v);
      const nome = (tags && (tags.ref || tags.name)) || ed.names[0] || '';
      if (lim.some(l => l.viol)) c.cls = 'critico';
      km[c.cls] += len;
      const vic = VICINAL.has(ed.rc); if (vic) { vicinal += len; if (c.cls === 'nv') nvVicinal += len; if (c.cls === 'terra') terraVicinal += len; }
      const last = segs[segs.length - 1];
      if (last && last.cls === c.cls && ed.a - last.b < 5) last.b = ed.b; else segs.push({ a: ed.a, b: ed.b, cls: c.cls, ver: c.ver });
      if (nome) roads.set(nome, (roads.get(nome) || 0) + len);
      const at = ed.a, p = E.pointAt(shape, cum, at);
      for (const l of lim) {
        const k = l.tipo; if (l.limite && (!limites[k] || l.limite < limites[k].limite)) limites[k] = Object.assign({ via: nome, along: at }, l);
        const it = Object.assign({ along: at, p, via: nome }, l);
        if (l.viol) viol.push(it);
        alerts.push({ tipo: l.tipo === 'restricao' ? 'restricao' : l.tipo, along: at, p, sev: l.viol ? 'alto' : 'medio', txt: l.nome + (l.limite ? ': ' + fmtN(l.limite) + ' ' + l.un : '') + (l.viol ? ' — seu veículo: ' + fmtN(l.valor) + ' ' + l.un : '') + (nome ? ' · ' + nome : '') });
      }
      c.why.forEach(w => alerts.push({ tipo: 'critico', along: at, p, sev: 'alto', txt: w + (nome ? ' · ' + nome : '') }));
      if (ed.bridge || (tags && tags.bridge && tags.bridge !== 'no')) {
        const mw = tags && E.parseMeasure(tags['maxweight:hgv'] || tags.maxweight, 'w');
        const larg = tags && E.parseMeasure(tags.width || tags.maxwidth, 'l');
        const estreita = (larg && larg < 6) || (tags && tags.lanes === '1');
        const madeira = tags && (tags.surface === 'wood' || /wood|timber/.test(tags['bridge:material'] || tags.material || ''));
        if (mw || estreita || madeira || c.cls !== 'asfalto' && c.cls !== 'pavimentada' && c.cls !== 'nv') {
          alerts.push({ tipo: estreita ? 'ponte_estreita' : 'ponte', along: at, p, sev: madeira || (mw && v.peso > mw) ? 'alto' : 'medio', txt: (madeira ? 'Ponte de madeira' : estreita ? 'Ponte estreita' : 'Ponte') + (mw ? ' · limite ' + fmtN(mw) + ' t' : ' · sem limite de peso informado') + (larg ? ' · largura ' + fmtN(larg) + ' m' : '') + (nome ? ' · ' + nome : '') });
        }
      }
      if (ed.use === 'ferry') alerts.push({ tipo: 'balsa', along: at, p, sev: 'medio', txt: 'Travessia de balsa' + (nome ? ' · ' + nome : '') });
      if (tags && /^(bad|very_bad)$/.test(tags.smoothness || '')) alerts.push({ tipo: 'buraco', along: at, p, sev: 'medio', txt: 'Pavimento ruim / buracos' + (nome ? ' · ' + nome : '') });
      if (ed.toll && !prevToll) pedagioTrechos++;
      prevToll = ed.toll;
      if (ed.limite) limitesVel.push({ a: ed.a, b: ed.b, v: ed.limite });
    }
    km.nv += Math.max(0, total - coberto);
    segs.forEach(s => { if ((s.cls === 'terra' || s.cls === 'critico') && s.b - s.a > 150) alerts.push({ tipo: s.cls === 'terra' ? 'terra' : 'critico', along: s.a, p: E.pointAt(shape, cum, s.a), sev: s.cls === 'critico' ? 'alto' : 'medio', txt: (s.cls === 'terra' ? 'Início de estrada sem pavimentação' : 'Trecho crítico') + ' · ' + fmtKm(s.b - s.a) }); });

    const speedAt = al => { let lo = 0, hi = tr.edges.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1, e = tr.edges[m]; if (al < e.a) hi = m - 1; else if (al > e.b) lo = m + 1; else return e.speed; } return null; };
    if (!opts.rapido) E.curves(shape, cum, man, speedAt).forEach(a => alerts.push(a));
    (relevo || []).forEach(a => alerts.push(a));
    const paradas = [];
    const limAt = al => { if (!tr || !tr.edges) return null; for (const e of tr.edges) if (al >= e.a && al <= e.b) return e.limite || null; return null; };
    (pois || []).forEach(pp => {
      if (pp.tipo === 'radar') { const pes = v && E.pesado && E.pesado(v); const vel = (pes && pp.velPesado) || pp.vel || limAt(pp.along); alerts.push({ tipo: 'radar', along: pp.along, p: pp.p, sev: 'medio', vel: vel || null, lombada: !!pp.lombada, txt: (pp.lombada ? 'Lombada eletrônica' : 'Radar') + (vel ? ' · ' + vel + ' km/h' : '') + (pp.rodovia ? ' · ' + pp.rodovia + (pp.km != null ? ' km ' + String(Math.round(pp.km * 10) / 10).replace('.', ',') : '') : '') }); return; }
      if (pp.tipo === 'pedagio' || pp.tipo === 'pesagem' || pp.tipo === 'fiscalizacao' || pp.tipo === 'perigo') alerts.push({ tipo: pp.tipo, along: pp.along, p: pp.p, sev: 'info', txt: { pedagio: 'Praça de pedágio', pesagem: 'Posto de pesagem', fiscalizacao: 'Fiscalização rodoviária', perigo: 'Ponto de perigo' }[pp.tipo] + (pp.nome ? ' · ' + pp.nome : '') });
      else paradas.push(pp);
    });

    /* ocorrências da comunidade perto da rota */
    const ocorr = []; let bloqueio = 0;
    if (opts.reports && opts.reports.length) {
      const [la0, lo0, la1, lo1] = bbox(shape, 0.02);
      for (const r of opts.reports) {
        if (r.lat < la0 || r.lat > la1 || r.lon < lo0 || r.lon > lo1) continue;
        const s = E.snap(shape, cum, [r.lat, r.lon]); if (s.d > 150) continue;
        ocorr.push(Object.assign({ along: s.along }, r));
        if (r.tipo === 'interditada' || r.tipo === 'alagamento' || r.tipo === 'atolamento' || r.tipo === 'ponte') bloqueio++;
        alerts.push({ tipo: 'rep_' + r.tipo, along: s.along, p: [r.lat, r.lon], sev: bloqueio ? 'alto' : 'medio', txt: (opts.reportName ? opts.reportName(r.tipo) : r.tipo) + ' (relato da comunidade)' + (r.descricao ? ' · ' + r.descricao : ''), rid: r.id });
      }
    }

    alerts.sort((a, b) => a.along - b.along);
    const ded = [];
    for (const a of alerts) { if (ded.some(d => d.tipo === a.tipo && Math.abs(d.along - a.along) < 300)) continue; ded.push(a); }

    const pavConf = km.asfalto + km.pavimentada;
    const toKm = o => { const r = {}; for (const k in o) r[k] = o[k] / 1000; return r; };
    return {
      trip, shape, cum, total, time: trip.summary.time, man, segs, km: toKm(km), alerts: ded, viol, limites, paradas, ocorrencias: ocorr, bloqueio,
      pctConfirmado: pavConf / total, vicinalKm: vicinal / 1000, nvVicinalKm: nvVicinal / 1000, terraVicinalKm: terraVicinal / 1000,
      radares: alerts.filter(x => x.tipo === 'radar' || x.tipo === 'rep_radar').length, radaresConsultado: !!pois,
      pedagio: { tem: !!trip.summary.has_toll || pedagioTrechos > 0, pracas: (pois || []).filter(x => x.tipo === 'pedagio').length, consultado: !!pois },
      balsa: !!trip.summary.has_ferry, limitesVel, duplicadaKm: dupKm / 1000, dnitKm: dnitKm / 1000, snvVersao: snv ? snv.versao : null, _snv: snv,
      vias: [...roads.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]),
      notes, dadosOSM: tg.ok, _tr: tr, _ids: ids, _pois: pois, _relevo: relevo, carregando: etapa === 'rapida' || !!opts.carregando
    };
  };
  function bbox(shape, pad) { let a = 90, b = 180, c = -90, d = -180; for (const p of shape) { if (p[0] < a) a = p[0]; if (p[0] > c) c = p[0]; if (p[1] < b) b = p[1]; if (p[1] > d) d = p[1]; } return [a - pad, b - pad, c + pad, d + pad]; }
  function fmtN(x) { return (+x).toLocaleString('pt-BR', { maximumFractionDigits: 2 }); }
  function fmtKm(m) { return m < 1000 ? Math.round(m) + ' m' : (m / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' km'; }

  /* pontuação de segurança: menor é melhor */
  E.score = function (a, prefs) {
    const k = a.km;
    let s = a.time / 60 + k.terra * 4 + k.critico * 60 + k.nv * 0.3 + a.nvVicinalKm * 1.5 + a.bloqueio * 500;
    if (prefs.priorizarAsfalto) s += k.nv * 0.8 + k.terra * 6;
    if (prefs.evitarVicinais) s += a.vicinalKm * 3;
    if (prefs.evitarCriticas) s += k.critico * 200;
    if (a.viol.length) s += 1e6;
    return s;
  };

  /* ============ as três rotas ============ */
  E.planejar = async function (o, d, v, prefs, reports, progress, extra) {
    extra = extra || {}; const P = (t, f) => progress && progress(t, f);
    const semTerra = !!(prefs.evitarTerra || prefs.evitarSemPav);
    P('Calculando rotas para o seu veículo', 0.02);
    /* mais alternativas: o motor de rotas devolve até 2 caminhos extras por pedido; se o anti-terra estiver ligado,
       pede também um caminho livre, que aparece marcado em amarelo quando tiver terra */
    const pedidos = extra.so ? [[extra.so, semTerra, 0]] : [['rapida', semTerra, 2], ['curta', semTerra, 0], ['segura', true, 2]].concat(semTerra ? [['rapida', false, 1]] : []);
    let erros = [];
    const res = await Promise.all(pedidos.map(([m, st, alt]) => E.route(o, d, v, m, st, alt).catch(e => { erros.push(e); return null; })));
    let semAlternativa = false;
    // se pediu para evitar terra e não existe caminho, tenta sem a restrição e avisa
    for (let i = 0; i < res.length; i++) if (!res[i] && pedidos[i][1]) {
      try { res[i] = await E.route(o, d, v, pedidos[i][0], false, pedidos[i][2]); semAlternativa = true; } catch (e) { erros.push(e); }
    }
    const cands = []; res.forEach(r => r && cands.push(...r));
    if (!cands.length) { const e = new Error(E.erroAmigavel(erros[0])); e.code = erros[0] && erros[0].code; throw e; }
    const uniq = [];
    for (const c of cands) { const s = c.trip.summary; const u = uniq.find(x => Math.abs(x.trip.summary.length - s.length) < 0.2 && Math.abs(x.trip.summary.time - s.time) < 45); if (u) { u.modos.add(c.modo); continue; } c.modos = new Set([c.modo]); uniq.push(c); }
    const lista = uniq.slice(0, 5);
    P('Lendo o pavimento das rotas', 0.3);
    let feitas = 0;
    const an = await Promise.all(lista.map(async c => {
      const a = await E.analyze(c.trip, v, { reports, rapido: extra.rapido, reportName: extra.reportName, etapa: 'rapida', semTrace: true });
      a.modos = c.modos; a.semTerraPedido = c.semTerra; P('Lendo o pavimento das rotas', 0.3 + 0.7 * (++feitas / lista.length)); return a;
    }));
    const pl = montar(an, prefs, extra, semTerra, semAlternativa);
    pl._ctx = { v, prefs, reports, extra, semTerra, semAlternativa, an };
    return pl;
  };
  function montar(an, prefs, extra, semTerra, semAlternativa) {
    const okRotas = an.filter(a => !a.viol.length);
    const rejeitadas = an.filter(a => a.viol.length);
    /* com o anti-terra ligado, rápida/curta/segura saem das rotas sem terra; a com terra só aparece como alternativa */
    const limpas = okRotas.filter(a => a.km.terra + a.km.critico < 0.05);
    const base = semTerra && limpas.length ? limpas : okRotas;
    const pick = (fn) => base.slice().sort(fn)[0] || null;
    const rapida = pick((a, b) => a.time - b.time);
    const curta = pick((a, b) => a.total - b.total);
    const segura = pick((a, b) => E.score(a, prefs) - E.score(b, prefs));
    const out = [];
    const add = (a, modo) => { if (!a) return; out.push({ modo, a }); };
    if (extra.so) add(segura, extra.so); else { add(rapida, 'rapida'); add(curta, 'curta'); add(segura, 'segura'); }
    if (!extra.so) okRotas.filter(a => !out.some(o => o.a === a)).sort((x, y) => x.time - y.time).slice(0, 3).forEach(a => add(a, 'alternativa'));
    const terraTodas = okRotas.length && okRotas.every(a => a.km.terra + a.km.critico > 0.05);
    return { opcoes: out, rejeitadas, semAlternativa: semAlternativa || (semTerra && terraTodas), prefs };
  }
  /* segunda etapa, sem travar a tela: pavimento e limites do OpenStreetMap, depois postos e relevo */
  E.enriquecer = async function (pl, onUpdate) {
    const cx = pl._ctx; if (!cx) return;
    const { v, prefs, reports, extra, semTerra, semAlternativa } = cx; let an = cx.an;
    const refazer = async (fn) => { an = await Promise.all(an.map(fn)); const np = montar(an, prefs, extra, semTerra, semAlternativa); np._ctx = Object.assign({}, cx, { an }); onUpdate(np); return np; };
    /* 1) leitura trecho a trecho no motor de rotas (pavimento das vias que não são BR), rota por rota */
    const trs = []; await pool(an, 2, async (a, i) => { trs[i] = await traceEdges(a.shape, a.cum, v).catch(() => null); });
    await refazer((a, i) => E.analyze(a.trip, v, { reports, reportName: extra.reportName, tr: trs[i] || a._tr, snv: a._snv, tags: new Map(), tagsOk: false, carregando: true }).then(b => Object.assign(b, { modos: a.modos, semTerraPedido: a.semTerraPedido })));
    /* 2) pavimento e limites no OpenStreetMap */
    const ids = [...new Set(an.flatMap(a => a._ids))];
    const tg = ids.length ? await wayTags(ids, null, 30000) : { map: new Map(), ok: true };
    await refazer(a => E.analyze(a.trip, v, { reports, reportName: extra.reportName, tr: a._tr, snv: a._snv, tags: tg.map, tagsOk: tg.ok, carregando: !extra.rapido }).then(b => Object.assign(b, { modos: a.modos, semTerraPedido: a.semTerraPedido, _tagMap: tg.map, _tagOk: tg.ok })));
    if (extra.rapido) return;
    const relevos = Promise.all(an.map(a => E.relief(a.shape, a.cum).catch(() => null)));
    const poisL = []; await pool(an, 1, async (a, i) => { poisL[i] = await E.pois(a.shape, a.cum).catch(() => null); });
    const rl = await relevos; const extras = an.map((a, i) => [poisL[i], rl[i]]);
    await refazer((a, i) => E.analyze(a.trip, v, { reports, reportName: extra.reportName, tr: a._tr, snv: a._snv, tags: a._tagMap, tagsOk: a._tagOk, pois: extras[i][0], relevo: extras[i][1], extrasFeitos: true }).then(b => Object.assign(b, { modos: a.modos, semTerraPedido: a.semTerraPedido, _tagMap: a._tagMap, _tagOk: a._tagOk })));
  };

  /* ============ endereços ============ */
  E.geocode = async function (q, perto) {
    const m = q.trim().match(/^(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)$/);
    if (m) return [{ nome: 'Coordenada ' + m[1] + ', ' + m[2], det: '', p: [+m[1], +m[2]] }];
    /* 1º Photon (feito para buscar enquanto digita, dados do OpenStreetMap); se falhar, Nominatim */
    try {
      let u = (C().PHOTON_URL || 'https://photon.komoot.io') + '/api/?limit=8&lang=default&bbox=-74.1,-33.8,-34.7,5.3&q=' + encodeURIComponent(q);
      if (perto) u += `&lat=${perto[0]}&lon=${perto[1]}&location_bias_scale=0.3&zoom=9`;
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 6000);
      const r = await fetch(u, { signal: ctl.signal }); clearTimeout(to);
      if (r.ok) {
        const j = await r.json(); const vistos = new Set();
        const out = (j.features || []).filter(f => (f.properties.countrycode || '').toUpperCase() === 'BR').map(f => {
          const a = f.properties, c = f.geometry.coordinates; const cid = a.city || a.county || a.district || '';
          const rua = a.street ? a.street + (a.housenumber ? ', ' + a.housenumber : '') : '';
          const nome = a.name || rua || cid || a.state || '';
          const det = [a.name && rua ? rua : '', a.name || rua ? a.district || a.locality || '' : '', cid !== nome ? cid : '', a.state].filter(Boolean).filter((x, i, l) => l.indexOf(x) === i).join(' · ');
          return { nome, det, p: [c[1], c[0]] };
        }).filter(x => { const k = x.nome + '|' + x.det; if (!x.nome || vistos.has(k)) return false; vistos.add(k); return true; });
        if (out.length) return out.slice(0, 7);
      }
    } catch (e) { /* tenta o Nominatim */ }
    let url = C().NOMINATIM_URL + '/search?format=jsonv2&addressdetails=1&limit=7&countrycodes=br&accept-language=pt-BR&q=' + encodeURIComponent(q);
    if (perto) url += `&viewbox=${perto[1] - 3},${perto[0] + 3},${perto[1] + 3},${perto[0] - 3}`;
    const r = await fetch(url); if (!r.ok) throw new Error('busca');
    const j = await r.json();
    return j.map(x => { const ad = x.address || {}; const cid = ad.city || ad.town || ad.village || ad.municipality || ''; return { nome: x.name || x.display_name.split(',')[0], det: [ad.road, cid, ad.state].filter(Boolean).filter((s, i, a) => a.indexOf(s) === i).join(' · ') || x.display_name, p: [+x.lat, +x.lon], uf: ad.state || '', cidade: cid }; });
  };
  E.reverse = async function (p) {
    const r = await fetch(`${C().NOMINATIM_URL}/reverse?format=jsonv2&zoom=10&accept-language=pt-BR&lat=${p[0]}&lon=${p[1]}`);
    if (!r.ok) return null; const j = await r.json(); const ad = j.address || {};
    return { cidade: ad.city || ad.town || ad.village || ad.municipality || '', uf: ad.state || '' };
  };

  root.XREngine = E;
  if (typeof module !== 'undefined') module.exports = E;
})(typeof window !== 'undefined' ? window : globalThis);
