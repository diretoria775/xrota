/* XROTA · painel administrativo
   Desenvolvimento · X DIGITAL · Inteligência Digital */
(function () {
  'use strict';
  const CFG = window.XR_CONFIG; const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = (x, d) => (+x || 0).toLocaleString('pt-BR', { maximumFractionDigits: d || 0 });
  const dt = s => s ? new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
  const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), 3000); };
  const DEV = '<div class="dev"><img src="assets/x-logo.webp" alt=""><div><small>Desenvolvimento</small><b>X DIGITAL</b><i>Inteligência Digital</i></div></div>';
  const TIPOS_V = { carro: 'Carro', suv: 'SUV', picape: 'Picape', moto: 'Moto', motoneta: 'Motoneta', caminhao: 'Caminhão', trucado: 'Trucado', carreta: 'Carreta', bitrem: 'Bitrem', rodotrem: 'Rodotrem', prancha: 'Prancha', onibus: 'Ônibus', agricola: 'Máq. agrícola', construcao: 'Máq. construção', especial: 'Especial' };

  if (!CFG.SUPABASE_URL || !CFG.SUPABASE_ANON_KEY) { $('#raiz').innerHTML = `<div class="login"><div class="sobre"><img src="assets/x-logo.webp" alt="X"><h2>XROTA · Admin</h2></div><p>O banco de dados ainda não foi ligado. Preencha SUPABASE_URL e SUPABASE_ANON_KEY no config.js (ver LEIA-ME).</p>${DEV}</div>`; return; }
  const sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);
  let aba = 'indicadores', dias = 30, tipos = [];

  async function inicio() {
    const { data } = await sb.auth.getSession();
    if (!data.session) return telaLogin();
    const { data: p } = await sb.from('profiles').select('*').eq('id', data.session.user.id).maybeSingle();
    if (!p || p.role !== 'admin' || !p.ativo) { $('#raiz').innerHTML = `<div class="login"><h2>Acesso restrito</h2><p>Esta conta não é administradora do XROTA.</p><button class="btn full" id="sair">Sair</button></div>`; $('#sair').onclick = async () => { await sb.auth.signOut(); inicio(); }; return; }
    const { data: t } = await sb.from('report_types').select('*').order('ordem'); tipos = t || [];
    casca(p);
  }
  function telaLogin() {
    $('#raiz').innerHTML = `<form class="login f" id="fl"><div class="sobre"><img src="assets/x-logo.webp" alt="X"><h2>XROTA · Admin</h2><p>Painel administrativo</p></div><label>E-mail<input name="e" type="email" required autocomplete="email"></label><label>Senha<input name="s" type="password" required autocomplete="current-password"></label><button class="btn red full">Entrar</button>${DEV}</form>`;
    $('#fl').onsubmit = async ev => { ev.preventDefault(); const { error } = await sb.auth.signInWithPassword({ email: ev.target.e.value.trim(), password: ev.target.s.value }); if (error) toast('E-mail ou senha incorretos'); else inicio(); };
  }
  const ABAS = [['indicadores', 'Indicadores'], ['usuarios', 'Usuários'], ['ocorrencias', 'Ocorrências'], ['categorias', 'Categorias'], ['relatorios', 'Relatórios'], ['config', 'Configurações']];
  function casca(p) {
    $('#raiz').innerHTML = `<div class="adm"><aside><div class="dbrand"><img src="assets/x-logo.webp" alt="X"><div><b>ROTA</b><small>Painel administrativo</small></div></div><nav>${ABAS.map(([k, t]) => `<button data-aba="${k}">${t}</button>`).join('')}</nav><p class="muted small" style="margin-top:12px">${esc(p.nome || '')}</p><button class="sbtn" id="sair">Sair</button>${DEV}</aside><main id="v"></main></div>`;
    document.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => { aba = b.dataset.aba; render(); });
    $('#sair').onclick = async () => { await sb.auth.signOut(); inicio(); };
    render();
  }
  function render() {
    document.querySelectorAll('[data-aba]').forEach(b => b.classList.toggle('on', b.dataset.aba === aba));
    ({ indicadores, usuarios, ocorrencias, categorias, relatorios, config })[aba]();
  }
  const periodo = () => `<select id="per">${[7, 30, 90, 365].map(d => `<option value="${d}" ${d === dias ? 'selected' : ''}>Últimos ${d} dias</option>`).join('')}</select>`;
  const ligaPer = () => { const s = $('#per'); if (s) s.onchange = () => { dias = +s.value; render(); }; };
  function barrasH(lista, rotulo, valor, sufixo) { const mx = Math.max(1, ...lista.map(valor)); return lista.length ? `<div class="hb">${lista.map(x => `<div><span>${esc(rotulo(x))}</span><i style="width:${valor(x) / mx * 100}%"></i><em>${nf(valor(x))}${sufixo || ''}</em></div>`).join('')}</div>` : '<p class="muted">Sem dados ainda.</p>'; }

  async function indicadores() {
    $('#v').innerHTML = '<p class="muted">Carregando indicadores…</p>';
    const { data: k, error } = await sb.rpc('admin_indicadores', { dias });
    if (error) { $('#v').innerHTML = `<p class="aviso">Erro: ${esc(error.message)}</p>`; return; }
    const pd = k.por_dia || []; const mx = Math.max(1, ...pd.map(d => d.rotas));
    $('#v').innerHTML = `<h1>Indicadores</h1><p class="sub">Uso do XROTA · <span class="tools" style="display:inline-flex;margin:0">${periodo()}</span></p>
      <div class="kp"><div><small>Total de usuários</small><b>${nf(k.usuarios)}</b><span>${nf(k.usuarios_novos)} novos no período</span></div><div><small>Usuários ativos</small><b>${nf(k.usuarios_ativos)}</b><span>abriram o app no período</span></div><div><small>Veículos cadastrados</small><b>${nf(k.veiculos)}</b></div><div><small>Rotas realizadas</small><b>${nf(k.rotas)}</b><span>${nf(k.rotas_periodo)} no período</span></div><div><small>Quilômetros navegados</small><b>${nf(k.km)}</b><span>${nf(k.km_periodo)} km no período</span></div><div><small>Ocorrências registradas</small><b>${nf(k.ocorrencias)}</b><span>${nf(k.ocorrencias_ativas)} ativas agora</span></div></div>
      <div class="g2"><div class="card"><h3>Rotas por dia</h3><div class="bars">${pd.map(d => `<div title="${d.dia}: ${d.rotas} rotas, ${d.km} km"><i style="height:${d.rotas / mx * 100}%"></i>${pd.length <= 31 ? d.dia.slice(8, 10) : ''}</div>`).join('')}</div></div>
      <div class="card"><h3>Regiões mais utilizadas</h3>${barrasH(k.regioes || [], x => x.uf, x => x.rotas, ' rotas')}</div>
      <div class="card"><h3>Cidades de destino</h3>${barrasH(k.cidades || [], x => x.cidade + (x.uf ? ' · ' + x.uf : ''), x => x.rotas)}</div>
      <div class="card"><h3>Veículos por tipo</h3>${barrasH(k.veiculos_tipo || [], x => TIPOS_V[x.tipo] || x.tipo, x => x.n)}</div>
      <div class="card"><h3>Ocorrências por tipo no período</h3>${barrasH(k.ocorrencias_tipo || [], x => (tipos.find(t => t.id === x.tipo) || {}).nome || x.tipo, x => x.n)}</div>
      <div class="card"><h3>Usuários por plano</h3>${barrasH(k.planos || [], x => x.plano, x => x.n)}<p class="muted small">${CFG.COBRANCA_ATIVA ? '' : 'Cobrança desligada: planos são só cadastro por enquanto.'}</p></div></div>`;
    ligaPer();
  }

  async function usuarios() {
    $('#v').innerHTML = `<h1>Usuários</h1><p class="sub">Papel, plano e bloqueio</p><div class="tools"><input id="q" placeholder="Buscar por nome ou telefone"></div><div class="card scroll"><table><thead><tr><th>Nome</th><th>Telefone</th><th>Cadastro</th><th>Último acesso</th><th>Papel</th><th>Plano</th><th>Situação</th></tr></thead><tbody id="tb"></tbody></table></div>`;
    const { data } = await sb.from('profiles').select('*').order('created_at', { ascending: false }).limit(2000);
    const lista = data || [];
    const desenha = () => {
      const q = $('#q').value.toLowerCase();
      $('#tb').innerHTML = lista.filter(u => ((u.nome || '') + (u.telefone || '')).toLowerCase().includes(q)).map(u => `<tr><td><b>${esc(u.nome)}</b></td><td>${esc(u.telefone || '—')}</td><td>${dt(u.created_at)}</td><td>${dt(u.ultimo_acesso)}</td>
        <td><select data-u="${u.id}" data-c="role">${['motorista', 'admin'].map(r => `<option ${u.role === r ? 'selected' : ''}>${r}</option>`).join('')}</select></td>
        <td><select data-u="${u.id}" data-c="plano">${['gratuito', 'premium', 'profissional'].map(r => `<option ${u.plano === r ? 'selected' : ''}>${r}</option>`).join('')}</select></td>
        <td><select data-u="${u.id}" data-c="ativo"><option value="true" ${u.ativo ? 'selected' : ''}>Ativo</option><option value="false" ${!u.ativo ? 'selected' : ''}>Bloqueado</option></select></td></tr>`).join('') || '<tr><td colspan="7" class="muted">Nenhum usuário</td></tr>';
      document.querySelectorAll('#tb select').forEach(s => s.onchange = async () => {
        const c = s.dataset.c, v = c === 'ativo' ? s.value === 'true' : s.value;
        const { error } = await sb.rpc('admin_set_usuario', { uid: s.dataset.u, novo_role: c === 'role' ? v : null, novo_plano: c === 'plano' ? v : null, novo_ativo: c === 'ativo' ? v : null });
        if (error) toast('Erro: ' + error.message); else { toast('Usuário atualizado'); const u = lista.find(x => x.id === s.dataset.u); u[c] = v; }
      });
    };
    $('#q').oninput = desenha; desenha();
  }

  async function ocorrencias() {
    $('#v').innerHTML = `<h1>Ocorrências</h1><p class="sub">Relatos da comunidade</p><div class="tools"><select id="ft"><option value="">Todos os tipos</option>${tipos.map(t => `<option value="${t.id}">${esc(t.nome)}</option>`).join('')}</select><select id="fs"><option value="ativo">Ativas</option><option value="resolvido">Resolvidas</option><option value="removido">Removidas</option><option value="">Todas</option></select></div><div class="card scroll"><table><thead><tr><th>Tipo</th><th>Detalhe</th><th>Local</th><th>Criada</th><th>Vale até</th><th>Votos</th><th>Situação</th><th></th></tr></thead><tbody id="tb"><tr><td colspan="8" class="muted">Carregando…</td></tr></tbody></table></div>`;
    const carrega = async () => {
      let q = sb.from('reports').select('id,tipo,lat,lon,descricao,status,confirmacoes,negacoes,created_at,expires_at').order('created_at', { ascending: false }).limit(500);
      if ($('#ft').value) q = q.eq('tipo', $('#ft').value); if ($('#fs').value) q = q.eq('status', $('#fs').value);
      const { data } = await q;
      $('#tb').innerHTML = (data || []).map(r => `<tr><td><b>${esc((tipos.find(t => t.id === r.tipo) || {}).nome || r.tipo)}</b></td><td>${esc(r.descricao || '—')}</td><td><a href="index.html#ponto=${r.lat},${r.lon}" target="_blank" rel="noopener">${r.lat.toFixed(4)}, ${r.lon.toFixed(4)}</a></td><td>${dt(r.created_at)}</td><td>${dt(r.expires_at)}</td><td>+${r.confirmacoes} / −${r.negacoes}</td><td><span class="st ${r.status}">${r.status}</span></td>
        <td style="white-space:nowrap">${r.status !== 'ativo' ? `<button class="sbtn" data-r="${r.id}" data-s="ativo">Reativar</button>` : `<button class="sbtn" data-r="${r.id}" data-s="resolvido">Resolver</button> <button class="sbtn red" data-r="${r.id}" data-s="removido">Remover</button>`}</td></tr>`).join('') || '<tr><td colspan="8" class="muted">Nenhuma ocorrência</td></tr>';
      document.querySelectorAll('[data-r]').forEach(b => b.onclick = async () => { const { error } = await sb.from('reports').update({ status: b.dataset.s }).eq('id', b.dataset.r); if (error) toast('Erro: ' + error.message); else { toast('Ocorrência atualizada'); carrega(); } });
    };
    $('#ft').onchange = carrega; $('#fs').onchange = carrega; carrega();
  }

  function categorias() {
    $('#v').innerHTML = `<h1>Categorias de ocorrência</h1><p class="sub">Nome, validade e cor de cada tipo que o motorista pode reportar</p><div class="card scroll"><table><thead><tr><th>Código</th><th>Nome</th><th>Validade (horas)</th><th>Cor</th><th>Ativa</th><th></th></tr></thead><tbody>${tipos.map(t => `<tr data-t="${t.id}"><td>${esc(t.id)}</td><td><input data-c="nome" value="${esc(t.nome)}"></td><td><input data-c="validade_horas" type="number" min="1" value="${t.validade_horas}" style="width:100px"></td><td><input data-c="cor" type="color" value="${esc(t.cor || '#ff2a2a')}" style="width:60px;padding:2px"></td><td><select data-c="ativo"><option value="true" ${t.ativo ? 'selected' : ''}>Sim</option><option value="false" ${!t.ativo ? 'selected' : ''}>Não</option></select></td><td><button class="sbtn red" data-salvar="${t.id}">Salvar</button></td></tr>`).join('')}</tbody></table></div>
      <div class="card" style="margin-top:14px"><h3>Nova categoria</h3><form id="nc" class="tools"><input name="id" required pattern="[a-z_]{3,20}" placeholder="código (ex.: neblina)"><input name="nome" required placeholder="Nome"><input name="h" type="number" min="1" required placeholder="Validade em horas"><button class="sbtn red">Adicionar</button></form><p class="muted small">Categorias novas aparecem no app com o ícone de alerta padrão.</p></div>`;
    document.querySelectorAll('[data-salvar]').forEach(b => b.onclick = async () => {
      const tr = b.closest('tr'); const g = c => tr.querySelector(`[data-c="${c}"]`).value;
      const { error } = await sb.from('report_types').update({ nome: g('nome'), validade_horas: +g('validade_horas'), cor: g('cor'), ativo: g('ativo') === 'true' }).eq('id', tr.dataset.t);
      if (error) toast('Erro: ' + error.message); else { toast('Categoria salva'); const { data } = await sb.from('report_types').select('*').order('ordem'); tipos = data || tipos; }
    });
    $('#nc').onsubmit = async ev => { ev.preventDefault(); const f = ev.target; const { error } = await sb.from('report_types').insert({ id: f.id.value, nome: f.nome.value, validade_horas: +f.h.value, icone: 'warn', cor: '#ff2a2a', ordem: tipos.length + 1 }); if (error) toast('Erro: ' + error.message); else { const { data } = await sb.from('report_types').select('*').order('ordem'); tipos = data || tipos; categorias(); toast('Categoria criada'); } };
  }

  async function relatorios() {
    $('#v').innerHTML = `<h1>Relatórios de utilização</h1><p class="sub"><span class="tools" style="display:inline-flex;margin:0">${periodo()}</span></p><div class="card scroll"><p class="muted">Carregando…</p></div>`;
    ligaPer();
    const { data: k, error } = await sb.rpc('admin_indicadores', { dias });
    if (error) { $('#v .card').innerHTML = `<p class="aviso">Erro: ${esc(error.message)}</p>`; return; }
    const pd = k.por_dia || [];
    const csv = 'dia;rotas;km;ocorrencias;cadastros\n' + pd.map(d => [d.dia, d.rotas, d.km, d.ocorrencias, d.cadastros].join(';')).join('\n');
    $('#v .card').innerHTML = `<div class="tools"><button class="sbtn red" id="cp">Copiar tabela (CSV)</button></div><table><thead><tr><th>Dia</th><th>Rotas</th><th>Km navegados</th><th>Ocorrências</th><th>Cadastros</th></tr></thead><tbody>${pd.slice().reverse().map(d => `<tr><td>${new Date(d.dia + 'T12:00').toLocaleDateString('pt-BR')}</td><td>${nf(d.rotas)}</td><td>${nf(d.km)}</td><td>${nf(d.ocorrencias)}</td><td>${nf(d.cadastros)}</td></tr>`).join('')}</tbody><tfoot><tr><th>Total</th><th>${nf(pd.reduce((a, d) => a + d.rotas, 0))}</th><th>${nf(pd.reduce((a, d) => a + d.km, 0))}</th><th>${nf(pd.reduce((a, d) => a + d.ocorrencias, 0))}</th><th>${nf(pd.reduce((a, d) => a + d.cadastros, 0))}</th></tr></tfoot></table>`;
    $('#cp').onclick = async () => { try { await navigator.clipboard.writeText(csv); toast('Tabela copiada. Cole no Excel ou Google Planilhas.'); } catch (e) { toast('Não foi possível copiar'); } };
  }

  async function config() {
    const { data } = await sb.from('app_settings').select('*');
    const aviso = ((data || []).find(x => x.chave === 'aviso_global') || {}).valor || {};
    $('#v').innerHTML = `<h1>Configurações</h1><p class="sub">Ajustes que valem para todos os usuários</p>
      <div class="card"><h3>Aviso para todos os motoristas</h3><p class="muted small">Aparece uma vez quando o app abre. Deixe em branco para não mostrar.</p><form id="fa" class="f"><input name="t" maxlength="200" value="${esc(aviso.texto || '')}" placeholder="Ex.: BR-163 com obras no km 900 esta semana"><button class="btn red">Salvar aviso</button></form></div>
      <div class="card" style="margin-top:14px"><h3>Planos e cobrança</h3><p>Cobrança: <b>${CFG.COBRANCA_ATIVA ? 'ligada' : 'desligada'}</b>. Os planos Gratuito, Premium e Profissional já estão no cadastro de cada usuário. A cobrança real só vai ser ligada com a sua autorização, junto com a escolha do meio de pagamento.</p></div>
      <div class="card" style="margin-top:14px"><h3>Servidores</h3><table><tbody><tr><td>Rotas (Valhalla)</td><td>${esc(CFG.VALHALLA_URL)}</td></tr><tr><td>Dados de estrada (Overpass)</td><td>${esc(CFG.OVERPASS_URL)}</td></tr><tr><td>Busca de endereços</td><td>${esc(CFG.NOMINATIM_URL)}</td></tr><tr><td>Mapa</td><td>${esc(CFG.MAP_STYLES[0])}</td></tr><tr><td>Trânsito pago</td><td>${CFG.TRAFFIC_PROVIDER ? esc(CFG.TRAFFIC_PROVIDER) : 'Desligado'}</td></tr></tbody></table><p class="muted small">Esses endereços ficam no config.js do app.</p></div>`;
    $('#fa').onsubmit = async ev => { ev.preventDefault(); const { error } = await sb.from('app_settings').upsert({ chave: 'aviso_global', valor: { texto: ev.target.t.value.trim() }, atualizado_em: new Date().toISOString() }); toast(error ? 'Erro: ' + error.message : 'Aviso salvo'); };
  }

  inicio();
})();
