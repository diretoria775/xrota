/* XROTA · aplicativo
   Navegação inteligente. Caminhos sem limites.
   Desenvolvimento · X DIGITAL · Inteligência Digital */
(function () {
  'use strict';
  const CFG = window.XR_CONFIG, E = window.XREngine;

  /* ================= utilidades ================= */
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = (x, d) => (+x).toLocaleString('pt-BR', { maximumFractionDigits: d == null ? 1 : d });
  const fKm = m => m < 1000 ? Math.max(0, Math.round(m / 10) * 10) + ' m' : nf(m / 1000, m < 20000 ? 1 : 0) + ' km';
  const fKmK = k => k < 1 ? Math.round(k * 1000) + ' m' : nf(k, k < 20 ? 1 : 0) + ' km';
  const fT = s => { const t = Math.round(s / 60); const h = Math.floor(t / 60), m = t % 60; return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`; };
  const fHora = s => new Date(Date.now() + s * 1000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const brl = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now() + '-' + Math.random().toString(16).slice(2));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('xr_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('xr_' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  const IC = {
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    gps: '<circle cx="12" cy="12" r="3.5"/><circle cx="12" cy="12" r="7.5"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    car: '<path d="M4 16v-4l2-5h12l2 5v4M3 16h18v3H3zM7 19v1.5M17 19v1.5"/><circle cx="7.5" cy="13.5" r="1"/><circle cx="16.5" cy="13.5" r="1"/>',
    moto: '<circle cx="5.5" cy="16.5" r="3.5"/><circle cx="18.5" cy="16.5" r="3.5"/><path d="M5.5 16.5l4-7h5l4 7M9.5 9.5L8 6H5M14.5 9.5L16 6h2.5"/>',
    truck: '<path d="M2 6h12v10H2zM14 9h4l3 3.5V16h-7z"/><circle cx="6" cy="17.5" r="2"/><circle cx="17" cy="17.5" r="2"/>',
    bus: '<rect x="4" y="3" width="16" height="15" rx="2"/><path d="M4 11h16M7 18v2.5M17 18v2.5"/><circle cx="8" cy="14.5" r="1"/><circle cx="16" cy="14.5" r="1"/>',
    tractor: '<circle cx="7" cy="16" r="4"/><circle cx="18" cy="17.5" r="2.5"/><path d="M7 12V5h6l2 7h4v3M11 5v7"/>',
    warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>', fuel: '<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M5.5 8h7M14 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-3-3"/>',
    food: '<path d="M7 3v8a2 2 0 0 0 2 2v8M11 3v8M7 7h4M16 21V3c2.5 1 4 4 4 7.5V13h-4"/>', legend: '<path d="M4 6h3M4 12h3M4 18h3M10 6h10M10 12h10M10 18h10"/>',
    dl: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
    hist: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', cog: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>', back: '<path d="M15 5l-7 7 7 7"/>', vol: '<path d="M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
    mute: '<path d="M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6"/>', route: '<circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', star: '<path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4 6.5 20.3l1-6.2L3 9.7l6.2-.9z"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>', compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    bridge: '<path d="M2 16h20M4 16v4M20 16v4M2 10c4 0 6 3 10 3s6-3 10-3M8 12.5V16M16 12.5V16"/>', curve: '<path d="M5 20c0-8 3-11 7-11s7-3 7-6"/><path d="M16 3h3v3"/>',
    up: '<path d="M3 19L21 7M21 7h-6M21 7v6"/>', down: '<path d="M3 7l18 12M21 19h-6M21 19v-6"/>', road: '<path d="M8 3L4 21M16 3l4 18M12 5v3M12 11v3M12 17v3"/>',
    block: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>', crash: '<path d="M12 2l2 6 6-2-3 5 5 3-6 1 1 6-5-4-5 4 1-6-6-1 5-3-3-5 6 2z"/>',
    radar: '<circle cx="12" cy="13" r="3.2"/><path d="M5 6.5h14v13H5zM8 3.5h8M9 6.5V3.5M15 6.5V3.5"/><circle cx="17" cy="9" r=".6"/>',
    cone: '<path d="M10 4h4l4.5 15h-13zM8 11h8M6.5 15.5h11M3 21h18"/>', shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
    water: '<path d="M2 15c2 0 2-1.5 4-1.5S8 15 10 15s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5M2 19c2 0 2-1.5 4-1.5S8 19 10 19s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5M12 3s-4 4.5-4 7a4 4 0 0 0 8 0c0-2.5-4-7-4-7z"/>',
    mud: '<path d="M3 18c3-3 5 1 8-2s5 1 10-3M6 13.5l1 1M11 11l1.5 1M16 9.5l1 1"/><circle cx="7" cy="7" r="2.5"/>', hole: '<ellipse cx="12" cy="14" rx="8" ry="4"/><path d="M8 13.5c1.5 1 6.5 1 8 0"/>',
    jam: '<rect x="3" y="9" width="8" height="6" rx="1.5"/><rect x="13" y="9" width="8" height="6" rx="1.5"/><path d="M5 15v2M9 15v2M15 15v2M19 15v2"/>',
    scale: '<path d="M12 3v18M5 21h14M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z"/>', toll: '<path d="M4 21V7l8-4 8 4v14M2 21h20M9 21v-6h6v6M4 11h16"/>',
    ferry: '<path d="M3 15l2 5h14l2-5zM6 15V9h12v6M12 4v5M2 21c2 0 2-1 5-1s3 1 5 1 3-1 5-1 3 1 5 1"/>', flag: '<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>',
    park: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M9.5 17V7h3.5a3 3 0 0 1 0 6H9.5"/>', offline: '<path d="M3 3l18 18M8.5 8.5A6 6 0 0 0 6 13a4 4 0 0 0 0 8h11M17.5 9.5A6 6 0 0 1 21 15a4 4 0 0 1-1 2.6M10 5.3A6 6 0 0 1 17.5 9.5"/>',
    speed: '<path d="M4 18a8 8 0 1 1 16 0M12 18l4-6"/>', refresh: '<path d="M20 11a8 8 0 0 0-14.5-4.5L3 9M3 4v5h5M4 13a8 8 0 0 0 14.5 4.5L21 15M21 20v-5h-5"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>'
  };
  const ic = (n, c) => `<svg class="ic${c ? ' ' + c : ''}" viewBox="0 0 24 24" aria-hidden="true">${IC[n] || ''}</svg>`;
  const LOGO = 'assets/x-logo.webp';
  const DEV = `<div class="dev"><img src="${LOGO}" alt=""><div><small>Desenvolvimento</small><b>X DIGITAL</b><i>Inteligência Digital</i></div></div>`;

  /* ================= cores e tipos ================= */
  const COR = { asfalto: '#22c55e', pavimentada: '#3b82f6', terra: '#facc15', critico: '#ff2a2a', nv: '#8b919c' };
  const PAV = { asfalto: 'Asfalto', pavimentada: 'Pavimentada (concreto, bloquete, paralelepípedo)', terra: 'Estrada de terra', critico: 'Crítico ou inadequado', nv: 'Sem dados de pavimento' };
  const PAVC = { asfalto: 'Asfalto', pavimentada: 'Pavimentada', terra: 'Terra', critico: 'Crítico', nv: 'Sem dados' };
  const MODOS = { rapida: 'Mais rápida', curta: 'Mais curta', segura: 'Mais segura', alternativa: 'Alternativa' };
  let RT = {
    acidente: { n: 'Acidente', h: 6, i: 'crash', c: '#ff2a2a' },
    buraco: { n: 'Buracos', h: 720, i: 'hole', c: '#f97316' },
    interditada: { n: 'Estrada interditada', h: 24, i: 'block', c: '#ff2a2a' },
    terra: { n: 'Estrada de terra', h: 8760, i: 'road', c: '#facc15' },
    atolamento: { n: 'Atolamento', h: 24, i: 'mud', c: '#b45309' },
    ponte: { n: 'Ponte danificada', h: 720, i: 'bridge', c: '#ff2a2a' },
    obra: { n: 'Obra na pista', h: 360, i: 'cone', c: '#f97316' },
    fiscalizacao: { n: 'Fiscalização', h: 4, i: 'shield', c: '#60a5fa' },
    radar: { n: 'Radar fixo', h: 8760, i: 'radar', c: '#f43f5e' },
    radar_movel: { n: 'Radar móvel', h: 3, i: 'radar', c: '#fb7185' },
    transito: { n: 'Trânsito intenso', h: 2, i: 'jam', c: '#e879f9' },
    alagamento: { n: 'Alagamento', h: 24, i: 'water', c: '#38bdf8' }
  };
  const AL = {
    peso: ['scale', 'Limite de peso'], eixo: ['scale', 'Limite por eixo'], altura: ['warn', 'Altura máxima'], largura: ['warn', 'Largura máxima'], comprimento: ['warn', 'Comprimento máximo'],
    proibido: ['block', 'Proibido para pesados'], restricao: ['warn', 'Restrição de circulação'], ponte: ['bridge', 'Ponte'], ponte_estreita: ['bridge', 'Ponte estreita'], curva: ['curve', 'Curva fechada'],
    subida: ['up', 'Subida íngreme'], descida: ['down', 'Descida perigosa'], buraco: ['hole', 'Buracos'], terra: ['road', 'Sem pavimentação'], critico: ['warn', 'Trecho crítico'], balsa: ['ferry', 'Balsa'],
    pedagio: ['toll', 'Pedágio'], pesagem: ['scale', 'Pesagem'], fiscalizacao: ['shield', 'Fiscalização'], perigo: ['warn', 'Perigo'], radar: ['radar', 'Radar']
  };
  const alIcon = t => t.startsWith('rep_') ? (RT[t.slice(4)] || {}).i || 'warn' : (AL[t] || ['warn'])[0];
  const catIcon = t => { const g = (E.CATEGORIAS[t] || {}).g; return g === 'Motos' ? 'moto' : t === 'onibus' ? 'bus' : g === 'Veículos especiais' ? 'tractor' : g === 'Veículos pesados' ? 'truck' : 'car'; };

  /* ================= estado ================= */
  const PREFS0 = { evitarTerra: true, priorizarAsfalto: true, evitarVicinais: false, evitarSemPav: false, evitarCriticas: true, voz: true, tema: 'escuro', alertaVel: true, tolVel: 5, distAlerta: 1000, preco: { diesel: 0, gasolina: 0, etanol: 0 } };
  const S = {
    map: null, style: null, vehicles: store.get('vehicles', []), vid: store.get('vid', null), prefs: Object.assign({}, PREFS0, store.get('prefs', {})),
    pos: null, acc: null, heading: null, speed: 0, follow: true, orig: null, dest: null, plano: null, sel: null, nav: null,
    reports: [], user: null, perfil: null, markers: { rep: [], al: [], poi: [], od: [] }, picking: false, online: navigator.onLine
  };
  const veic = () => S.vehicles.find(v => v.id === S.vid) || S.vehicles[0] || null;
  const savePrefs = () => store.set('prefs', S.prefs);

  /* ================= banco de dados (Supabase ou local) ================= */
  const DB = {
    sb: null, on: false,
    init() {
      if (CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY && window.supabase) {
        try { this.sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY); this.on = true; } catch (e) { this.on = false; }
      }
      if (!this.on) return;
      this.sb.auth.onAuthStateChange((ev, sess) => {
        S.user = sess ? sess.user : null;
        if (ev === 'PASSWORD_RECOVERY') abrirNovaSenha();
        if (S.user) { this.carregarPerfil(); this.syncVeiculos(); this.enviarFila(); }
        else S.perfil = null;
        renderTopo();
      });
      this.carregarTipos();
    },
    async carregarTipos() {
      try {
        const { data } = await this.sb.from('report_types').select('*').eq('ativo', true);
        if (data && data.length) { const n = {}; data.forEach(t => { n[t.id] = { n: t.nome, h: t.validade_horas, i: t.icone || (RT[t.id] || {}).i || 'warn', c: t.cor || (RT[t.id] || {}).c || '#ff2a2a' }; }); RT = n; }
        const { data: st } = await this.sb.from('app_settings').select('*');
        (st || []).forEach(x => { if (x.chave === 'aviso_global' && x.valor && x.valor.texto) toast(x.valor.texto, 6000); });
      } catch (e) { /* usa os tipos padrão */ }
    },
    async carregarPerfil() {
      const { data } = await this.sb.from('profiles').select('*').eq('id', S.user.id).maybeSingle();
      S.perfil = data; renderTopo();
      this.sb.from('profiles').update({ ultimo_acesso: new Date().toISOString() }).eq('id', S.user.id).then(() => { });
    },
    async ocorrencias() {
      if (!this.on) return store.get('reports', []).filter(r => new Date(r.expires_at) > new Date());
      try {
        const { data, error } = await this.sb.from('reports').select('id,tipo,lat,lon,descricao,confirmacoes,negacoes,created_at,expires_at,user_id').eq('status', 'ativo').gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(5000);
        if (error) throw error; store.set('reports_cache', data); return data;
      } catch (e) { return store.get('reports_cache', []).filter(r => new Date(r.expires_at) > new Date()); }
    },
    assinar(cb) { if (this.on) this.sb.channel('ocorrencias').on('postgres_changes', { event: '*', schema: 'public', table: 'reports' }, cb).subscribe(); },
    async reportar(r) {
      if (!this.on) { const x = Object.assign({ id: 'L' + Date.now(), local: true, confirmacoes: 0, negacoes: 0, created_at: new Date().toISOString(), expires_at: new Date(Date.now() + (RT[r.tipo].h || 24) * 3600e3).toISOString() }, r); const a = store.get('reports', []); a.unshift(x); store.set('reports', a); return x; }
      if (!S.user) throw new Error('login');
      if (!S.online) { const f = store.get('fila', []); f.push(r); store.set('fila', f); return null; }
      const { data, error } = await this.sb.from('reports').insert({ tipo: r.tipo, lat: r.lat, lon: r.lon, descricao: r.descricao || null }).select().single();
      if (error) throw error; return data;
    },
    async enviarFila() {
      if (!this.on || !S.user || !S.online) return; const f = store.get('fila', []); if (!f.length) return;
      store.set('fila', []); let n = 0;
      for (const r of f) { try { await this.sb.from('reports').insert({ tipo: r.tipo, lat: r.lat, lon: r.lon, descricao: r.descricao || null }); n++; } catch (e) { const g = store.get('fila', []); g.push(r); store.set('fila', g); } }
      if (n) toast(n + ' relato(s) guardado(s) sem internet foram enviados');
    },
    async votar(id, voto) {
      if (!this.on) { const a = store.get('reports', []); const r = a.find(x => x.id === id); if (r) { if (voto > 0) r.confirmacoes++; else { r.negacoes++; if (r.negacoes >= 1) r.expires_at = new Date().toISOString(); } store.set('reports', a); } return; }
      if (!S.user) throw new Error('login');
      const { error } = await this.sb.from('report_votes').upsert({ report_id: id, user_id: S.user.id, voto }); if (error) throw error;
    },
    async syncVeiculos() {
      if (!this.on || !S.user) return;
      try {
        const { data } = await this.sb.from('vehicles').select('*').order('created_at');
        const remotos = (data || []).map(fromDbV);
        const ids = new Set(remotos.map(v => v.id));
        for (const v of S.vehicles) if (!ids.has(v.id)) { await this.salvarVeiculo(v); remotos.push(v); }
        S.vehicles = remotos; store.set('vehicles', S.vehicles); if (!veic() && S.vehicles[0]) S.vid = S.vehicles[0].id; renderTopo();
      } catch (e) { /* mantém os locais */ }
    },
    async salvarVeiculo(v) { if (this.on && S.user) await this.sb.from('vehicles').upsert(toDbV(v)); },
    async apagarVeiculo(id) { if (this.on && S.user) await this.sb.from('vehicles').delete().eq('id', id); },
    async registrarViagem(t) {
      const h = store.get('viagens', []); h.unshift(t); store.set('viagens', h.slice(0, 200));
      if (this.on && S.user) try { await this.sb.from('trips').insert({ origem_nome: t.origem, destino_nome: t.destino, origem_lat: t.o[0], origem_lon: t.o[1], destino_lat: t.d[0], destino_lon: t.d[1], km_planejado: t.kmPlan, km_percorrido: t.kmFeito, duracao_s: t.dur, modo: t.modo, veiculo_tipo: t.vtipo, uf: t.uf, cidade: t.cidade, concluida: t.ok, iniciada_em: t.ini }); } catch (e) { /* fica no aparelho */ }
    },
    async viagens() {
      if (this.on && S.user) { const { data } = await this.sb.from('trips').select('*').order('iniciada_em', { ascending: false }).limit(100); if (data) return data.map(t => ({ origem: t.origem_nome, destino: t.destino_nome, kmFeito: t.km_percorrido, kmPlan: t.km_planejado, dur: t.duracao_s, ini: t.iniciada_em, ok: t.concluida, vtipo: t.veiculo_tipo })); }
      return store.get('viagens', []);
    }
  };
  function toDbV(v) { return { id: v.id, user_id: S.user.id, nome: v.nome, tipo: v.tipo, marca: v.marca || null, modelo: v.modelo || null, ano: v.ano || null, placa: v.placa || null, altura_m: v.altura, largura_m: v.largura, comprimento_m: v.comprimento, peso_t: v.peso, eixos: v.eixos, peso_eixo_t: v.pesoEixo || null, consumo_kml: v.kml || null, combustivel: v.comb || null, vel_max: v.velMax || null, carga_perigosa: !!v.perigosa, restricao: v.restricao || null, extra: v.prancha || null }; }
  function fromDbV(r) { return { id: r.id, nome: r.nome, tipo: r.tipo, marca: r.marca, modelo: r.modelo, ano: r.ano, placa: r.placa, altura: +r.altura_m, largura: +r.largura_m, comprimento: +r.comprimento_m, peso: +r.peso_t, eixos: r.eixos, pesoEixo: r.peso_eixo_t ? +r.peso_eixo_t : null, kml: r.consumo_kml ? +r.consumo_kml : null, comb: r.combustivel, velMax: r.vel_max, perigosa: r.carga_perigosa, restricao: r.restricao, prancha: r.extra }; }

  /* ================= mapa ================= */
  const MAPCACHE = 'xr-mapa-v1';
  async function cfetch(url, modo) {
    let c = null; try { c = await caches.open(MAPCACHE); } catch (e) { /* sem Cache API */ }
    if (modo !== 'rede' && c) { const hit = await c.match(url); if (hit) return hit; }
    try {
      const r = await fetch(url);
      if (r.ok && c) c.put(url, r.clone()).catch(() => { });
      return r;
    } catch (e) {
      if (c) { const hit = await c.match(url); if (hit) return hit; }
      throw e;
    }
  }
  const toX = u => u.replace(/^https:\/\//, 'xrc://');
  const fromX = u => u.replace(/^xrc:\/\//, 'https://');
  function registrarProtocolo() {
    maplibregl.addProtocol('xrc', async (params) => {
      const r = await cfetch(fromX(params.url));
      if (r.status === 204) return { data: params.type === 'json' ? {} : new ArrayBuffer(0) };
      if (!r.ok) { if (r.status === 404 || r.status === 204) return { data: params.type === 'json' ? {} : new ArrayBuffer(0) }; throw new Error('HTTP ' + r.status); }
      if (params.type === 'json') return { data: await r.json() };
      if (params.type === 'string') return { data: await r.text() };
      return { data: await r.arrayBuffer() };
    });
  }
  async function carregarEstilo() {
    for (const u of CFG.MAP_STYLES) {
      try {
        const st = await (await cfetch(u, 'rede')).json();
        for (const k in st.sources) {
          const src = st.sources[k];
          if (src.url) { const tj = await (await cfetch(src.url, 'rede')).json(); src.tiles = tj.tiles; src.minzoom = tj.minzoom; src.maxzoom = tj.maxzoom; if (tj.attribution && !src.attribution) src.attribution = tj.attribution; delete src.url; }
          if (src.tiles) src.tiles = src.tiles.map(toX);
        }
        if (st.glyphs) st.glyphs = toX(st.glyphs);
        if (typeof st.sprite === 'string') st.sprite = toX(st.sprite); else if (Array.isArray(st.sprite)) st.sprite.forEach(s => { s.url = toX(s.url); });
        return st;
      } catch (e) { /* tenta o próximo */ }
    }
    return { version: 8, sources: { osm: { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, attribution: '© OpenStreetMap' } }, layers: [{ id: 'osm', type: 'raster', source: 'osm' }] };
  }
  /* tema escuro gerado a partir do estilo claro */
  function parseCor(s) {
    if (typeof s !== 'string') return null; s = s.trim(); let m;
    if ((m = s.match(/^#([0-9a-f]{3,8})$/i))) { let h = m[1]; if (h.length <= 4) h = h.split('').map(x => x + x).join(''); return rgb2hsl(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1); }
    if ((m = s.match(/^rgba?\(([^)]+)\)$/i))) { const p = m[1].split(',').map(x => parseFloat(x)); return rgb2hsl(p[0], p[1], p[2], p[3] == null ? 1 : p[3]); }
    if ((m = s.match(/^hsla?\(([^)]+)\)$/i))) { const p = m[1].split(',').map(x => parseFloat(x)); return { h: p[0], s: p[1] / 100, l: p[2] / 100, a: p[3] == null ? 1 : p[3] }; }
    return null;
  }
  function rgb2hsl(r, g, b, a) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2; if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return { h, s, l, a }; }
  const hsl = c => `hsla(${Math.round(c.h)},${Math.round(c.s * 100)}%,${Math.round(c.l * 100)}%,${+c.a.toFixed(2)})`;
  /* tema escuro "realista": cores por tipo de área (mata, água, cidade, estrada), em tons suaves de azul-grafite */
  const NOITE = { fundo: '#202a3a', agua: '#163a5e', mata: '#1f3b30', campo: '#243633', cidade: '#28324a', industria: '#2a3142', predio: '#323d52', via: '#46526b', viaMaior: '#5a6782', rodovia: '#7d879f', casca: '#141b27', texto: '#c4cddb', textoFraco: '#919cb0', halo: '#141b27', limite: '#56627b' };
  function noturno(st) {
    const tr = (v, fn) => { if (typeof v === 'string') { const c = parseCor(v); return c ? fn(c) : v; } if (Array.isArray(v)) return v.map(x => tr(x, fn)); if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = tr(v[k], fn); return o; } return v; };
    const fixa = cor => c => { const d = parseCor(cor); return hsl({ h: d.h, s: d.s, l: d.l, a: c.a }); };
    const fillGen = c => hsl({ h: 220, s: .16 + c.s * .06, l: .12 + c.l * .06, a: c.a });
    const corArea = id => /water|ocean|river|lake|reservoir|bay/.test(id) ? NOITE.agua : /wood|forest|park|nature|wetland|scrub|grass|meadow|garden|cemetery|golf|pitch|farmland|landcover/.test(id) ? (/wood|forest|nature|wetland|scrub/.test(id) ? NOITE.mata : NOITE.campo)
      : /industrial|commercial|retail|railway|military|construction/.test(id) ? NOITE.industria : /building/.test(id) ? NOITE.predio : /residential|landuse|suburb|neighbourhood|urban/.test(id) ? NOITE.cidade : null;
    for (const ly of st.layers) {
      const p = ly.paint || (ly.paint = {}); const id = ly.id.toLowerCase(); const agua = /water|ocean|river|lake|waterway/.test(id);
      const rodovia = /motorway|trunk/.test(id), maior = /primary|secondary/.test(id), casca = /casing|outline/.test(id);
      for (const k in p) {
        if (k === 'background-color') p[k] = NOITE.fundo;
        else if (k === 'fill-color' || k === 'fill-extrusion-color') { const a = corArea(id); p[k] = a ? tr(p[k], fixa(a)) : tr(p[k], fillGen); }
        else if (k === 'fill-outline-color') p[k] = tr(p[k], fixa(NOITE.casca));
        else if (k === 'line-color') p[k] = tr(p[k], fixa(agua ? NOITE.agua : casca ? NOITE.casca : /boundary|admin/.test(id) ? NOITE.limite : /rail/.test(id) ? NOITE.via : rodovia ? NOITE.rodovia : maior ? NOITE.viaMaior : NOITE.via));
        else if (k === 'text-color') p[k] = tr(p[k], fixa(/place|city|town|country|state/.test(id) ? NOITE.texto : NOITE.textoFraco));
        else if (k === 'text-halo-color') p[k] = NOITE.halo;
      }
      if (ly.type === 'fill-extrusion') p['fill-extrusion-opacity'] = .75;
      if (ly.type === 'symbol' && /poi/.test(id)) p['icon-opacity'] = .75;
      if (ly.type === 'raster') p['raster-brightness-max'] = .35;
      if (ly.type === 'hillshade') { p['hillshade-shadow-color'] = '#000'; p['hillshade-highlight-color'] = 'rgba(255,255,255,.05)'; }
    }
    return st;
  }
  /* relevo (sombra das serras e vales), dados abertos de elevação do Mapzen/AWS, sem custo */
  const DEM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
  function comRelevo(st, escuro) {
    if (S.prefs.relevo === false || st.layers.some(l => l.type === 'hillshade')) return st;
    st.sources['xr-dem'] = { type: 'raster-dem', tiles: [toX(DEM)], tileSize: 256, maxzoom: 14, encoding: 'terrarium', attribution: 'Relevo © Mapzen' };
    const k = st.layers.findIndex(l => /road|highway|transport|bridge|tunnel|building|aeroway/.test(l.id)); const pos = k < 0 ? st.layers.length : k;
    st.layers.splice(pos, 0, { id: 'xr-relevo', type: 'hillshade', source: 'xr-dem', maxzoom: 16, paint: escuro
      ? { 'hillshade-exaggeration': .45, 'hillshade-shadow-color': 'rgba(0,0,0,.55)', 'hillshade-highlight-color': 'rgba(150,170,200,.08)', 'hillshade-accent-color': 'rgba(0,0,0,.25)', 'hillshade-illumination-anchor': 'viewport' }
      : { 'hillshade-exaggeration': .35, 'hillshade-shadow-color': 'rgba(60,50,40,.35)', 'hillshade-highlight-color': 'rgba(255,255,255,.35)', 'hillshade-accent-color': 'rgba(60,50,40,.15)', 'hillshade-illumination-anchor': 'viewport' } });
    return st;
  }
  /* satélite (foto real) com estradas e nomes por cima, no estilo "híbrido" */
  const SAT = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
  function satelite(st) {
    st.sources['xr-sat'] = { type: 'raster', tiles: [CFG.SAT_TILES || SAT], tileSize: 256, maxzoom: 17, attribution: 'Imagens © Esri, Maxar, Earthstar Geographics' };
    const manter = [];
    for (const ly of st.layers) {
      const id = ly.id.toLowerCase(), p = ly.paint || (ly.paint = {});
      if (ly.type === 'background' || ly.type === 'fill' || ly.type === 'fill-extrusion' || ly.type === 'hillshade' || ly.type === 'raster') continue;
      if (ly.type === 'line') {
        if (/water|river|ocean|landuse|landcover|park|building|aeroway/.test(id)) continue;
        const casca = /casing|outline/.test(id);
        if (/boundary|admin/.test(id)) { p['line-color'] = 'rgba(255,255,255,.55)'; }
        else if (casca) { p['line-color'] = 'rgba(0,0,0,.35)'; }
        else { p['line-color'] = /motorway|trunk/.test(id) ? '#ffd27a' : /primary|secondary/.test(id) ? '#fff3c4' : 'rgba(255,255,255,.75)'; p['line-opacity'] = .8; }
      }
      if (ly.type === 'symbol') { if ('text-color' in p || (ly.layout && ly.layout['text-field'])) { p['text-color'] = '#ffffff'; p['text-halo-color'] = 'rgba(0,0,0,.75)'; p['text-halo-width'] = 1.4; } }
      manter.push(ly);
    }
    st.layers = [{ id: 'xr-fundo', type: 'background', paint: { 'background-color': '#0d1117' } }, { id: 'xr-sat', type: 'raster', source: 'xr-sat', paint: { 'raster-fade-duration': 250, 'raster-saturation': -.05, 'raster-contrast': .05 } }].concat(manter);
    return st;
  }
  const montarEstilo = () => { const t = S.prefs.tema, b = JSON.parse(S.styleBase); if (t === 'satelite') return satelite(b); const escuro = t === 'escuro'; return comRelevo(escuro ? noturno(b) : b, escuro); };
  /* céu e neblina no horizonte quando o mapa está inclinado (3D) */
  function ceu() {
    const m = S.map; if (!m || !m.setSky) return; const escuro = S.prefs.tema !== 'claro';
    try { m.setSky(escuro ? { 'sky-color': '#0b1220', 'horizon-color': '#26344d', 'fog-color': '#1b2230', 'sky-horizon-blend': .6, 'horizon-fog-blend': .7, 'fog-ground-blend': .55, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 10, 1, 12, 0] }
      : { 'sky-color': '#9ec9f0', 'horizon-color': '#e6eef7', 'fog-color': '#eef2f6', 'sky-horizon-blend': .6, 'horizon-fog-blend': .7, 'fog-ground-blend': .55, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 10, 1, 12, 0] }); } catch (e) { /* versão sem céu */ }
  }
  async function iniciarMapa() {
    registrarProtocolo();
    const base = await carregarEstilo();
    S.styleBase = JSON.stringify(base);
    S.style = montarEstilo();
    const ult = store.get('ultimaPos', null);
    S.map = new maplibregl.Map({ container: 'map', style: S.style, center: ult ? [ult[1], ult[0]] : [CFG.START.lon, CFG.START.lat], zoom: ult ? 12 : CFG.START.zoom, attributionControl: { compact: true }, maxPitch: 65, antialias: true, fadeDuration: 250, renderWorldCopies: false });
    S.map.on('style.load', () => { camadasRodovias(); camadasRota(); ceu(); });
    /* na navegação, mexer no mapa pausa o acompanhamento; volta sozinho depois de 8 s parado */
    let voltaT = 0; const soltou = () => { clearTimeout(voltaT); voltaT = setTimeout(() => { if (S.nav && !S.follow) { S.follow = true; $('#btnRecentrar').hidden = true; navCamera(true); } }, 8000); };
    S.map.on('dragstart', () => { if (S.nav) { S.follow = false; $('#btnRecentrar').hidden = false; clearTimeout(voltaT); } });
    S.map.on('dragend', () => { if (S.nav) soltou(); });
    S.map.on('zoomstart', e => { if (S.nav && e.originalEvent) { S.follow = false; $('#btnRecentrar').hidden = false; clearTimeout(voltaT); } });
    S.map.on('zoomend', e => { if (S.nav && e.originalEvent) soltou(); });
    S.map.on('click', e => { if (S.picking) { S.picking = false; document.body.classList.remove('picking'); definirDestino({ nome: 'Ponto no mapa', det: e.lngLat.lat.toFixed(5) + ', ' + e.lngLat.lng.toFixed(5), p: [e.lngLat.lat, e.lngLat.lng] }); } });
  }
  function trocarTema() {
    S.style = montarEstilo();
    S.map.setStyle(S.style, { diff: false });
    document.documentElement.dataset.tema = S.prefs.tema;
  }
  const LARG = { normal: ['interpolate', ['linear'], ['zoom'], 5, 4, 10, 7, 15, 13], nav: ['interpolate', ['exponential', 1.6], ['zoom'], 8, 7, 13, 8, 15, 9, 16, 11, 17, 14, 18, 18, 19, 24] };
  const CASCA = { normal: ['interpolate', ['linear'], ['zoom'], 5, 7, 10, 11, 15, 19], nav: ['interpolate', ['exponential', 1.6], ['zoom'], 8, 10, 13, 11, 15, 13, 16, 15, 17, 18, 18, 23, 19, 30] };
  const COR_NAV = '#16c75a';
  function modoNav(on) {
    const m = S.map; if (!m || !m.getLayer('xr-base-l')) return;
    ['xr-base-l', 'xr-segs-l', 'xr-feito-l', 'xr-alt-l'].forEach(l => m.setPaintProperty(l, 'line-width', on ? LARG.nav : LARG.normal));
    m.setPaintProperty('xr-case', 'line-width', on ? CASCA.nav : CASCA.normal);
    /* navegando: a linha do caminho fica verde, com setas; trechos de terra e críticos continuam amarelo e vermelho por cima */
    m.setPaintProperty('xr-base-l', 'line-color', on ? COR_NAV : COR.nv);
    if (m.getLayer('xr-brilho')) { m.setPaintProperty('xr-brilho', 'line-color', on ? COR_NAV : COR.nv); m.setPaintProperty('xr-brilho', 'line-width', on ? ['interpolate', ['linear'], ['zoom'], 8, 18, 13, 22, 16, 28, 18, 40] : ['interpolate', ['linear'], ['zoom'], 5, 14, 10, 20, 15, 34]); }
    m.setFilter('xr-segs-l', on ? ['in', ['get', 'cls'], ['literal', ['terra', 'critico']]] : null);
    if (m.getLayer('xr-setas')) m.setLayoutProperty('xr-setas', 'icon-size', on ? ['interpolate', ['linear'], ['zoom'], 10, .5, 16, .7, 18, .9] : ['interpolate', ['linear'], ['zoom'], 5, .3, 12, .5, 16, .7]);
  }
  function imagemSeta(m) {
    if (m.hasImage('xr-seta')) return;
    const N = 64, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d');
    g.lineCap = 'round'; g.lineJoin = 'round';
    const seta = () => { g.beginPath(); g.moveTo(22, 14); g.lineTo(42, 32); g.lineTo(22, 50); g.stroke(); };
    g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 14; seta();
    g.strokeStyle = '#ffffff'; g.lineWidth = 8; seta();
    m.addImage('xr-seta', g.getImageData(0, 0, N, N), { pixelRatio: 2 });
  }
  /* cores por tipo de rodovia: federais (BR-), estaduais (PA-, MT-…) e vicinais de terra */
  const ROD = { federal: '#e4e8ef', estadual: '#5aa2e6', vicinal: '#a8753f' };
  const UFS = ['AC-', 'AL-', 'AP-', 'AM-', 'BA-', 'CE-', 'DF-', 'ES-', 'GO-', 'MA-', 'MT-', 'MS-', 'MG-', 'PA-', 'PB-', 'PR-', 'PE-', 'PI-', 'RJ-', 'RN-', 'RS-', 'RO-', 'RR-', 'SC-', 'SP-', 'SE-', 'TO-'];
  function camadasRodovias() {
    const m = S.map, st = m.getStyle(); if (!st || m.getLayer('xr-rod-fed')) return;
    const src = Object.keys(st.sources).find(k => st.sources[k].type === 'vector'); if (!src) return;
    const rotulo = (st.layers.find(l => l.type === 'symbol') || {}).id;
    const larg = (a, b) => ['interpolate', ['linear'], ['zoom'], 4, a, 8, b, 12, b * 2, 15, b * 3.5];
    const ref3 = ['slice', ['coalesce', ['get', 'ref'], ''], 0, 3];
    try {
      m.addLayer({ id: 'xr-rod-vic', type: 'line', source: src, 'source-layer': 'transportation', minzoom: 8, filter: ['all', ['==', ['geometry-type'], 'LineString'], ['any', ['==', ['get', 'class'], 'track'], ['all', ['match', ['get', 'class'], ['tertiary', 'minor'], true, false], ['==', ['get', 'surface'], 'unpaved']]]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ROD.vicinal, 'line-width': ['interpolate', ['linear'], ['zoom'], 8, .6, 12, 1.6, 15, 3.5], 'line-opacity': .8, 'line-blur': .4 } }, rotulo);
      m.addLayer({ id: 'xr-rod-est', type: 'line', source: src, 'source-layer': 'transportation_name', minzoom: 5, filter: ['match', ref3, UFS, true, false], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ROD.estadual, 'line-width': larg(.7, 1.6), 'line-opacity': .8, 'line-blur': .4 } }, rotulo);
      m.addLayer({ id: 'xr-rod-fed', type: 'line', source: src, 'source-layer': 'transportation_name', minzoom: 4, filter: ['==', ref3, 'BR-'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ROD.federal, 'line-width': larg(1, 2.2), 'line-opacity': .85, 'line-blur': .4 } }, rotulo);
    } catch (e) { console.warn('camadas de rodovias', e); }
  }
  /* desliza o marcador do carro até a nova posição (sem pulos entre um sinal de GPS e outro) */
  let mkAnim = 0;
  function moverMarcador(alvo, ms) {
    if (!userMk) return; const de = userMk._xr || alvo; const t0 = performance.now(); const id = ++mkAnim;
    const dist = Math.hypot(alvo[0] - de[0], alvo[1] - de[1]); if (dist > 0.02 || dist === 0) { userMk.setLngLat(alvo); userMk._xr = alvo; return; }
    const passo = now => { if (id !== mkAnim) return; const k = Math.min(1, (now - t0) / ms); const q = [de[0] + (alvo[0] - de[0]) * k, de[1] + (alvo[1] - de[1]) * k]; userMk.setLngLat(q); userMk._xr = q; if (k < 1) requestAnimationFrame(passo); };
    requestAnimationFrame(passo);
  }
  function camadasRota() {
    const m = S.map; const fc = { type: 'FeatureCollection', features: [] };
    ['xr-alt', 'xr-base', 'xr-segs', 'xr-feito'].forEach(id => { if (!m.getSource(id)) m.addSource(id, { type: 'geojson', data: fc }); });
    const add = l => { if (!m.getLayer(l.id)) m.addLayer(l); };
    add({ id: 'xr-alt-l', type: 'line', source: 'xr-alt', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#7c8aa3', 'line-width': LARG.normal, 'line-opacity': .7, 'line-blur': .5 } });
    add({ id: 'xr-brilho', type: 'line', source: 'xr-base', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': COR.nv, 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 14, 10, 20, 15, 34], 'line-blur': ['interpolate', ['linear'], ['zoom'], 5, 8, 15, 16], 'line-opacity': .28 } });
    add({ id: 'xr-case', type: 'line', source: 'xr-base', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#0a0f18', 'line-width': CASCA.normal, 'line-opacity': .9, 'line-blur': .6 } });
    add({ id: 'xr-base-l', type: 'line', source: 'xr-base', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': COR.nv, 'line-width': LARG.normal } });
    add({ id: 'xr-segs-l', type: 'line', source: 'xr-segs', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': LARG.normal } });
    imagemSeta(m);
    add({ id: 'xr-setas', type: 'symbol', source: 'xr-base', layout: { 'symbol-placement': 'line', 'symbol-spacing': ['interpolate', ['linear'], ['zoom'], 8, 90, 16, 120], 'icon-image': 'xr-seta', 'icon-size': ['interpolate', ['linear'], ['zoom'], 5, .3, 12, .5, 16, .7], 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'icon-rotation-alignment': 'map', 'icon-pitch-alignment': 'map' } });
    add({ id: 'xr-feito-l', type: 'line', source: 'xr-feito', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#3a3d44', 'line-width': LARG.normal } });
    if (!m._xrClick) { m._xrClick = 1; m.on('click', 'xr-alt-l', e => { if (S.nav || !S.plano) return; const x = anMap.get(e.features[0].properties.id); if (x) { selecionar(x); marcarCartao(); } }); }
    if (S.nav) modoNav(true);
    if (S.sel) desenharRota(S.sel.a, true);
  }
  const ll = p => [p[1], p[0]];
  function desenharRota(a, semZoom) {
    const m = S.map; if (!m || !m.getSource('xr-base')) return;
    m.getSource('xr-base').setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: a.shape.map(ll) } });
    m.getSource('xr-segs').setData({ type: 'FeatureCollection', features: a.segs.filter(s => s.cls !== 'nv').map(s => ({ type: 'Feature', properties: { c: COR[s.cls], cls: s.cls }, geometry: { type: 'LineString', coordinates: E.slice(a.shape, a.cum, s.a, s.b).map(ll) } })) });
    const outras = S.plano ? uniqAn(S.plano.opcoes).filter(x => x !== a) : [];
    m.getSource('xr-alt').setData({ type: 'FeatureCollection', features: (S.nav ? [] : outras).map(o => ({ type: 'Feature', properties: { id: o.__id }, geometry: { type: 'LineString', coordinates: o.shape.map(ll) } })) });
    m.getSource('xr-feito').setData({ type: 'FeatureCollection', features: [] });
    marcadoresAlerta(a); bolhas(a);
    if (!semZoom) { const b = new maplibregl.LngLatBounds(); (S.plano && !S.nav ? uniqAn(S.plano.opcoes) : [a]).forEach(x => x.shape.forEach(p => b.extend(ll(p)))); m.fitBounds(b, { padding: { top: 100, bottom: Math.min(($('#sheet').offsetHeight || 260) + 20, innerHeight * .6), left: 30, right: 80 }, duration: 700 }); }
  }
  function bolhas(a) {
    (S.markers.bub || []).forEach(x => x.remove()); S.markers.bub = [];
    if (S.nav || !S.plano) return; const ans = uniqAn(S.plano.opcoes);
    ans.forEach((o, i) => {
      const outros = ans.filter(x => x !== o); let p = o.shape[Math.floor(o.shape.length / 2)];
      for (const f of [.5, .4, .6, .3, .7, .2, .8]) { const q = E.pointAt(o.shape, o.cum, o.total * f); if (outros.every(x => E.snap(x.shape, x.cum, q).d > 400)) { p = q; break; } }
      const modos = S.plano.opcoes.filter(z => z.a === o).map(z => MODOS[z.modo]).join(' · ');
      const el = document.createElement('div'); el.className = 'mk bub' + (o === a ? ' on' : ''); el.innerHTML = `<b>${fT(o.time)}</b><small>${esc(modos)}</small>`;
      el.addEventListener('click', ev => { ev.stopPropagation(); selecionar(o); marcarCartao(); });
      S.markers.bub.push(new maplibregl.Marker({ element: el, anchor: ['bottom-right', 'bottom-left', 'top'][i % 3], offset: [[-4, -4], [4, -4], [0, 8]][i % 3] }).setLngLat(ll(p)).addTo(S.map));
    });
  }
  function limparRota() {
    (S.markers.bub || []).forEach(x => x.remove()); S.markers.bub = [];
    const m = S.map; if (!m || !m.getSource('xr-base')) return; const fc = { type: 'FeatureCollection', features: [] };
    ['xr-alt', 'xr-base', 'xr-segs', 'xr-feito'].forEach(id => m.getSource(id).setData(fc));
    S.markers.al.forEach(x => x.remove()); S.markers.al = [];
  }
  function marcador(p, html, cls, onClick) {
    const el = document.createElement('div'); el.className = 'mk ' + (cls || ''); el.innerHTML = html;
    if (onClick) el.addEventListener('click', ev => { ev.stopPropagation(); onClick(); });
    return new maplibregl.Marker({ element: el }).setLngLat(ll(p)).addTo(S.map);
  }
  function marcadoresAlerta(a) {
    S.markers.al.forEach(x => x.remove()); S.markers.al = [];
    a.alerts.filter(x => !x.tipo.startsWith('rep_')).slice(0, 150).forEach(x => S.markers.al.push(marcador(x.p, ic(alIcon(x.tipo)), 'al ' + (x.sev || ''), () => toast(x.txt + ' · km ' + nf(x.along / 1000, 1), 4500))));
    a.paradas.filter(p => p.tipo === 'combustivel').slice(0, 80).forEach(p => S.markers.al.push(marcador(p.p, ic('fuel'), 'poi', () => toast((p.nome || 'Posto de combustível') + (p.diesel ? ' · diesel' : '') + ' · km ' + nf(p.along / 1000, 0), 4000))));
  }

  /* ================= GPS ================= */
  let userMk = null, ultFix = null;
  function iniciarGPS() {
    if (!('geolocation' in navigator)) { toast('Este aparelho não tem GPS disponível no navegador'); return; }
    navigator.geolocation.watchPosition(onFix, err => { if (err.code === 1) toast('Permita o acesso à localização para usar o GPS', 5000); }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
  }
  function onFix(g) {
    const c = g.coords, p = [c.latitude, c.longitude], t = g.timestamp;
    let spd = c.speed != null && c.speed >= 0 ? c.speed * 3.6 : null;
    if (ultFix) {
      const d = E.dist(ultFix.p, p), dt = (t - ultFix.t) / 1000;
      if (spd == null && dt > 0 && dt < 10) spd = d / dt * 3.6;
      if (spd > 250) spd = null;
      if (d > 3) S.heading = c.heading != null && !isNaN(c.heading) && spd > 5 ? c.heading : E.bearing(ultFix.p, p);
      if (S.nav && d < 5000) S.nav.percorrido += d;
    }
    ultFix = { p, t };
    const primeiro = !S.pos;
    S.pos = p; S.acc = c.accuracy; S.speed = spd || 0;
    store.set('ultimaPos', p);
    if (!userMk && S.map) { const el = document.createElement('div'); el.className = 'me'; el.innerHTML = '<i></i><b></b><s><svg viewBox="0 0 48 48"><path d="M24 2 43 44 24 34 5 44Z" fill="#fff" stroke="#0a0f18" stroke-width="2.5" stroke-linejoin="round"/><path d="M24 10 36.5 38 24 31 11.5 38Z" fill="#2b7cff"/></svg></s>'; userMk = new maplibregl.Marker({ element: el, rotationAlignment: 'map', pitchAlignment: 'map' }).setLngLat(ll(p)).addTo(S.map); userMk._xr = ll(p); }
    if (userMk) { moverMarcador(ll(p), S.nav ? 950 : 600); if (S.heading != null) userMk.setRotation(S.heading); userMk.getElement().classList.toggle('dir', S.heading != null && S.speed > 3); }
    if (primeiro && !S.nav && !S.dest && S.map) S.map.flyTo({ center: ll(p), zoom: 14 });
    if (S.nav) navTick();
  }
  function centralizar() {
    if (!S.pos) { toast('Aguardando o sinal do GPS…'); return; }
    S.follow = true; $('#btnRecentrar').hidden = true;
    if (S.nav) navCamera(true); else S.map.flyTo({ center: ll(S.pos), zoom: Math.max(S.map.getZoom(), 15) });
  }

  /* ================= interface base ================= */
  function toast(t, ms) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), ms || 3000); }
  function modal(html, cls) { $('#mbox').className = 'mbox ' + (cls || ''); $('#mbox').innerHTML = `<button class="mx" data-a="fechar" aria-label="Fechar">${ic('x')}</button>` + html; $('#modal').hidden = false; }
  function fecharModal() { $('#modal').hidden = true; }
  function progresso(t, f) { const el = $('#prog'); if (t == null) { el.hidden = true; return; } el.hidden = false; el.innerHTML = `<div><b>${esc(t)}</b><i><span style="width:${Math.round((f || 0) * 100)}%"></span></i><small>Lendo o OpenStreetMap trecho por trecho. Viagens longas levam mais tempo.</small></div>`; }
  function say(t) {
    if (!S.prefs.voz || !t || !('speechSynthesis' in window)) return;
    try { const u = new SpeechSynthesisUtterance(t); u.lang = 'pt-BR'; const vz = speechSynthesis.getVoices().find(v => /pt[-_]BR/i.test(v.lang)); if (vz) u.voice = vz; speechSynthesis.speak(u); } catch (e) { /* sem voz */ }
  }

  function renderTopo() {
    const v = veic();
    $('#vchip').innerHTML = v ? `${ic(catIcon(v.tipo))}<span>${esc(v.nome)}</span>` : `${ic('plus')}<span>Cadastrar veículo</span>`;
    $('#btnConta').innerHTML = S.user ? `<span class="av">${esc(((S.perfil && S.perfil.nome) || S.user.email || '?').slice(0, 1).toUpperCase())}</span>` : ic('user');
  }
  function renderBusca() {
    S.tela = 'busca';
    const v = veic();
    $('#sheet').className = 'sheet';
    $('#sheet').innerHTML = `<div class="grab"></div>
      <div class="campos">
        <label class="fld"><span class="dot o"></span><input id="inOrig" autocomplete="off" placeholder="Minha localização (GPS)" value="${esc(S.orig ? S.orig.nome : '')}"><button class="ib sm" data-a="origGps" title="Usar minha localização">${ic('gps')}</button></label>
        <label class="fld"><span class="dot d"></span><input id="inDest" autocomplete="off" placeholder="Para onde você vai?" value="${esc(S.dest ? S.dest.nome : '')}"><button class="ib sm" data-a="pick" title="Escolher no mapa">${ic('pin')}</button></label>
      </div>
      <div id="sugg" class="sugg"></div>
      <div class="chips">
        <button class="chip ${S.prefs.evitarTerra ? 'on' : ''}" data-a="togPref" data-k="evitarTerra">${ic('road')}Evitar terra</button>
        <button class="chip ${S.prefs.priorizarAsfalto ? 'on' : ''}" data-a="togPref" data-k="priorizarAsfalto">${ic('check')}Priorizar asfalto</button>
        <button class="chip" data-a="prefs">${ic('cog')}Mais opções</button>
      </div>
      <button class="btn red xl" data-a="planejar">${ic('route')}Calcular rotas${v ? ' para ' + esc(v.nome) : ''}</button>
      <div class="rapidos"><button data-a="perto" data-k="combustivel">${ic('fuel')}Postos perto</button><button data-a="perto" data-k="restaurante">${ic('food')}Restaurantes e paradas</button><button data-a="salvas">${ic('offline')}Rotas salvas</button></div>
      ${DEV}`;
    ligarBusca();
  }
  let tBusca = null;
  function ligarBusca() {
    const hook = (id, alvo) => {
      const inp = $(id); if (!inp) return;
      inp.addEventListener('input', () => {
        clearTimeout(tBusca); const q = inp.value.trim();
        if (q.length < 3) { $('#sugg').innerHTML = ''; return; }
        tBusca = setTimeout(async () => {
          $('#sugg').innerHTML = '<div class="si muted">Buscando…</div>';
          try {
            const r = await E.geocode(q, S.pos);
            $('#sugg').innerHTML = r.length ? r.map((x, i) => `<button class="si" data-i="${i}">${ic('pin')}<span><b>${esc(x.nome)}</b><small>${esc(x.det)}</small></span></button>`).join('') : '<div class="si muted">Nada encontrado. Tente cidade + estado, ou cole uma coordenada (lat, lon).</div>';
            $('#sugg').querySelectorAll('.si[data-i]').forEach(b => b.onclick = () => { const x = r[+b.dataset.i]; $('#sugg').innerHTML = ''; if (alvo === 'd') definirDestino(x); else { S.orig = x; inp.value = x.nome; } });
          } catch (e) { $('#sugg').innerHTML = '<div class="si muted">Busca indisponível sem internet.</div>'; }
        }, 650);
      });
    };
    hook('#inDest', 'd'); hook('#inOrig', 'o');
  }
  function definirDestino(x) {
    S.dest = x; const i = $('#inDest'); if (i) i.value = x.nome;
    S.markers.od.forEach(m => m.remove()); S.markers.od = [marcador(x.p, ic('flag'), 'dest')];
    if (!S.nav) S.map.flyTo({ center: ll(x.p), zoom: 12 });
  }

  /* ================= veículos ================= */
  function grupos() { const g = {}; for (const k in E.CATEGORIAS) { const c = E.CATEGORIAS[k]; (g[c.g] = g[c.g] || []).push([k, c]); } return g; }
  function abrirVeiculos() {
    const lista = S.vehicles.map(v => `<div class="vrow ${v.id === S.vid ? 'on' : ''}"><button class="vsel" data-a="usarV" data-id="${v.id}">${ic(catIcon(v.tipo))}<span><b>${esc(v.nome)}</b><small>${esc((E.CATEGORIAS[v.tipo] || {}).n || '')} · ${nf(v.altura, 2)} m alt. · ${nf(v.largura, 2)} m larg. · ${nf(v.comprimento, 1)} m · ${nf(v.peso, 1)} t · ${v.eixos} eixos</small></span></button><button class="ib sm" data-a="editV" data-id="${v.id}" aria-label="Editar">${ic('edit')}</button></div>`).join('');
    modal(`<h2>Meus veículos</h2><p class="muted">A rota é calculada com as medidas do veículo escolhido.</p><div class="vlist">${lista || '<p class="muted">Nenhum veículo ainda.</p>'}</div><button class="btn red full" data-a="novoV">${ic('plus')}Cadastrar veículo</button>`);
  }
  function formVeiculo(v) {
    const novo = !v; v = v || { id: uid(), tipo: 'carro' };
    const g = grupos();
    modal(`<h2>${novo ? 'Novo veículo' : 'Editar veículo'}</h2>
    <form id="fV" class="f">
      <label>Tipo de veículo<select name="tipo">${Object.keys(g).map(gr => `<optgroup label="${gr}">${g[gr].map(([k, c]) => `<option value="${k}" ${v.tipo === k ? 'selected' : ''}>${c.n}</option>`).join('')}</optgroup>`).join('')}</select></label>
      <label>Apelido<input name="nome" required maxlength="40" value="${esc(v.nome || '')}" placeholder="Ex.: Scania da prancha"></label>
      <div class="row3"><label>Marca<input name="marca" value="${esc(v.marca || '')}"></label><label>Modelo<input name="modelo" value="${esc(v.modelo || '')}"></label><label>Ano<input name="ano" inputmode="numeric" maxlength="4" value="${esc(v.ano || '')}"></label></div>
      <label>Placa (opcional)<input name="placa" maxlength="8" value="${esc(v.placa || '')}"></label>
      <h3>Medidas e peso</h3>
      <div class="row3"><label>Altura (m)<input name="altura" type="number" step="0.01" min="0.5" max="10" required value="${v.altura || ''}"></label><label>Largura (m)<input name="largura" type="number" step="0.01" min="0.5" max="10" required value="${v.largura || ''}"></label><label>Comprimento (m)<input name="comprimento" type="number" step="0.1" min="1" max="50" required value="${v.comprimento || ''}"></label></div>
      <div class="row3"><label>Peso total (t)<input name="peso" type="number" step="0.1" min="0.1" max="100" required value="${v.peso || ''}"></label><label>Nº de eixos<input name="eixos" type="number" min="2" max="20" required value="${v.eixos || ''}"></label><label>Peso por eixo (t)<input name="pesoEixo" type="number" step="0.1" min="0.5" max="40" value="${v.pesoEixo || ''}" placeholder="opcional"></label></div>
      <div id="vPrancha"></div>
      <h3>Consumo e velocidade</h3>
      <div class="row3"><label>Consumo (km/L)<input name="kml" type="number" step="0.1" min="0.5" max="80" value="${v.kml || ''}"></label><label>Combustível<select name="comb">${['diesel', 'gasolina', 'etanol'].map(c => `<option ${v.comb === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label><label>Vel. máxima (km/h)<input name="velMax" type="number" min="20" max="140" value="${v.velMax || ''}" placeholder="opcional"></label></div>
      <label class="ck"><input type="checkbox" name="perigosa" ${v.perigosa ? 'checked' : ''}> Transporta carga perigosa</label>
      <label>Restrição de circulação que você conhece (opcional)<input name="restricao" maxlength="120" value="${esc(v.restricao || '')}" placeholder="Ex.: não circula em Santarém das 6h às 20h"></label>
      <p id="vAviso" class="aviso" hidden></p>
      <div class="acts">${novo ? '' : `<button type="button" class="btn ghost" data-a="apagarV" data-id="${v.id}">${ic('trash')}Excluir</button>`}<button class="btn red">Salvar veículo</button></div>
    </form>`);
    const f = $('#fV');
    const aplicaPadrao = (forcar) => {
      const c = E.CATEGORIAS[f.tipo.value];
      [['altura', 'h'], ['largura', 'w'], ['comprimento', 'l'], ['peso', 't'], ['eixos', 'e'], ['kml', 'kml']].forEach(([n, k]) => { if (forcar || !f[n].value) f[n].value = c[k]; });
      if (forcar) f.comb.value = c.costing === 'truck' || c.costing === 'bus' ? 'diesel' : 'gasolina';
      $('#vPrancha').innerHTML = c.prancha ? `<div class="box"><b>${ic('truck')}Prancha com máquina</b><p class="muted">Preencha e o app soma a altura e o peso para você.</p>
        <div class="row3"><label>Máquina transportada<input name="pMaq" value="${esc((v.prancha || {}).maq || '')}" placeholder="Ex.: escavadeira 320"></label><label>Altura do piso da prancha (m)<input name="pPiso" type="number" step="0.01" value="${(v.prancha || {}).piso || ''}"></label><label>Altura da máquina (m)<input name="pAlt" type="number" step="0.01" value="${(v.prancha || {}).alt || ''}"></label></div>
        <div class="row3"><label>Peso da máquina (t)<input name="pPeso" type="number" step="0.1" value="${(v.prancha || {}).peso || ''}"></label><label>Peso do conjunto vazio (t)<input name="pTara" type="number" step="0.1" value="${(v.prancha || {}).tara || ''}"></label><label>Largura da máquina (m)<input name="pLarg" type="number" step="0.01" value="${(v.prancha || {}).larg || ''}"></label></div></div>` : '';
      if (c.prancha) ['pPiso', 'pAlt', 'pPeso', 'pTara', 'pLarg'].forEach(n => f[n].addEventListener('input', somaPrancha));
      verAET();
    };
    const somaPrancha = () => {
      const g2 = n => parseFloat(f[n] && f[n].value);
      if (g2('pPiso') && g2('pAlt')) f.altura.value = (g2('pPiso') + g2('pAlt')).toFixed(2);
      if (g2('pPeso') && g2('pTara')) f.peso.value = (g2('pPeso') + g2('pTara')).toFixed(1);
      if (g2('pLarg')) f.largura.value = Math.max(g2('pLarg'), 2.6).toFixed(2);
      verAET();
    };
    const verAET = () => {
      const c = E.CATEGORIAS[f.tipo.value]; const av = $('#vAviso');
      if (c.costing !== 'truck' && c.costing !== 'bus') { av.hidden = true; return; }
      const x = [];
      if (+f.largura.value > 2.6) x.push('largura acima de 2,60 m'); if (+f.altura.value > 4.4) x.push('altura acima de 4,40 m');
      if (+f.comprimento.value > 19.8 && f.tipo.value !== 'rodotrem') x.push('comprimento acima de 19,80 m'); if (+f.peso.value > 57 && f.tipo.value !== 'rodotrem') x.push('peso acima de 57 t');
      av.hidden = !x.length; av.textContent = x.length ? 'Atenção: ' + x.join(', ') + '. Veículo fora das medidas comuns pode precisar de AET (Autorização Especial de Trânsito) do DNIT ou do DER. Confira antes de viajar.' : '';
    };
    f.tipo.addEventListener('change', () => aplicaPadrao(true));
    ['altura', 'largura', 'comprimento', 'peso'].forEach(n => f[n].addEventListener('input', verAET));
    aplicaPadrao(novo);
    f.addEventListener('submit', async ev => {
      ev.preventDefault();
      const n = k => f[k].value === '' ? null : +f[k].value;
      const nv = { id: v.id, tipo: f.tipo.value, nome: f.nome.value.trim(), marca: f.marca.value.trim(), modelo: f.modelo.value.trim(), ano: f.ano.value.trim(), placa: f.placa.value.trim().toUpperCase(), altura: n('altura'), largura: n('largura'), comprimento: n('comprimento'), peso: n('peso'), eixos: n('eixos'), pesoEixo: n('pesoEixo'), kml: n('kml'), comb: f.comb.value, velMax: n('velMax'), perigosa: f.perigosa.checked, restricao: f.restricao.value.trim() };
      if (E.CATEGORIAS[nv.tipo].prancha && f.pMaq) nv.prancha = { maq: f.pMaq.value, piso: n('pPiso'), alt: n('pAlt'), peso: n('pPeso'), tara: n('pTara'), larg: n('pLarg') };
      const i = S.vehicles.findIndex(x => x.id === nv.id); if (i >= 0) S.vehicles[i] = nv; else S.vehicles.push(nv);
      S.vid = nv.id; store.set('vehicles', S.vehicles); store.set('vid', S.vid);
      try { await DB.salvarVeiculo(nv); } catch (e) { toast('Salvo no aparelho. Vai sincronizar quando houver internet.'); }
      fecharModal(); renderTopo(); if (S.tela === 'busca') renderBusca(); toast('Veículo salvo: ' + nv.nome);
      if (S.dest && S.plano) planejar();
    });
  }

  /* ================= preferências ================= */
  function abrirPrefs() {
    const P = S.prefs; const ck = (k, t, d) => `<label class="ck big"><input type="checkbox" data-k="${k}" ${P[k] ? 'checked' : ''}><span><b>${t}</b><small>${d}</small></span></label>`;
    modal(`<h2>Sistema anti-estrada de terra</h2>
      ${ck('evitarTerra', 'Evitar estradas de terra', 'O motor de rotas não usa vias sem pavimento no meio do caminho.')}
      ${ck('priorizarAsfalto', 'Priorizar rodovias asfaltadas', 'Aceita uma rota um pouco mais longa para ficar no asfalto confirmado.')}
      ${ck('evitarVicinais', 'Evitar estradas vicinais', 'Penaliza vias locais e vicinais na escolha da rota mais segura.')}
      ${ck('evitarSemPav', 'Evitar trechos sem pavimentação', 'Também barra trechos curtos sem pavimento.')}
      ${ck('evitarCriticas', 'Evitar estradas em condições críticas', 'Lama, vau, ponte de madeira, via em péssimo estado.')}
      <p class="muted">Quando não existir alternativa, o XROTA avisa antes de iniciar a navegação.</p>
      <h2>Navegação</h2>
      ${ck('voz', 'Instruções por voz', 'Conversões, alertas e avisos de velocidade falados.')}
      ${ck('alertaVel', 'Alerta de velocidade', 'Avisa quando passar do limite da via ou do seu veículo.')}
      <div class="row3 f"><label>Tolerância (km/h)<input type="number" data-n="tolVel" min="0" max="20" value="${P.tolVel}"></label><label>Avisar alertas a (m)<input type="number" data-n="distAlerta" min="200" max="3000" step="100" value="${P.distAlerta}"></label><label>Mapa<select data-n="tema"><option value="escuro" ${P.tema === 'escuro' ? 'selected' : ''}>Escuro</option><option value="claro" ${P.tema === 'claro' ? 'selected' : ''}>Claro</option><option value="satelite" ${P.tema === 'satelite' ? 'selected' : ''}>Satélite</option></select></label></div>
      <h2>Preço do combustível</h2><p class="muted">Usado só para estimar o custo da viagem. Deixe em branco se não quiser.</p>
      <div class="row3 f"><label>Diesel (R$/L)<input type="number" step="0.01" data-p="diesel" value="${P.preco.diesel || ''}"></label><label>Gasolina (R$/L)<input type="number" step="0.01" data-p="gasolina" value="${P.preco.gasolina || ''}"></label><label>Etanol (R$/L)<input type="number" step="0.01" data-p="etanol" value="${P.preco.etanol || ''}"></label></div>
      <button class="btn red full" data-a="fechar">Pronto</button>`);
    const box = $('#mbox');
    box.querySelectorAll('input[data-k]').forEach(i => i.onchange = () => { P[i.dataset.k] = i.checked; savePrefs(); if (S.tela === 'busca') renderBusca(); });
    box.querySelectorAll('[data-n]').forEach(i => i.onchange = () => { const k = i.dataset.n; P[k] = k === 'tema' ? i.value : +i.value; savePrefs(); if (k === 'tema') trocarTema(); });
    box.querySelectorAll('[data-p]').forEach(i => i.onchange = () => { P.preco[i.dataset.p] = +i.value || 0; savePrefs(); });
  }

  /* ================= planejamento: 3 rotas ================= */
  const uniqAn = ops => [...new Set(ops.map(o => o.a))];
  async function planejar() {
    const v = veic(); if (!v) { formVeiculo(); toast('Cadastre o veículo antes de calcular a rota'); return; }
    if (!S.dest) { toast('Escolha o destino'); const i = $('#inDest'); if (i) i.focus(); return; }
    const o = S.orig ? S.orig.p : S.pos; if (!o) { toast('Aguardando o GPS. Ou digite a origem.'); return; }
    if (!S.online) { toast('Sem internet: use uma rota salva (Rotas salvas)'); return; }
    S.ultimoPlano = { o: o.slice(), d: S.dest.p.slice(), origNome: S.orig ? S.orig.nome : 'Minha localização', destNome: S.dest.nome };
    progresso('Calculando rotas para o seu veículo', 0.02);
    try {
      const pl = await E.planejar(o, S.dest.p, v, S.prefs, S.reports, progresso, { reportName: t => (RT[t] || {}).n || t });
      S.plano = pl; progresso(null);
      if (!pl.opcoes.length) { renderSemRota(pl); return; }
      const seg = pl.opcoes.find(x => x.modo === 'segura') || pl.opcoes[0];
      S.sel = { a: seg.a }; renderResultados(); selecionar(seg.a);
      const tok = ++planTok; E.enriquecer(pl, np => { if (tok === planTok && S.plano) atualizarPlano(np); }).catch(e => console.warn('enriquecer', e));
    } catch (e) { progresso(null); modal(`<h2>Não foi possível traçar a rota</h2><p>${esc(e.message)}</p><button class="btn red full" data-a="fechar">Entendi</button>`); }
  }
  function selecionar(a) { S.sel = { a }; desenharRota(a); }
  /* os detalhes (pavimento do OpenStreetMap, limites, postos, relevo) chegam depois, sem travar a tela */
  let planTok = 0;
  function atualizarPlano(np) {
    const trip = S.sel && S.sel.a && S.sel.a.trip;
    S.plano = np;
    if (S.nav || S.tela !== 'res') return;
    if (!np.opcoes.length) { renderSemRota(np); return; }
    const ans = uniqAn(np.opcoes);
    const novo = ans.find(a => a.trip === trip) || (np.opcoes.find(x => x.modo === 'segura') || np.opcoes[0]).a;
    const sh = $('#sheet'), mini = sh.classList.contains('mini');
    const car = $('.rcar'), x = car ? car.scrollLeft : 0;
    S.sel = { a: novo }; renderResultados(true); desenharRota(novo, true);
    const car2 = $('.rcar'); if (car2) car2.scrollLeft = x;
    if (mini) setTimeout(() => sh.classList.add('mini'), 0);
  }
  function renderSemRota(pl) {
    const r = pl.rejeitadas[0];
    modal(`<h2>Nenhuma rota segura para este veículo</h2><p>Todas as rotas encontradas passam por trecho incompatível com as medidas cadastradas:</p><ul>${(r ? r.viol : []).slice(0, 6).map(x => `<li>${esc(x.nome)}${x.limite ? ': ' + nf(x.limite, 2) + ' ' + x.un + ' (seu veículo: ' + nf(x.valor, 2) + ' ' + x.un + ')' : ''}${x.via ? ' · ' + esc(x.via) : ''}</li>`).join('')}</ul><p class="muted">O XROTA não recomenda vias que violem peso, altura, largura ou acesso do veículo.</p><button class="btn red full" data-a="fechar">Entendi</button>`);
  }
  function consumo(a, v) {
    if (!v || !v.kml) return null;
    const litros = a.total / 1000 / v.kml; const preco = S.prefs.preco[v.comb || 'diesel'];
    return { litros, custo: preco ? litros * preco : null, comb: v.comb || 'diesel' };
  }
  function cartaoRota(a, modos, v) {
    const k = a.km, tot = a.total / 1000;
    const barra = a.segs.length ? (() => { let html = '', pos = 0; a.segs.forEach(s => { if (s.a > pos + 1) html += `<i style="width:${(s.a - pos) / a.total * 100}%;background:${COR.nv}"></i>`; html += `<i style="width:${(s.b - s.a) / a.total * 100}%;background:${COR[s.cls]}"></i>`; pos = s.b; }); if (pos < a.total - 1) html += `<i style="width:${(a.total - pos) / a.total * 100}%;background:${COR.nv}"></i>`; return html; })() : `<i style="width:100%;background:${COR.nv}"></i>`;
    const pct = Math.round(a.pctConfirmado * 100);
    const naoVer = k.nv > 1;
    let ver;
    if (!naoVer && k.terra < .05 && k.critico < .05) ver = `<p class="vok">${ic('check')}<span>Pavimento confirmado em ${pct}% do trajeto pelos dados do OpenStreetMap.</span></p>`;
    else ver = `<p class="vwarn">${ic('warn')}<span>${naoVer ? `<b>Rota não verificada:</b> ${fKmK(k.nv)} sem dados de pavimento. Não dá para garantir que esses trechos são asfaltados.` : ''}${k.terra >= .05 ? ` <b>${fKmK(k.terra)} de estrada de terra.</b>` : ''}${k.critico >= .05 ? ` <b>${fKmK(k.critico)} em condição crítica.</b>` : ''}</span></p>`;
    const cons = consumo(a, v);
    const lim = a.limites; const lims = ['peso', 'eixo', 'altura', 'largura', 'comprimento'].filter(x => lim[x]).map(x => `<li>${esc(lim[x].nome)} mais baixo no caminho: <b>${nf(lim[x].limite, 2)} ${lim[x].un}</b> · seu veículo ${lim[x].valor ? nf(lim[x].valor, 2) + ' ' + lim[x].un : '—'}${lim[x].via ? ' · ' + esc(lim[x].via) : ''}</li>`).join('');
    const restr = a.alerts.filter(x => x.tipo === 'restricao' || x.tipo === 'proibido');
    const cond = a.alerts.filter(x => /^(curva|subida|descida|buraco|terra|critico|ponte|ponte_estreita|balsa)$/.test(x.tipo));
    const occ = a.ocorrencias;
    const nPostos = a.paradas.filter(p => p.tipo === 'combustivel').length, nRest = a.paradas.filter(p => p.tipo === 'restaurante').length, nPar = a.paradas.filter(p => p.tipo === 'parada').length;
    const pesado = E.pesado(v);
    return `<article class="rcard" data-id="${a.__id}">
      <header>${modos.map(m => `<span class="tag ${m}">${MODOS[m]}</span>`).join('')}${naoVer ? '<span class="tag nv">Não verificada</span>' : ''}${a.bloqueio ? '<span class="tag crit">Ocorrência no caminho</span>' : ''}</header>
      <div class="rmain"><b>${fT(a.time)}</b><span>${fKm(a.total)} · chegada ${fHora(a.time)}</span></div>
      ${a.vias.length ? `<p class="vias">via ${a.vias.map(esc).join(', ')}</p>` : ''}
      <div class="cbar">${barra}</div>
      <div class="kms">${['asfalto', 'pavimentada', 'terra', 'critico', 'nv'].filter(c => k[c] >= .05).map(c => `<span><i style="background:${COR[c]}"></i>${PAVC[c]} ${fKmK(k[c])}</span>`).join('')}</div>
      ${ver}
      <dl class="rkv">
        <div><dt>${ic('radar')}Radares</dt><dd>${a.radares ? a.radares + ' radar(es) conhecido(s) na rota' : a.radaresConsultado ? 'Nenhum radar conhecido' : 'Consultando…'}</dd></div>
        <div><dt>${ic('toll')}Pedágio</dt><dd>${a.pedagio.tem ? (a.pedagio.pracas ? a.pedagio.pracas + ' praça(s) no mapa' : 'Tem trecho pedagiado') + ' · valor não informado' : a.pedagio.consultado ? 'Nenhum pedágio conhecido' : 'Não consultado'}</dd></div>
        <div><dt>${ic('fuel')}Consumo</dt><dd>${cons ? `≈ ${nf(cons.litros, 0)} L de ${cons.comb}${cons.custo ? ' · ' + brl(cons.custo) : ''}` : 'Informe o consumo do veículo'}</dd></div>
        <div><dt>${ic('park')}Paradas</dt><dd>${nPostos} posto(s) · ${nRest} restaurante(s)${nPar ? ' · ' + nPar + ' área(s) de descanso' : ''}</dd></div>
        <div><dt>${ic('warn')}Condições</dt><dd>${cond.length + occ.length ? `${cond.length} alerta(s) da via · ${occ.length} relato(s) da comunidade` : 'Nenhum alerta conhecido'}</dd></div>
        ${a.dnitKm >= 1 ? `<div><dt>${ic('road')}Rodovias federais</dt><dd>${fKmK(a.dnitKm)} conferidos no DNIT${a.duplicadaKm >= 1 ? ` · <b>${fKmK(a.duplicadaKm)} de pista duplicada</b>` : ''}${a.snvVersao ? ` · SNV ${esc(a.snvVersao)}` : ''}</dd></div>` : ''}
        ${a.balsa ? `<div><dt>${ic('ferry')}Balsa</dt><dd>A rota tem travessia de balsa</dd></div>` : ''}
      </dl>
      ${pesado ? `<details><summary>${ic('truck')}Restrições para ${esc(v.nome)}</summary><ul>${lims || '<li>Nenhum limite de peso, altura, largura ou comprimento cadastrado no OpenStreetMap neste trajeto.</li>'}${restr.map(x => `<li>${esc(x.txt)}</li>`).join('')}<li class="muted">O motor de rotas já desviou das vias com restrição cadastrada para estas medidas. Placa na estrada vale mais que o mapa.</li></ul></details>` : ''}
      ${occ.length ? `<details><summary>${ic('warn')}Relatos da comunidade (${occ.length})</summary><ul>${occ.map(r => `<li><b>${esc((RT[r.tipo] || {}).n || r.tipo)}</b> · km ${nf(r.along / 1000, 0)}${r.descricao ? ' · ' + esc(r.descricao) : ''} · ${r.confirmacoes || 0} confirmação(ões)</li>`).join('')}</ul></details>` : ''}
      ${a.alerts.length ? `<details><summary>${ic('legend')}Alertas no caminho (${a.alerts.length})</summary><ul class="alist">${a.alerts.slice(0, 120).map(x => `<li>${ic(alIcon(x.tipo))}<span>km ${nf(x.along / 1000, 0)} · ${esc(x.txt)}</span></li>`).join('')}</ul></details>` : ''}
      ${a.paradas.length ? `<details><summary>${ic('fuel')}Pontos de parada (${a.paradas.length})</summary><ul class="alist">${a.paradas.slice(0, 120).map(p => `<li>${ic(p.tipo === 'combustivel' ? 'fuel' : p.tipo === 'parada' ? 'park' : 'food')}<span>km ${nf(p.along / 1000, 0)} · ${esc(p.nome || ({ combustivel: 'Posto de combustível', restaurante: 'Restaurante', parada: 'Área de descanso' })[p.tipo])}${p.diesel ? ' · diesel' : ''}${p.horario ? ' · ' + esc(p.horario) : ''}</span></li>`).join('')}</ul></details>` : ''}
      ${a.notes.length ? `<p class="muted small">${a.notes.map(esc).join(' ')}</p>` : ''}
      <div class="acts"><button class="btn ghost" data-a="verRota" data-id="${a.__id}">${ic('route')}Ver no mapa</button><button class="btn ghost" data-a="salvarRota" data-id="${a.__id}">${ic('dl')}Salvar offline</button><button class="btn red" data-a="iniciar" data-id="${a.__id}">Iniciar</button></div>
    </article>`;
  }
  let anId = 0; const anMap = new Map();
  function renderResultados(semRolar) {
    S.tela = 'res'; const pl = S.plano, v = veic();
    const ans = uniqAn(pl.opcoes); ans.forEach(a => { if (!a.__id) { a.__id = 'r' + (++anId); anMap.set(a.__id, a); } if (a.trip.__ord == null) a.trip.__ord = ++ordTrip; });
    ans.sort((x, y) => x.trip.__ord - y.trip.__ord); /* ordem fixa: os cartões não trocam de lugar quando chegam detalhes novos */
    $('#sheet').className = 'sheet res';
    $('#sheet').innerHTML = `<div class="grab"></div><div class="rhead"><button class="ib" data-a="voltar" aria-label="Voltar">${ic('back')}</button><div><b>${esc(S.ultimoPlano.destNome)}</b><small>${esc(v.nome)} · ${ans.length} rota(s) · toque numa linha do mapa ou arraste os cartões</small>${ans.some(a => a.carregando) ? `<small class="carreg">${ic('refresh')}Conferindo pavimento, limites e postos…</small>` : ''}</div></div>
      ${pl.semAlternativa || pl.rejeitadas.length ? `<div class="rchips">${pl.semAlternativa ? `<button class="chip warnc" data-a="semAltInfo">${ic('warn')}Sem alternativa sem terra</button>` : ''}${pl.rejeitadas.length ? `<button class="chip redc" data-a="verRej">${ic('block')}${pl.rejeitadas.length} rota(s) descartada(s) pelo veículo</button>` : ''}</div>` : ''}
      <div class="rcar">${ans.map(a => mini(a, v)).join('')}</div>`;
    marcarCartao(semRolar);
  }
  function mini(a, v) {
    const k = a.km, modos = S.plano.opcoes.filter(o => o.a === a).map(o => o.modo);
    let pos = 0, barra = ''; a.segs.forEach(s => { if (s.a > pos + 1) barra += `<i style="width:${(s.a - pos) / a.total * 100}%;background:${COR.nv}"></i>`; barra += `<i style="width:${(s.b - s.a) / a.total * 100}%;background:${COR[s.cls]}"></i>`; pos = s.b; }); if (pos < a.total - 1) barra += `<i style="width:${(a.total - pos) / a.total * 100}%;background:${COR.nv}"></i>`;
    const info = []; if (k.terra >= .05) info.push(`<b>${fKmK(k.terra)} de terra</b>`); if (k.critico >= .05) info.push(`<b>${fKmK(k.critico)} crítico</b>`); if (k.nv > 1) info.push(`<b>${fKmK(k.nv)} sem dados</b>`);
    if (!info.length) info.push(`${ic('check')} Pavimento confirmado`); if (a.duplicadaKm >= 1) info.push(`${fKmK(a.duplicadaKm)} duplicada`); if (a.bloqueio) info.push(`<b>${a.bloqueio} ocorrência(s)</b>`); if (a.pedagio.tem) info.push('Pedágio'); info.push(a.paradas.filter(p => p.tipo === 'combustivel').length + ' postos');
    return `<article class="rmini" data-a="selR" data-id="${a.__id}"><header>${modos.map(m => `<span class="tag ${m}">${MODOS[m]}</span>`).join('')}${k.nv > 1 ? '<span class="tag nv">Não verificada</span>' : ''}</header>
      <div class="rmain"><b>${fT(a.time)}</b><span>${fKm(a.total)} · chegada ${fHora(a.time)}</span></div>${a.vias.length ? `<p class="vias">via ${a.vias.map(esc).join(', ')}</p>` : ''}
      <div class="cbar">${barra}</div><div class="info">${info.map(x => `<span>${x}</span>`).join('')}</div>
      <div class="acts"><button class="btn ghost" data-a="det" data-id="${a.__id}">Detalhes</button><button class="btn red" data-a="iniciar" data-id="${a.__id}">Iniciar</button></div></article>`;
  }
  let ordTrip = 0;
  function marcarCartao(semRolar) {
    document.querySelectorAll('.rmini').forEach(c => c.classList.toggle('on', S.sel && c.dataset.id === S.sel.a.__id));
    (S.markers.bub || []).forEach((m, i) => m.getElement().classList.toggle('on', S.plano && uniqAn(S.plano.opcoes)[i] === (S.sel && S.sel.a)));
    if (semRolar) return;
    const el = S.sel && document.querySelector(`.rmini[data-id="${S.sel.a.__id}"]`); if (el) el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }
  function verRej() { const r = S.plano.rejeitadas[0]; modal(`<h2>Rota descartada</h2><p>Esta rota não foi oferecida porque passa por trecho incompatível com ${esc(veic().nome)}:</p><ul>${r.viol.slice(0, 8).map(x => `<li>${esc(x.nome)}${x.limite ? ': ' + nf(x.limite, 2) + ' ' + x.un + ' (seu veículo: ' + nf(x.valor, 2) + ' ' + x.un + ')' : ''}${x.via ? ' · ' + esc(x.via) : ''}</li>`).join('')}</ul><p class="muted">O XROTA não recomenda vias que violem peso, altura, largura ou acesso do veículo.</p><button class="btn red full" data-a="fechar">Entendi</button>`); }

  /* aviso antes de iniciar */
  function iniciar(a) {
    const P = S.prefs, k = a.km, avisos = [];
    if ((P.evitarTerra || P.evitarSemPav) && k.terra >= .05) avisos.push(`Esta rota tem <b>${fKmK(k.terra)} de estrada de terra</b>. Não há alternativa pavimentada conhecida.`);
    if (k.critico >= .05) avisos.push(`<b>${fKmK(k.critico)}</b> em condição crítica (lama, vau, ponte de madeira ou via em péssimo estado).`);
    if (k.nv > 1) avisos.push(`<b>${fKmK(k.nv)}</b> sem dados de pavimento: rota não verificada.`);
    if (a.bloqueio) avisos.push(`Há <b>${a.bloqueio}</b> relato(s) de interdição, alagamento, atolamento ou ponte danificada no caminho.`);
    if (avisos.length && !a.__avisado) {
      modal(`<h2>Antes de sair</h2><ul class="avl">${avisos.map(x => `<li>${ic('warn')}<span>${x}</span></li>`).join('')}</ul><div class="acts"><button class="btn ghost" data-a="fechar">Voltar</button><button class="btn red" data-a="iniciarMesmo" data-id="${a.__id}">Iniciar mesmo assim</button></div>`);
      return;
    }
    fecharModal(); comecarNav(a);
  }

  /* ================= navegação ================= */
  let wake = null;
  async function comecarNav(a) {
    if (!S.pos && !S.ultimoPlano) { toast('Aguardando GPS'); return; }
    try { const u = new SpeechSynthesisUtterance(' '); speechSynthesis.speak(u); } catch (e) { /* ativa a voz no iOS */ }
    try { wake = await navigator.wakeLock.request('screen'); } catch (e) { /* tela pode apagar */ }
    S.nav = { a, hint: 0, fora: 0, ultRecalc: 0, falados: new Set(), avisados: new Set(), percorrido: 0, ini: Date.now(), iniISO: new Date().toISOString(), ultVel: 0, chegou: false, veloz: 0 };
    S.sel = { a }; S.follow = true;
    document.body.classList.add('navegando');
    $('#sheet').className = 'sheet hide'; $('#navTop').hidden = false; $('#navBot').hidden = false;
    renderNavBot();
    S.markers.od.forEach(m => m.remove()); S.markers.od = [marcador(a.shape[a.shape.length - 1], ic('flag'), 'dest')];
    desenharRota(a, true); modoNav(true);
    const m0 = a.man[0]; say((m0 && (m0.verbal_pre_transition_instruction || m0.instruction)) || 'Vamos lá.');
    navTick(); navCamera(true);
  }
  function renderNavBot() {
    $('#navBot').innerHTML = `<div class="spd" id="nSpd"><b>0</b><small>km/h</small><em id="nLim" hidden></em></div>
      <div class="rem"><b id="nRem">—</b><small id="nEta">—</small></div>
      <button class="ib lg" data-a="voz" aria-label="Voz">${ic(S.prefs.voz ? 'vol' : 'mute')}</button>
      <button class="btn red lg" data-a="reportar">${ic('warn')}<span class="lbl">Reportar</span></button>
      <button class="ib lg" data-a="encerrar" aria-label="Encerrar">${ic('x')}</button>`;
  }
  const ANG = { 9: 45, 10: 90, 11: 135, 12: 180, 13: 180, 14: -135, 15: -90, 16: -45, 18: 40, 19: -40, 20: 40, 21: -40, 23: 25, 24: -25, 2: 90, 3: -90 };
  function seta(m) {
    if (!m) return ic('route');
    if (m.type === 26 || m.type === 27) return `<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="10" r="4.5"/><path d="M12 14.5V22M16 6.5l2-2.5"/></svg>`;
    if (m.type >= 4 && m.type <= 6) return ic('flag');
    if (m.type === 28 || m.type === 29) return ic('ferry');
    return `<svg class="ic" viewBox="0 0 24 24" style="transform:rotate(${ANG[m.type] || 0}deg)"><path d="M12 21V5M6 10l6-6 6 6"/></svg>`;
  }
  function navTick() {
    const N = S.nav; if (!N || !S.pos) return; const a = N.a;
    const sn = E.snap(a.shape, a.cum, S.pos, N.hint); N.hint = sn.i;
    const lim = Math.max(45, (S.acc || 20) * 1.5);
    if (sn.d > lim) N.fora++; else N.fora = 0;
    if (N.fora >= 3 && Date.now() - N.ultRecalc > 20000) { recalcular(); return; }
    const along = sn.along, rest = Math.max(0, a.total - along);
    const restT = a.time * rest / a.total;
    // próxima manobra
    const prox = a.man.find(m => m.along > along + 8);
    const dist = prox ? prox.along - along : rest;
    const iProx = prox ? a.man.indexOf(prox) : -1, depois = iProx >= 0 ? a.man[iProx + 1] : null;
    const rua = prox && prox.street_names && prox.street_names[0];
    $('#navTop').innerHTML = `<div class="nt-main"><div class="mi">${seta(prox)}</div><div class="mt"><b>${fKm(dist)}</b><span>${esc(rua || (prox ? prox.instruction : 'Destino'))}</span>${rua && prox ? `<small>${esc(prox.instruction)}</small>` : ''}</div></div>${depois && depois.along - prox.along < 2000 ? `<div class="nt-dep"><span>Depois</span>${seta(depois)}<em>${esc((depois.street_names && depois.street_names[0]) || depois.instruction)}</em></div>` : ''}`;
    const vel = Math.round(S.speed || 0);
    $('#nRem').textContent = fT(restT); $('#nEta').textContent = fKm(rest) + ' · chegada ' + fHora(restT);
    const spdB = $('#nSpd b'); if (spdB) spdB.textContent = vel;
    if (prox && !N.falados.has(prox.begin_shape_index)) {
      const vms = Math.max(S.speed / 3.6, 8);
      const longe = S.speed > 70 ? 2000 : S.speed > 40 ? 1000 : 400;
      const kA = prox.begin_shape_index + ':a', kB = prox.begin_shape_index + ':b';
      if (dist <= longe && dist > vms * 12 && !N.falados.has(kA) && dist > 250) { N.falados.add(kA); say('Em ' + fKm(Math.round(dist / 100) * 100).replace(' m', ' metros').replace(' km', ' quilômetros') + ', ' + (prox.verbal_transition_alert_instruction || prox.instruction)); }
      if (dist <= Math.max(60, vms * 9) && !N.falados.has(kB)) { N.falados.add(kB); N.falados.add(prox.begin_shape_index); say(prox.verbal_pre_transition_instruction || prox.instruction); }
    }
    // alertas à frente
    for (const al of a.alerts) {
      if (al.along < along - 30) continue; if (al.along - along > alcance(al)) break;
      const key = al.tipo + al.along; if (N.avisados.has(key)) continue; N.avisados.add(key);
      const d = al.along - along; mostrarAlerta(al, d);
      say('Atenção: ' + falaAlerta(al) + (d > 120 ? ' em ' + fKm(Math.round(d / 50) * 50).replace(' m', ' metros').replace(' km', ' quilômetros') : ''));
    }
    // radar perto e acima da velocidade: avisa de novo
    for (const al of a.alerts) {
      if (al.tipo !== 'radar' || !al.vel) continue; const d = al.along - along; if (d < 0) continue; if (d > 300) break;
      const key = 'rv' + al.along; if (N.avisados.has(key)) continue;
      if ((S.speed || 0) > al.vel + (S.prefs.tolVel || 0)) { N.avisados.add(key); say('Reduza. ' + (al.lombada ? 'Lombada eletrônica' : 'Radar') + ' de ' + al.vel + ' à frente.'); }
    }
    // velocidade
    let limV = null; const lv = a.limitesVel; if (lv && lv.length) { const x = lv.find(z => along >= z.a && along <= z.b); if (x) limV = x.v; }
    const radar = a.alerts.find(z => z.tipo === 'radar' && z.vel && z.along >= along - 20 && z.along - along <= 700);
    if (radar && (!limV || radar.vel < limV)) limV = radar.vel;
    const v = veic(); if (v && v.velMax && (!limV || v.velMax < limV)) limV = v.velMax;
    const ln = $('#nLim'); if (ln) { ln.hidden = !limV; if (limV) ln.textContent = limV; }
    const acima = limV && vel > limV + (S.prefs.tolVel || 0);
    const box = $('#nSpd'); if (box) box.classList.toggle('over', !!acima);
    if (acima && S.prefs.alertaVel) { N.veloz++; if (N.veloz === 3 && Date.now() - N.ultVel > 30000) { N.ultVel = Date.now(); say('Velocidade acima do limite de ' + limV + ' quilômetros por hora'); } } else N.veloz = 0;
    // trecho percorrido
    if (S.map.getSource('xr-feito')) S.map.getSource('xr-feito').setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: E.slice(a.shape, a.cum, 0, along).map(ll) } });
    if (rest < 40 && !N.chegou) { N.chegou = true; say('Você chegou ao destino.'); toast('Você chegou ao destino', 5000); setTimeout(() => encerrarNav(true), 4000); }
    if (S.follow) navCamera();
  }
  const alcance = al => al.tipo === 'radar' || al.tipo === 'rep_radar' || al.tipo === 'rep_radar_movel' ? 700 : al.tipo === 'curva' ? 500 : al.tipo === 'pedagio' || al.tipo === 'fiscalizacao' || al.tipo === 'pesagem' ? 1500 : S.prefs.distAlerta;
  const falaAlerta = al => al.tipo === 'radar' ? (al.lombada ? 'lombada eletrônica' : 'radar') + (al.vel ? ', velocidade máxima ' + al.vel : '') : al.tipo === 'rep_radar_movel' ? 'radar móvel informado por motoristas' : al.tipo === 'rep_radar' ? 'radar informado por motoristas' : al.tipo.startsWith('rep_') ? ((RT[al.tipo.slice(4)] || {}).n || 'ocorrência') + ' informado por motoristas' : (AL[al.tipo] || ['', 'alerta'])[1];
  function mostrarAlerta(al, d) {
    const el = $('#navAlert'); el.hidden = false; el.className = 'navalert ' + (al.sev || '');
    el.innerHTML = `${ic(alIcon(al.tipo))}<span><b>${fKm(d)}</b>${esc(al.txt)}</span>${al.rid ? `<button class="chip" data-a="votar" data-id="${al.rid}" data-v="1">Ainda está lá</button><button class="chip" data-a="votar" data-id="${al.rid}" data-v="-1">Não está mais</button>` : ''}`;
    clearTimeout(el._t); el._t = setTimeout(() => { el.hidden = true; }, 12000);
  }
  function navCamera(forte) {
    if (!S.pos) return; const tela = Math.max(0, Math.min(1.3, Math.log2(Math.min(innerWidth, innerHeight) / 420))); const z = (S.speed > 90 ? 16 : S.speed > 60 ? 16.5 : S.speed > 30 ? 17 : 17.5) + tela;
    S.map.easeTo({ center: ll(S.pos), bearing: S.heading || S.map.getBearing(), pitch: S.tres === false ? 0 : 62, zoom: z, duration: forte ? 900 : 950, padding: { top: innerHeight * .5, bottom: 130, left: 0, right: 0 } });
  }
  async function recalcular() {
    const N = S.nav; if (!N) return; N.ultRecalc = Date.now(); N.fora = 0;
    if (!S.online) { toast('Fora da rota e sem internet: volte para a linha da rota', 5000); say('Você saiu da rota. Sem internet para recalcular.'); return; }
    say('Recalculando'); toast('Recalculando a rota…');
    try {
      const o = [S.pos[0], S.pos[1], S.heading];
      const pl = await E.planejar(o, S.ultimoPlano.d, veic(), S.prefs, S.reports, null, { so: 'segura', rapido: true, reportName: t => (RT[t] || {}).n || t });
      if (!pl.opcoes.length) { toast('Nenhuma rota compatível a partir daqui'); return; }
      const a = pl.opcoes[0].a; a.__id = 'r' + (++anId); anMap.set(a.__id, a);
      Object.assign(N, { a, hint: 0, falados: new Set(), avisados: new Set() }); S.sel = { a };
      desenharRota(a, true);
      if (a.km.terra >= .05 && (S.prefs.evitarTerra || S.prefs.evitarSemPav)) { say('Atenção: a nova rota tem estrada de terra.'); toast('A nova rota tem ' + fKmK(a.km.terra) + ' de estrada de terra', 6000); }
    } catch (e) { toast(e.message, 5000); }
  }
  async function encerrarNav(ok) {
    const N = S.nav; if (!N) return; S.nav = null;
    try { if (wake) await wake.release(); } catch (e) { /* ok */ } wake = null;
    try { speechSynthesis.cancel(); } catch (e) { /* ok */ }
    document.body.classList.remove('navegando');
    $('#navTop').hidden = true; $('#navBot').hidden = true; $('#navAlert').hidden = true; $('#btnRecentrar').hidden = true;
    modoNav(false); S.map.easeTo({ pitch: S.tres ? 50 : 0, bearing: 0, padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: 600 });
    const P = S.ultimoPlano || {};
    const viagem = { origem: P.origNome, destino: P.destNome, o: P.o || S.pos, d: P.d || S.pos, kmPlan: +(N.a.total / 1000).toFixed(1), kmFeito: +(N.percorrido / 1000).toFixed(1), dur: Math.round((Date.now() - N.ini) / 1000), modo: N.a.modos && N.a.modos.has && N.a.modos.has('segura') ? 'segura' : [...(N.a.modos || [])][0] || 'segura', vtipo: (veic() || {}).tipo, ok: !!ok, ini: N.iniISO };
    if (viagem.kmFeito > 0.2 || ok) { try { const r = await E.reverse(viagem.d); if (r) { viagem.uf = r.uf; viagem.cidade = r.cidade; } } catch (e) { /* sem região */ } DB.registrarViagem(viagem); }
    renderResultados();
  }

  /* ================= comunidade ================= */
  async function carregarOcorrencias() { S.reports = await DB.ocorrencias(); desenharOcorrencias(); }
  function desenharOcorrencias() {
    if (!S.map) return; S.markers.rep.forEach(m => m.remove()); S.markers.rep = [];
    S.reports.forEach(r => { const t = RT[r.tipo]; if (!t) return; S.markers.rep.push(marcador([r.lat, r.lon], `<span style="background:${t.c}">${ic(t.i)}</span>`, 'rep', () => verOcorrencia(r))); });
  }
  function verOcorrencia(r) {
    const t = RT[r.tipo] || { n: r.tipo }; const h = Math.max(1, Math.round((Date.now() - new Date(r.created_at)) / 3600e3));
    modal(`<h2>${esc(t.n)}</h2><p class="muted">Relatado há ${h < 48 ? h + ' h' : Math.round(h / 24) + ' dias'} · vale até ${new Date(r.expires_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</p>${r.descricao ? `<p>${esc(r.descricao)}</p>` : ''}<p>${r.confirmacoes || 0} confirmação(ões) · ${r.negacoes || 0} "não está mais"</p><div class="acts"><button class="btn ghost" data-a="votar" data-id="${r.id}" data-v="-1">Não está mais lá</button><button class="btn red" data-a="votar" data-id="${r.id}" data-v="1">${ic('check')}Confirmo</button></div>`);
  }
  function abrirReportar() {
    const onde = S.pos ? 'na sua posição atual (GPS)' : 'no centro do mapa';
    modal(`<h2>Reportar ocorrência</h2><p class="muted">O relato fica ${onde} e aparece para os outros motoristas.</p><div class="rgrid">${Object.keys(RT).map(k => `<button data-a="tipoRep" data-k="${k}"><span style="background:${RT[k].c}">${ic(RT[k].i)}</span>${esc(RT[k].n)}</button>`).join('')}</div><label class="f">Detalhe (opcional)<input id="repDesc" maxlength="140" placeholder="Ex.: pista só do lado direito"></label>${DB.on && !S.user ? '<p class="aviso">Entre na sua conta para enviar o relato.</p>' : ''}${!DB.on ? '<p class="muted small">Modo local: o relato fica neste aparelho até o banco de dados ser ligado.</p>' : ''}`);
  }
  async function enviarRelato(tipo) {
    if (DB.on && !S.user) { abrirConta(); return; }
    const c = S.map.getCenter(); const p = S.pos || [c.lat, c.lng];
    try {
      const r = await DB.reportar({ tipo, lat: p[0], lon: p[1], descricao: ($('#repDesc') || {}).value || '' });
      fecharModal();
      if (!r) { toast('Sem internet: o relato vai ser enviado quando o sinal voltar'); return; }
      if (!S.reports.some(x => x.id === r.id)) S.reports.unshift(r); desenharOcorrencias(); toast('Obrigado! Relato enviado: ' + RT[tipo].n);
    } catch (e) { toast(e.message === 'login' ? 'Entre na sua conta para reportar' : 'Não foi possível enviar o relato'); }
  }

  /* ================= postos e restaurantes perto ================= */
  async function perto(tipo) {
    const c = S.map.getCenter(); const p = S.pos || [c.lat, c.lng];
    toast('Procurando perto de você…');
    try {
      const r = (await E.nearby(p, 6000)).filter(x => tipo === 'combustivel' ? x.tipo === 'combustivel' : x.tipo !== 'combustivel').slice(0, 30);
      S.markers.poi.forEach(m => m.remove()); S.markers.poi = r.map(x => marcador(x.p, ic(x.tipo === 'combustivel' ? 'fuel' : x.tipo === 'parada' ? 'park' : 'food'), 'poi', () => toast((x.nome || 'Sem nome') + ' · ' + fKm(x.d))));
      modal(`<h2>${tipo === 'combustivel' ? 'Postos perto' : 'Restaurantes e paradas'}</h2>${r.length ? `<ul class="plist">${r.map((x, i) => `<li><button data-a="irPara" data-i="${i}">${ic(x.tipo === 'combustivel' ? 'fuel' : x.tipo === 'parada' ? 'park' : 'food')}<span><b>${esc(x.nome || (x.tipo === 'combustivel' ? 'Posto sem nome no mapa' : 'Sem nome no mapa'))}</b><small>${fKm(x.d)} em linha reta${x.diesel ? ' · diesel' : ''}${x.horario ? ' · ' + esc(x.horario) : ''}</small></span></button></li>`).join('')}</ul>` : '<p class="muted">Nada cadastrado no OpenStreetMap num raio de 6 km.</p>'}<p class="muted small">Dados do OpenStreetMap.</p>`);
      S._perto = r;
    } catch (e) { toast('Sem conexão para buscar agora'); }
  }

  /* ================= mapas offline ================= */
  const lon2x = (lon, z) => Math.floor((lon + 180) / 360 * 2 ** z);
  const lat2y = (lat, z) => { const r = lat * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z); };
  function tilesBbox(b, z0, z1) { const set = []; for (let z = z0; z <= z1; z++) { const x0 = lon2x(b[1], z), x1 = lon2x(b[3], z), y0 = lat2y(b[2], z), y1 = lat2y(b[0], z); for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) set.push([z, x, y]); } return set; }
  function tilesRota(a, z0, z1) {
    const set = new Set();
    for (let z = z0; z <= z1; z++) {
      const tam = 40075016 / 2 ** z; const passo = Math.max(200, tam / 3);
      for (const pt of E.resample(a.shape, a.cum, passo)) { const x = lon2x(pt.p[1], z), y = lat2y(pt.p[0], z); for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) set.add(z + '/' + (x + dx) + '/' + (y + dy)); }
    }
    return [...set].map(s => s.split('/').map(Number));
  }
  function recursosEstilo() {
    const urls = [];
    const st = S.style; if (st.sprite && typeof st.sprite === 'string') { const b = fromX(st.sprite); urls.push(b + '.json', b + '.png', b + '@2x.json', b + '@2x.png'); }
    if (st.glyphs) { const fonts = new Set(); st.layers.forEach(l => { const f = l.layout && l.layout['text-font']; if (Array.isArray(f) && f.every(x => typeof x === 'string')) fonts.add(f.join(',')); }); fonts.forEach(f => ['0-255', '256-511', '8192-8447'].forEach(r => urls.push(fromX(st.glyphs).replace('{fontstack}', encodeURIComponent(f)).replace('{range}', r)))); }
    return urls;
  }
  function templates() { const t = []; for (const k in S.style.sources) { const s = S.style.sources[k]; if (s.tiles && s.type === 'vector') t.push({ url: fromX(s.tiles[0]), max: s.maxzoom || 14 }); } return t; }
  async function baixar(lista, nome, rede) {
    const tpl = templates(); if (!tpl.length) { toast('Este mapa não permite download'); return false; }
    const urls = recursosEstilo(); lista.forEach(([z, x, y]) => tpl.forEach(t => { if (z <= t.max) urls.push(t.url.replace('{z}', z).replace('{x}', x).replace('{y}', y)); }));
    let feitos = 0, erros = 0; const tot = urls.length;
    await new Promise(res => { let k = 0; const run = async () => { while (k < urls.length) { const u = urls[k++]; try { const r = await cfetch(u, rede ? 'rede' : 'cache'); if (!r.ok && r.status !== 404 && r.status !== 204) erros++; } catch (e) { erros++; } feitos++; if (feitos % 20 === 0 || feitos === tot) progresso('Baixando ' + nome + ': ' + feitos + ' de ' + tot, feitos / tot); } }; Promise.all(Array.from({ length: 6 }, run)).then(res); });
    progresso(null);
    return { tot, erros };
  }
  async function abrirOffline() {
    const regs = store.get('regioes', []); let uso = '';
    try { const e = await navigator.storage.estimate(); uso = `Espaço usado pelo app: ${nf(e.usage / 1048576, 0)} MB de ${nf(e.quota / 1048576, 0)} MB disponíveis.`; } catch (e) { /* sem estimativa */ }
    modal(`<h2>Mapas offline</h2><p class="muted">Baixe a região que aparece na tela ou o corredor de uma rota. Sem internet, o mapa e a rota salva continuam funcionando, com GPS e voz. Para recalcular a rota é preciso internet.</p>
      <div class="acts col"><button class="btn red" data-a="baixarArea">${ic('dl')}Baixar a área da tela</button>${S.sel ? `<button class="btn ghost" data-a="salvarRota" data-id="${S.sel.a.__id}">${ic('route')}Salvar a rota selecionada</button>` : ''}</div>
      <h3>Regiões baixadas</h3>${regs.length ? `<ul class="plist">${regs.map(r => `<li><div class="reg"><span><b>${esc(r.nome)}</b><small>${r.tiles} blocos · ${new Date(r.em).toLocaleDateString('pt-BR')}</small></span><button class="ib sm" data-a="atualizarReg" data-id="${r.id}" title="Atualizar">${ic('refresh')}</button><button class="ib sm" data-a="apagarReg" data-id="${r.id}" title="Apagar">${ic('trash')}</button></div></li>`).join('')}</ul>` : '<p class="muted">Nenhuma ainda.</p>'}
      <p class="muted small">${uso}</p><button class="btn ghost full" data-a="limparMapas">${ic('trash')}Apagar todos os mapas baixados</button>`);
  }
  async function baixarArea() {
    const b = S.map.getBounds(); const box = [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()];
    let z1 = 14, lista = tilesBbox(box, 5, z1);
    while (lista.length > 9000 && z1 > 9) { z1--; lista = tilesBbox(box, 5, z1); }
    if (lista.length > 9000) { toast('Área grande demais. Aproxime o mapa e tente de novo.', 5000); return; }
    const nome = prompt2Nome(); fecharModal();
    const r = await baixar(lista, nome, false);
    if (!r) return;
    const regs = store.get('regioes', []); regs.unshift({ id: uid(), nome, box, z1, tiles: lista.length, em: Date.now() }); store.set('regioes', regs);
    toast(`Região "${nome}" baixada${z1 < 14 ? ' (detalhe até o zoom ' + z1 + ')' : ''}${r.erros ? ' · ' + r.erros + ' falhas' : ''}`, 5000);
  }
  function prompt2Nome() { const c = S.map.getCenter(); return 'Área ' + c.lat.toFixed(2) + ', ' + c.lng.toFixed(2); }
  async function salvarRota(a) {
    const P = S.ultimoPlano; fecharModal();
    const lista = tilesRota(a, 6, 14);
    const r = await baixar(lista, 'rota para ' + P.destNome, false); if (!r) return;
    const sal = store.get('rotas', []);
    const enx = { id: uid(), em: Date.now(), destNome: P.destNome, origNome: P.origNome, o: P.o, d: P.d, veiculo: (veic() || {}).nome, shape: E.encode(a.shape), man: a.man.map(m => ({ type: m.type, instruction: m.instruction, verbal_pre_transition_instruction: m.verbal_pre_transition_instruction, verbal_transition_alert_instruction: m.verbal_transition_alert_instruction, begin_shape_index: m.begin_shape_index, street_names: m.street_names })), segs: a.segs, alerts: a.alerts.map(x => ({ tipo: x.tipo, along: x.along, p: x.p, txt: x.txt, sev: x.sev })), paradas: a.paradas.map(p => ({ tipo: p.tipo, p: p.p, along: p.along, nome: p.nome, diesel: p.diesel })), limitesVel: a.limitesVel, time: a.time, km: a.km, pctConfirmado: a.pctConfirmado, limites: a.limites, vias: a.vias, pedagio: a.pedagio, balsa: a.balsa };
    sal.unshift(enx);
    while (!store.set('rotas', sal.slice(0, 10)) && sal.length > 1) sal.pop();
    toast(`Rota salva para uso offline (${r.tot} arquivos de mapa)`, 5000);
  }
  function rotaSalvaParaAn(r) {
    const shape = E.decode(r.shape), cum = E.cumulative(shape);
    return { shape, cum, total: cum[cum.length - 1], time: r.time, man: r.man.map(m => Object.assign({}, m, { along: cum[Math.min(m.begin_shape_index, cum.length - 1)] })), segs: r.segs, alerts: r.alerts, paradas: r.paradas || [], limitesVel: r.limitesVel || [], km: r.km, pctConfirmado: r.pctConfirmado, limites: r.limites || {}, vias: r.vias || [], pedagio: r.pedagio || {}, balsa: r.balsa, ocorrencias: [], viol: [], notes: ['Rota salva em ' + new Date(r.em).toLocaleDateString('pt-BR') + '.'], bloqueio: 0, modos: new Set(['segura']) };
  }
  function abrirSalvas() {
    const sal = store.get('rotas', []);
    modal(`<h2>Rotas salvas</h2><p class="muted">Funcionam sem internet: mapa, GPS, voz e alertas gravados no dia em que a rota foi salva.</p>${sal.length ? `<ul class="plist">${sal.map(r => `<li><div class="reg"><button class="vsel" data-a="abrirSalva" data-id="${r.id}">${ic('route')}<span><b>${esc(r.destNome)}</b><small>de ${esc(r.origNome)} · ${fKmK(E.cumulative(E.decode(r.shape)).slice(-1)[0] / 1000)} · ${esc(r.veiculo || '')} · ${new Date(r.em).toLocaleDateString('pt-BR')}</small></span></button><button class="ib sm" data-a="apagarSalva" data-id="${r.id}">${ic('trash')}</button></div></li>`).join('')}</ul>` : '<p class="muted">Nenhuma rota salva. Calcule uma rota e toque em "Salvar offline".</p>'}`);
  }

  /* ================= conta, histórico e planos ================= */
  const PLANOS = {
    gratuito: { n: 'Gratuito', d: 'Navegação básica e recursos essenciais: carro e moto, voz, ocorrências da comunidade.' },
    premium: { n: 'Premium', d: 'Rotas avançadas (rápida, curta e segura com leitura de pavimento), mapas offline e recursos adicionais.' },
    profissional: { n: 'Profissional', d: 'Rotas especializadas para caminhões, carretas, prancha e veículos especiais, com restrições de peso e medidas.' }
  };
  function abrirConta() {
    if (!DB.on) { modal(`<h2>Conta</h2><p>O banco de dados ainda não foi ligado neste app. Tudo funciona, mas veículos, histórico e relatos ficam só neste aparelho.</p><p class="muted small">Para ligar: criar o projeto no Supabase e preencher o config.js (ver LEIA-ME).</p>${planosHTML()}`); return; }
    if (!S.user) {
      modal(`<h2>Entrar no XROTA</h2><form id="fLogin" class="f"><label>E-mail<input name="email" type="email" required autocomplete="email"></label><label>Senha<input name="senha" type="password" required minlength="6" autocomplete="current-password"></label><button class="btn red full">Entrar</button></form>
      <div class="acts"><button class="btn ghost" data-a="cadastro">Criar conta</button><button class="btn ghost" data-a="esqueci">Esqueci a senha</button></div>`);
      $('#fLogin').addEventListener('submit', async ev => { ev.preventDefault(); const f = ev.target; const { error } = await DB.sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.senha.value }); if (error) toast('E-mail ou senha incorretos'); else { fecharModal(); toast('Bem-vindo!'); } });
      return;
    }
    const p = S.perfil || {};
    modal(`<h2>Meu perfil</h2><form id="fPerfil" class="f"><label>Nome<input name="nome" value="${esc(p.nome || '')}" required></label><label>Telefone<input name="tel" type="tel" value="${esc(p.telefone || '')}"></label><label>E-mail<input value="${esc(S.user.email)}" disabled></label><button class="btn red full">Salvar perfil</button></form>
      <div class="acts col"><button class="btn ghost" data-a="historico">${ic('hist')}Histórico de viagens</button><button class="btn ghost" data-a="veiculos">${ic('truck')}Veículos cadastrados (${S.vehicles.length})</button><button class="btn ghost" data-a="sair">Sair da conta</button></div>${planosHTML(p.plano)}`);
    $('#fPerfil').addEventListener('submit', async ev => { ev.preventDefault(); const f = ev.target; const { error } = await DB.sb.from('profiles').update({ nome: f.nome.value.trim(), telefone: f.tel.value.trim() }).eq('id', S.user.id); if (error) toast('Não foi possível salvar'); else { toast('Perfil salvo'); DB.carregarPerfil(); } });
  }
  function planosHTML(atual) {
    atual = atual || 'gratuito';
    return `<h3>Planos</h3><div class="planos">${Object.keys(PLANOS).map(k => `<div class="plano ${k === atual ? 'on' : ''}"><b>${PLANOS[k].n}${k === atual ? ' · seu plano' : ''}</b><small>${PLANOS[k].d}</small></div>`).join('')}</div><p class="muted small">${CFG.COBRANCA_ATIVA ? '' : 'Fase de lançamento: todos os recursos estão liberados e não há cobrança.'}</p>`;
  }
  function abrirCadastro() {
    modal(`<h2>Criar conta</h2><form id="fCad" class="f"><label>Nome<input name="nome" required autocomplete="name"></label><label>Telefone<input name="tel" type="tel" required autocomplete="tel" placeholder="(93) 9 9999-9999"></label><label>E-mail<input name="email" type="email" required autocomplete="email"></label><label>Senha<input name="senha" type="password" required minlength="8" autocomplete="new-password"></label><button class="btn red full">Criar conta</button></form><p class="muted small">Ao criar a conta você concorda em compartilhar os relatos de ocorrência com os outros motoristas.</p>`);
    $('#fCad').addEventListener('submit', async ev => {
      ev.preventDefault(); const f = ev.target;
      const { error } = await DB.sb.auth.signUp({ email: f.email.value.trim(), password: f.senha.value, options: { data: { nome: f.nome.value.trim(), telefone: f.tel.value.trim() }, emailRedirectTo: location.origin + location.pathname } });
      if (error) toast(error.message.includes('registered') ? 'Este e-mail já tem conta' : 'Não foi possível criar a conta');
      else modal(`<h2>Quase lá</h2><p>Enviamos um e-mail de confirmação para <b>${esc(f.email.value)}</b>. Abra o link para ativar a conta.</p><button class="btn red full" data-a="fechar">Ok</button>`);
    });
  }
  function abrirEsqueci() {
    modal(`<h2>Recuperar senha</h2><form id="fEsq" class="f"><label>E-mail da conta<input name="email" type="email" required></label><button class="btn red full">Enviar link</button></form>`);
    $('#fEsq').addEventListener('submit', async ev => { ev.preventDefault(); await DB.sb.auth.resetPasswordForEmail(ev.target.email.value.trim(), { redirectTo: location.origin + location.pathname }); modal(`<h2>Verifique seu e-mail</h2><p>Se existir conta com esse e-mail, chegou um link para criar uma senha nova.</p><button class="btn red full" data-a="fechar">Ok</button>`); });
  }
  function abrirNovaSenha() {
    modal(`<h2>Nova senha</h2><form id="fNova" class="f"><label>Nova senha<input name="senha" type="password" minlength="8" required autocomplete="new-password"></label><button class="btn red full">Salvar</button></form>`);
    $('#fNova').addEventListener('submit', async ev => { ev.preventDefault(); const { error } = await DB.sb.auth.updateUser({ password: ev.target.senha.value }); if (error) toast('Não foi possível trocar a senha'); else { fecharModal(); toast('Senha alterada'); } });
  }
  async function abrirHistorico() {
    const h = await DB.viagens();
    modal(`<h2>Histórico de viagens</h2>${h.length ? `<ul class="plist">${h.map(t => `<li><div class="reg"><span><b>${esc(t.destino || 'Destino')}</b><small>${new Date(t.ini).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })} · ${nf(t.kmFeito || 0, 1)} km rodados de ${nf(t.kmPlan || 0, 0)} km · ${fT(t.dur || 0)}${t.ok ? ' · concluída' : ''}</small></span></div></li>`).join('')}</ul>` : '<p class="muted">Nenhuma viagem ainda.</p>'}`);
  }

  /* ================= menu, legenda, sobre ================= */
  /* ===== instalar o app (PWA) ===== */
  let pedidoInstalar = null;
  const instalado = () => { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } };
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); pedidoInstalar = e; });
  window.addEventListener('appinstalled', () => { pedidoInstalar = null; const b = $('#instBanner'); if (b) b.remove(); toast('XROTA instalado na tela do celular'); });
  function plataforma() {
    const u = navigator.userAgent || '';
    if (/iPhone|iPad|iPod/i.test(u) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return /CriOS|FxiOS|EdgiOS/i.test(u) ? 'ios-outro' : 'ios';
    if (/Android/i.test(u)) return /SamsungBrowser/i.test(u) ? 'samsung' : 'android';
    return 'pc';
  }
  async function instalar() {
    if (instalado()) { toast('O XROTA já está instalado neste aparelho'); return; }
    if (pedidoInstalar) { pedidoInstalar.prompt(); try { await pedidoInstalar.userChoice; } catch (e) { } pedidoInstalar = null; return; }
    const pf = plataforma();
    const passos = {
      ios: ['Abra este site no <b>Safari</b> (xrota.vercel.app).', 'Toque no botão <b>Compartilhar</b> (o quadrado com a seta para cima), na barra de baixo.', 'Role a lista e toque em <b>Adicionar à Tela de Início</b>.', 'Toque em <b>Adicionar</b>. O ícone do X aparece na tela do iPhone.'],
      'ios-outro': ['No iPhone, a instalação é feita pelo <b>Safari</b>.', 'Copie o endereço <b>xrota.vercel.app</b> e abra no Safari.', 'Toque em <b>Compartilhar</b> (quadrado com seta para cima) e depois em <b>Adicionar à Tela de Início</b>.', 'Toque em <b>Adicionar</b>.'],
      android: ['Abra este site no <b>Chrome</b> (xrota.vercel.app).', 'Toque no menu <b>⋮</b> (três pontinhos, no canto de cima).', 'Toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.', 'Confirme em <b>Instalar</b>. O ícone do X aparece junto com os outros apps.'],
      samsung: ['No navegador Samsung, toque no menu <b>☰</b> (embaixo, à direita).', 'Toque em <b>Adicionar página a</b> e depois em <b>Tela inicial</b>.', 'Confirme em <b>Adicionar</b>.'],
      pc: ['No Chrome ou no Edge, clique no ícone de <b>instalar</b> no fim da barra de endereço (um monitor com seta).', 'Clique em <b>Instalar</b>.', 'No celular: Android pelo Chrome (menu ⋮ → Instalar app) e iPhone pelo Safari (Compartilhar → Adicionar à Tela de Início).']
    }[pf];
    modal(`<div class="sobre"><img src="${LOGO}" alt="X"><h2>Instalar o XROTA</h2><p>Fica com ícone na tela, abre em tela cheia e funciona como aplicativo.</p></div>
      <ol class="inst">${passos.map(x => `<li>${x}</li>`).join('')}</ol>
      <p class="muted small">É grátis e não ocupa quase nada de espaço. Depois de instalado, abra o XROTA pelo ícone e permita o uso da localização para o GPS funcionar.</p>
      <button class="btn red full" data-a="fechar">Entendi</button>`);
  }
  function bannerInstalar() {
    if (instalado() || store.get('instFechado', false) || $('#instBanner')) return;
    const b = document.createElement('div'); b.id = 'instBanner'; b.className = 'instb';
    b.innerHTML = `<img src="${LOGO}" alt=""><span><b>Instale o XROTA</b><small>Ícone na tela e abre como aplicativo</small></span><button class="btn red" data-a="instalar">Instalar</button><button class="ib sm" data-a="fecharInst" aria-label="Fechar">${ic('x')}</button>`;
    document.body.appendChild(b);
  }
  setTimeout(bannerInstalar, 2500);
  function abrirMenu() {
    $('#drawer').innerHTML = `<div class="dbrand"><img src="${LOGO}" alt="X"><div><b>ROTA</b><small>${esc(CFG.SLOGAN)}</small></div></div>
      <nav>${(instalado() ? [] : [['instalar', 'dl', 'Instalar o app no celular']]).concat([['veiculos', 'truck', 'Meus veículos'], ['prefs', 'road', 'Anti-estrada de terra e navegação'], ['offline', 'offline', 'Mapas offline'], ['salvas', 'route', 'Rotas salvas'], ['historico', 'hist', 'Histórico de viagens'], ['conta', 'user', S.user ? 'Meu perfil e plano' : 'Entrar ou criar conta'], ['legenda', 'legend', 'Legenda do mapa'], ['sobre', 'star', 'Sobre o XROTA']]).map(([a, i, t]) => `<button data-a="${a}">${ic(i)}${t}</button>`).join('')}</nav>
      ${DEV}`;
    document.body.classList.add('menu');
  }
  const fecharMenu = () => document.body.classList.remove('menu');
  function abrirLegenda() {
    const P = S.prefs;
    modal(`<h2>Mapa</h2><div class="estilos"><button data-a="estilo" data-id="escuro" class="${P.tema === 'escuro' ? 'on' : ''}"><i class="em escuro"></i>Noite</button><button data-a="estilo" data-id="claro" class="${P.tema === 'claro' ? 'on' : ''}"><i class="em claro"></i>Dia</button><button data-a="estilo" data-id="satelite" class="${P.tema === 'satelite' ? 'on' : ''}"><i class="em sat"></i>Satélite</button></div>
      ${P.tema === 'satelite' ? '' : `<button class="tgl ${P.relevo !== false ? 'on' : ''}" data-a="relevo"><i class="em relevo"></i><span><b>Relevo</b><small>Sombra das serras e vales</small></span><em>${P.relevo !== false ? 'Ligado' : 'Desligado'}</em></button>`}
      <h2>Legenda</h2><h3>Pavimento da rota</h3><ul class="leg">${Object.keys(COR).map(c => `<li><i style="background:${COR[c]}"></i>${PAV[c]}</li>`).join('')}</ul><p class="muted small">Cinza quer dizer que o OpenStreetMap não informa o pavimento. O XROTA nunca chama esse trecho de asfalto.</p>
      <h3>Tipos de rodovia no mapa</h3><ul class="leg"><li><i style="background:${ROD.federal}"></i>Federal (BR)</li><li><i style="background:${ROD.estadual}"></i>Estadual (PA, MT, GO…)</li><li><i style="background:${ROD.vicinal}"></i>Vicinal e estrada de terra</li></ul>
      <p class="muted small">Pavimento das BRs: dado oficial do DNIT (SNV) quando disponível; demais vias: OpenStreetMap.</p>
      <h3>Comunidade</h3><ul class="leg">${Object.keys(RT).map(k => `<li><span class="ri" style="background:${RT[k].c}">${ic(RT[k].i)}</span>${esc(RT[k].n)} · vale ${RT[k].h >= 48 ? Math.round(RT[k].h / 24) + ' dias' : RT[k].h + ' h'}</li>`).join('')}</ul>
      <p class="muted small">Trânsito em tempo real: vem dos relatos de "Trânsito intenso" da comunidade. Um provedor pago de trânsito pode ser ligado depois, com autorização.</p>`);
  }
  function abrirSobre() {
    modal(`<div class="sobre"><img src="${LOGO}" alt="X"><h2>XROTA</h2><p>${esc(CFG.SLOGAN)}</p></div>
      <h3>De onde vêm os dados</h3><ul><li>Mapa e estradas: OpenStreetMap, colaboradores do OSM (licença ODbL), servidos pelo OpenFreeMap.</li><li>Rotas: motor Valhalla, com o perfil do seu veículo.</li><li>Pavimento, limites e postos: tags do OpenStreetMap lidas trecho a trecho.</li><li>Ocorrências: motoristas do XROTA.</li></ul>
      <p class="muted small">Dado ausente aparece como "sem dados". Sinalização na estrada sempre vale mais que o mapa.</p>${DEV}`);
  }

  /* ================= ações (cliques) ================= */
  document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-a]'); if (!b) { if (ev.target.id === 'modal') fecharModal(); if (ev.target.id === 'scrim') fecharMenu(); return; }
    const a = b.dataset.a, id = b.dataset.id;
    const acts = {
      fechar: fecharModal, menu: abrirMenu, instalar: () => { fecharMenu(); const bn = $('#instBanner'); if (bn) bn.remove(); instalar(); }, fecharInst: () => { store.set('instFechado', true); const bn = $('#instBanner'); if (bn) bn.remove(); }, veiculos: () => { fecharMenu(); abrirVeiculos(); }, prefs: () => { fecharMenu(); abrirPrefs(); }, offline: () => { fecharMenu(); abrirOffline(); },
      salvas: () => { fecharMenu(); abrirSalvas(); }, historico: () => { fecharMenu(); abrirHistorico(); }, conta: () => { fecharMenu(); abrirConta(); }, legenda: () => { fecharMenu(); abrirLegenda(); }, sobre: () => { fecharMenu(); abrirSobre(); },
      novoV: () => formVeiculo(), editV: () => formVeiculo(S.vehicles.find(v => v.id === id)),
      usarV: () => { S.vid = id; store.set('vid', id); fecharModal(); renderTopo(); if (S.tela === 'busca') renderBusca(); toast('Veículo: ' + veic().nome); if (S.plano && S.ultimoPlano) planejar(); },
      apagarV: async () => { S.vehicles = S.vehicles.filter(v => v.id !== id); store.set('vehicles', S.vehicles); if (S.vid === id) { S.vid = S.vehicles[0] ? S.vehicles[0].id : null; store.set('vid', S.vid); } try { await DB.apagarVeiculo(id); } catch (e) { /* ok */ } abrirVeiculos(); renderTopo(); },
      origGps: () => { S.orig = null; $('#inOrig').value = ''; toast('Origem: sua localização'); },
      pick: () => { S.picking = true; document.body.classList.add('picking'); toast('Toque no mapa para marcar o destino', 4000); },
      togPref: () => { S.prefs[b.dataset.k] = !S.prefs[b.dataset.k]; savePrefs(); b.classList.toggle('on'); },
      planejar, voltar: () => { S.plano = null; S.sel = null; limparRota(); renderBusca(); },
      verRota: () => { fecharModal(); const x = anMap.get(id); selecionar(x); marcarCartao(); }, selR: () => { selecionar(anMap.get(id)); marcarCartao(); },
      det: () => { const x = anMap.get(id); modal(cartaoRota(x, S.plano.opcoes.filter(o => o.a === x).map(o => o.modo), veic()) + DEV); }, verRej,
      semAltInfo: () => modal(`<h2>Sem alternativa asfaltada</h2><p>Para este destino não existe caminho sem estrada de terra conhecida. As rotas mostradas têm trechos sem pavimento, em amarelo no mapa.</p><p class="muted">Você vai ser avisado de novo antes de iniciar.</p><button class="btn red full" data-a="fechar">Entendi</button>`),
      tres: () => { S.tres = !S.tres; document.querySelector('[data-a="tres"]').classList.toggle('on', !!S.tres); if (S.nav) navCamera(true); else S.map.easeTo({ pitch: S.tres ? 62 : 0, bearing: S.tres ? -25 : 0, zoom: S.map.getZoom() + (S.tres ? .8 : -.8), duration: 900 }); toast(S.tres ? 'Mapa em 3D · arraste com dois dedos para girar' : 'Mapa em 2D'); }, iniciar: () => iniciar(anMap.get(id)),
      iniciarMesmo: () => { const x = anMap.get(id); x.__avisado = true; fecharModal(); comecarNav(x); },
      salvarRota: () => salvarRota(anMap.get(id)),
      encerrar: () => encerrarNav(false), voz: () => { S.prefs.voz = !S.prefs.voz; savePrefs(); renderNavBot(); toast(S.prefs.voz ? 'Voz ligada' : 'Voz desligada'); },
      reportar: abrirReportar, tipoRep: () => enviarRelato(b.dataset.k),
      votar: async () => { try { await DB.votar(id, +b.dataset.v); toast(+b.dataset.v > 0 ? 'Confirmação registrada' : 'Obrigado, vamos tirar do mapa quando outros confirmarem'); fecharModal(); $('#navAlert').hidden = true; carregarOcorrencias(); } catch (e) { toast(e.message === 'login' ? 'Entre na sua conta para confirmar' : 'Não foi possível registrar'); } },
      perto: () => perto(b.dataset.k), irPara: () => { const x = S._perto[+b.dataset.i]; fecharModal(); definirDestino({ nome: x.nome || 'Posto', det: '', p: x.p }); if (S.tela !== 'busca') renderBusca(); },
      baixarArea, atualizarReg: async () => { const r = store.get('regioes', []).find(x => x.id === id); fecharModal(); const res = await baixar(tilesBbox(r.box, 5, r.z1), r.nome, true); if (res) { const regs = store.get('regioes', []); const k = regs.find(x => x.id === id); k.em = Date.now(); store.set('regioes', regs); toast('Mapa atualizado: ' + r.nome); } },
      apagarReg: () => { store.set('regioes', store.get('regioes', []).filter(x => x.id !== id)); abrirOffline(); toast('Região removida da lista. Os arquivos saem ao apagar todos os mapas.'); },
      limparMapas: async () => { try { await caches.delete(MAPCACHE); } catch (e) { /* ok */ } store.set('regioes', []); fecharModal(); toast('Mapas baixados apagados'); },
      abrirSalva: () => { const r = store.get('rotas', []).find(x => x.id === id); const an = rotaSalvaParaAn(r); an.__id = 'r' + (++anId); anMap.set(an.__id, an); S.ultimoPlano = { o: r.o, d: r.d, origNome: r.origNome, destNome: r.destNome }; S.plano = { opcoes: [{ modo: 'segura', a: an }], rejeitadas: [], semAlternativa: false }; fecharModal(); selecionar(an); renderResultados(); },
      apagarSalva: () => { store.set('rotas', store.get('rotas', []).filter(x => x.id !== id)); abrirSalvas(); },
      cadastro: abrirCadastro, esqueci: abrirEsqueci, sair: async () => { await DB.sb.auth.signOut(); fecharModal(); toast('Você saiu da conta'); },
      recentrar: centralizar, local: centralizar, vchip: () => veic() ? abrirVeiculos() : formVeiculo(), contaTopo: abrirConta, legendaFab: abrirLegenda,
      estilo: () => { if (S.prefs.tema === id) return; S.prefs.tema = id; savePrefs(); trocarTema(); abrirLegenda(); },
      relevo: () => { S.prefs.relevo = S.prefs.relevo === false; savePrefs(); trocarTema(); abrirLegenda(); }
    };
    if (acts[a]) { ev.preventDefault(); acts[a](); }
  });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') { fecharModal(); fecharMenu(); } });

  /* ================= início ================= */
  function rede() {
    S.online = navigator.onLine; $('#net').hidden = S.online;
    if (S.online) { DB.enviarFila(); carregarOcorrencias(); }
  }
  async function boot() {
    document.documentElement.dataset.tema = S.prefs.tema;
    if (!S.vid && S.vehicles[0]) S.vid = S.vehicles[0].id;
    renderTopo(); renderBusca();
    addEventListener('online', rede); addEventListener('offline', rede); rede();
    if (!window.maplibregl) { $('#map').innerHTML = '<p class="semmapa">Não foi possível carregar o mapa. Abra o app com internet pelo menos uma vez.</p>'; return; }
    DB.init();
    try { await iniciarMapa(); } catch (e) { toast('Erro ao abrir o mapa'); }
    iniciarGPS();
    S.map.on('load', () => { carregarOcorrencias(); DB.assinar(() => carregarOcorrencias()); });
    setInterval(() => { if (S.online && !S.nav) carregarOcorrencias(); }, 5 * 60e3);
    if (!S.vehicles.length) setTimeout(() => { modal(`<div class="sobre"><img src="${LOGO}" alt="X"><h2>Bem-vindo ao XROTA</h2><p>${esc(CFG.SLOGAN)}</p></div><p>Para a rota ser certa para você, comece cadastrando o seu veículo: tipo, medidas e peso.</p><button class="btn red full" data-a="novoV">${ic('plus')}Cadastrar meu veículo</button>`); }, 600);
    const h = location.hash.match(/ponto=(-?[\d.]+),(-?[\d.]+)/); if (h) S.map.once('load', () => S.map.flyTo({ center: [+h[2], +h[1]], zoom: 15 }));
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
  }
  window.XR_APP = { S, planejar, navTick: () => navTick(), onFix };
  boot();
})();
/* painel de baixo: puxe para baixo para recolher e liberar o mapa; toque ou puxe para cima para abrir */
(function () {
  const sh = document.getElementById('sheet'); if (!sh) return;
  const PEEK = 92; let y0 = null, x0 = 0, dy = 0, startMini = false, arm = false, decidido = false, moveu = false;
  const setMini = on => { sh.classList.toggle('mini', on); sh.style.transform = ''; if (on && document.activeElement && sh.contains(document.activeElement)) document.activeElement.blur(); };
  sh.addEventListener('touchstart', e => {
    if (e.touches.length > 1) { y0 = null; return; }
    y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dy = 0; decidido = false; moveu = false;
    startMini = sh.classList.contains('mini'); arm = startMini || sh.scrollTop <= 0 || !!e.target.closest('.grab');
  }, { passive: true });
  sh.addEventListener('touchmove', e => {
    if (y0 == null || !arm) return;
    const t = e.touches[0]; dy = t.clientY - y0; const dx = t.clientX - x0;
    if (!decidido) { if (Math.abs(dy) < 6 && Math.abs(dx) < 6) return; decidido = true; if (Math.abs(dx) > Math.abs(dy) || (!startMini && dy < 0)) { arm = false; return; } }
    e.preventDefault(); moveu = true; sh.classList.add('drag');
    const base = startMini ? sh.offsetHeight - PEEK : 0;
    sh.style.transform = `translateY(${Math.max(0, base + dy)}px)`;
  }, { passive: false });
  const fim = () => {
    if (y0 == null) return; sh.classList.remove('drag');
    if (moveu) { if (!startMini) setMini(dy > 60); else setMini(!(dy < -30)); }
    y0 = null;
  };
  sh.addEventListener('touchend', fim); sh.addEventListener('touchcancel', fim);
  sh.addEventListener('click', e => {
    if (moveu) { moveu = false; e.stopPropagation(); e.preventDefault(); return; }
    if (sh.classList.contains('mini')) { e.stopPropagation(); e.preventDefault(); setMini(false); return; }
    if (e.target.closest('.grab')) setMini(true);
  }, true);
  new MutationObserver(() => setMini(false)).observe(sh, { childList: true });
})();
