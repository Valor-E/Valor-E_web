(function (DB) {
/* ui.js — OPTIMUS 2.0: Dashboard · Capacidade · Indicador · Objetivos/ICV · Monitoramento (modelo SISREL) */
(function (w) {
  'use strict';
  var UI = w.UI = {};

  function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function pct(v, c) { return v == null || isNaN(v) ? '—' : (v * 100).toFixed(c == null ? 1 : c).replace('.', ',') + '%'; }
  function num(v, c) { return v == null || isNaN(v) ? '—' : (+v).toFixed(c == null ? 2 : c).replace('.', ','); }
  function badge(s, cls) { return '<span class="badge badge-' + (cls || 'muted') + '">' + h(s || '—') + '</span>'; }
  function badgeAbc(c) { return c ? '<span class="badge badge-abc-' + String(c).toLowerCase() + '">' + h(c) + '</span>' : ''; }
  function kpi(t, v, sub, cls) {
    return '<div class="card-kpi ' + (cls || '') + '"><div class="kpi-label">' + h(t) + '</div><div class="kpi-valor">' + v + '</div>' + (sub ? '<div class="kpi-sub">' + sub + '</div>' : '') + '</div>';
  }
  function val(id) { var el = document.getElementById(id); return el ? el.value : ''; }
  function ajuda(t) { return '<p class="ajuda">' + t + '</p>'; }
  var CLS = { ok: 'ok', atencao: 'warn', critico: 'err', 'sem-dados': 'muted' };
  function chip(k, femin) {
    var r = femin ? MET.ROTULO_F : MET.ROTULO;
    return '<span class="status-chip st-' + h(k) + '"><i class="dot"></i>' + h(r[k] || r['sem-dados']) + '</span>';
  }
  function chipRisco(k) { return '<span class="status-chip st-' + h(k) + '">Risco ' + h(MET.RISCO[k] || '—').toLowerCase() + '</span>'; }
  function fmtVal(v, uni) { return v == null ? '—' : num(v, 2) + (uni ? ' ' + h(uni) : ''); }
  function lastId() { return (DB.one('SELECT last_insert_rowid() id') || {}).id; }
  function norm(s) { return String(s || '').trim().toLowerCase(); }

  /* ---------- navegação ---------- */
  var SUB_VAL = [['dashboard', '#/valor', 'bi-diagram-3', 'Desdobramento'], ['ciclos', '#/valor/ciclos', 'bi-calendar-range', 'Ciclos e metas'], ['monitoramento', '#/valor/monitoramento', 'bi-activity', 'Monitoramento'], ['relatorio', '#/valor/relatorio', 'bi-file-earmark-text', 'Relatório'], ['validacao', '#/valor/validacao', 'bi-patch-check', 'Verificação']];
  var SUB_IND = [['lista', '#/indicadores', 'bi-list-ul', 'Indicadores'], ['relind', '#/relindicadores', 'bi-file-earmark-bar-graph', 'Relatório de indicadores']];
  function sub(lista, ativo) { return '<div class="subnav no-print"><div class="subnav-in">' + lista.map(function (x) { return '<a href="' + x[1] + '" class="' + (ativo === x[0] ? 'ativo' : '') + '"><i class="bi ' + x[2] + '"></i> ' + x[3] + '</a>'; }).join('') + '</div></div>'; }
  UI.sub = sub; UI.SUB_IND = SUB_IND;
  function topo() { return ''; }
  /** Botões de ação do Valor Estratégico viram ícones (o texto continua como dica e para leitores de tela). */
  var ICONES_BTN = [[/^\+/, 'plus-lg'], [/^Editar/, 'pencil'], [/^Excluir/, 'trash'], [/^Retirar/, 'box-arrow-left'], [/^Inativar/, 'toggle-off'], [/^Ativar/, 'toggle-on'], [/^Registro/, 'journal-plus'], [/^Meta/, 'bullseye'], [/^(\u2696|Pesos|Calcular pesos dos)/, 'sliders']];
  function iconizar(html) {
    return html.replace(/<button type="button"((?:(?!<\/button>)[^>])*)>([^<]{2,60})<\/button>/g, function (m, attrs, txt) {
      if (/id="chip_|btn-fechar|vmodal/.test(attrs) || !/onclick=/.test(attrs)) return m;
      var t = txt.trim(), ic = null; ICONES_BTN.forEach(function (r) { if (!ic && r[0].test(t)) ic = r[1]; });
      if (!ic) return m;
      var rot = t.replace(/^[+\u2696]\s*/, '').replace(/^./, function (c) { return c.toUpperCase(); });
      attrs = attrs.replace(/\s+title="[^"]*"/, '');
      return '<button type="button"' + (/class="/.test(attrs) ? attrs.replace(/class="/, 'class="btn-ic ') : attrs + ' class="btn-ic"') + ' title="' + h(rot) + '" aria-label="' + h(rot) + '"><i class="bi bi-' + ic + '"></i></button>';
    });
  }
  function pagina(ativo, html) {
    /* Valor Estratégico usa botões com texto (sem ícones isolados); só a coluna Ações dos indicadores usa ícones */
    var s = ativo === 'indicadores' ? '' : (ativo === 'lista' || ativo === 'relind') ? sub(SUB_IND, ativo) : sub(SUB_VAL, ativo);
    var tit = (ativo === 'indicadores' || ativo === 'lista' || ativo === 'relind') ? '' : '<div class="veb-tit"><span>Valor Estratégico Baseado em Capacidades</span> – VEB-C</div>';
    return s + '<main class="pagina val-host">' + tit + html + '</main>';
  }
  function parseHash() {
    var raw = (location.hash || '#/valor').replace(/^#/, ''), parts = raw.split('?'), q = {};
    if (parts[1]) parts[1].split('&').forEach(function (p) { var kv = p.split('='); q[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || ''); });
    return { path: parts[0] || '/', q: q };
  }
  /* eslint-disable-next-line security/detect-possible-timing-attacks -- comparação de rota (location.hash), não de segredo */
  function ir(hash) { if (location.hash === hash) rota(); else location.hash = hash; }
  try { w.DB.migracao('valor-002-planos-5w2h', function () { w.DB.db.run("CREATE TABLE IF NOT EXISTS va_planos (id INTEGER PRIMARY KEY AUTOINCREMENT, objetivo_id INTEGER NOT NULL, ciclo_id INTEGER, titulo TEXT NOT NULL, o_que TEXT, por_que TEXT, onde TEXT, quando_inicio TEXT, quando_fim TEXT, quem TEXT, como TEXT, quanto TEXT, status TEXT DEFAULT 'Planejada', criado_em TEXT DEFAULT CURRENT_TIMESTAMP)"); }); } catch (e) {}

  /* Capacidades compartilhadas entre objetivos (legado): clona capacidade + dimensões para cada vínculo extra. */
  try {
    w.DB.migracao('valor-003-cap-exclusiva-oe', function () {
      var dups = [];
      try {
        dups = DB.rows('SELECT capacidade_id, COUNT(*) n FROM objetivo_capacidades GROUP BY capacidade_id HAVING n > 1') || [];
      } catch (e0) { dups = []; }
      dups.forEach(function (d) {
        var links = DB.rows('SELECT * FROM objetivo_capacidades WHERE capacidade_id=? ORDER BY id', [d.capacidade_id]) || [];
        if (links.length < 2) return;
        var cap = DB.one('SELECT * FROM capacidades WHERE id=?', [d.capacidade_id]);
        if (!cap) return;
        // mantém o primeiro vínculo; clona para os demais objetivos
        for (var i = 1; i < links.length; i++) {
          var lk = links[i];
          var base = String(cap.codigo || 'CAP'), cod = base + '-OE' + lk.objetivo_id, nSuf = 2;
          while (DB.one('SELECT id FROM capacidades WHERE lower(codigo)=?', [cod.toLowerCase()])) {
            cod = base + '-OE' + lk.objetivo_id + '-' + nSuf; nSuf++;
          }
          DB.run("INSERT INTO capacidades (codigo, nome, descricao, status) VALUES (?,?,?,?)", [cod, cap.nome, cap.descricao || '', cap.status || 'ativo']);
          var newCap = DB.lastId() || (DB.one('SELECT id FROM capacidades WHERE lower(codigo)=? ORDER BY id DESC LIMIT 1', [cod.toLowerCase()]) || {}).id;
          if (!newCap) return;
          DB.run('UPDATE objetivo_capacidades SET capacidade_id=? WHERE id=?', [newCap, lk.id]);
          // clona dimensões (fatores) e vínculos de indicadores
          var fats = DB.rows('SELECT * FROM fatores_determinantes WHERE capacidade_id=?', [d.capacidade_id]) || [];
          fats.forEach(function (f) {
            DB.run("INSERT INTO fatores_determinantes (capacidade_id, codigo, nome, descricao, status, essencial) VALUES (?,?,?,?,?,?)",
              [newCap, f.codigo, f.nome, f.descricao || '', f.status || 'ativo', f.essencial ? 1 : 0]);
            var newF = DB.lastId() || (DB.one('SELECT id FROM fatores_determinantes WHERE capacidade_id=? AND lower(codigo)=? ORDER BY id DESC LIMIT 1', [newCap, String(f.codigo || '').toLowerCase()]) || {}).id;
            if (!newF) return;
            var inds = DB.rows('SELECT * FROM indicador_fatores WHERE fator_id=?', [f.id]) || [];
            inds.forEach(function (x) {
              try { DB.run('INSERT INTO indicador_fatores (indicador_id, fator_id, grh) VALUES (?,?,?)', [x.indicador_id, newF, x.grh]); } catch (eI) {}
            });
          });
        }
      });
    });
  } catch (eMig) {}

  function openModal(html, opts) {
    fechar();
    var w = document.createElement('div'); w.id = 'mdlw'; w.className = 'val-host'; w.style.cssText = 'display:contents;background:none;height:auto';
    var d = document.createElement('div'); d.id = 'mdl'; d.className = 'vmodal active';
    /* html-seguro: openModal(): html montado por modal(), que escapa o título; corpo dos chamadores usa h() para dados; ids inteiros */
    d.innerHTML = '<div class="vmodal-content' + (opts && opts.wide ? ' vvmodal-content-wide' : '') + (opts && opts.xwide ? ' vvmodal-content-xwide' : '') + '">' + html + '</div>';
    d.addEventListener('mousedown', function (e) { d._dn = (e.target === d); });
    d.addEventListener('click', function (e) { if (e.target === d && d._dn) fechar(); });
    w.appendChild(d); document.body.appendChild(w);
  }
  function fechar() { var m = document.getElementById('mdlw'); if (m) m.remove(); m = document.getElementById('mdl'); if (m) m.remove(); }
  function modal(titulo, corpo, okAttr, rotuloOk) {
    return '<div class="vmodal-hd"><h2>' + h(titulo) + '</h2><button type="button" class="btn-fechar" data-on-click="UI.fechar()" title="Fechar">×</button></div>' +
      '<div class="vmodal-bd">' + corpo + '</div><div class="vmodal-ft"><button type="button" class="btn btn-outline" data-on-click="UI.fechar()">Cancelar</button>' +
      (okAttr ? '<button type="button" class="btn" ' + okAttr + '>' + (rotuloOk || 'Salvar') + '</button>' : '') + '</div>';
  }
  UI.fechar = fechar;
  function persistirERota() { DB.persistir(); fechar(); rota(); }

  /* ---------- cálculo de situação dos cards (regra SISREL: pior indicador) ---------- */
  function statusCap(res) {
    var c = res.contadores;
    return c.critico ? 'critico' : c.atencao ? 'atencao' : c.ok ? 'ok' : 'sem-dados';
  }

  /* ====================== DASHBOARD ====================== */
  function cardCap(c) {
    var res = M_ihc(c.id), st = statusCap(res), obj = MET.objetivoDaCapacidade(c.id);
    var cont = res.contadores;
    return '<div class="classe-card st-' + st + '" data-on-click="Delegado.ir(\'#/valor/capacidade?id=' + c.id + '\')" tabindex="0">' +
      '<div class="cc-top"><span class="cc-cod">' + h(c.codigo) + '</span>' + chip(st, true) + '</div>' +
      '<h3 class="cc-nome">' + h(c.nome) + '</h3>' +
      '<div class="cc-obj">' + (obj ? 'Objetivo: <b>' + h(obj.codigo) + '</b>' + (obj.nome && norm(obj.nome) !== norm(obj.codigo) ? ' — ' + h(obj.nome) : '') : '<span class="muted">Sem objetivo estratégico vinculado</span>') + '</div>' +
      (c.descricao ? '<div class="cc-desc">' + h(c.descricao) + '</div>' : '') +
      '<div class="cc-meta"><div><span>IHC</span><b>' + pct(res.ihc) + '</b></div><div><span>Grau de risco</span><b>' + (st === 'sem-dados' ? '—' : h(MET.RISCO[st])) + '</b></div>' +
      '<div><span>Dimensões</span><b>' + res.dims.length + '</b></div><div><span>Indicadores</span><b>' + res.totalInds + '</b></div></div>' +
      '<div class="cc-cont">' + (cont.ok ? '<span class="st-ok">' + cont.ok + ' em conformidade</span>' : '') + (cont.atencao ? '<span class="st-atencao">' + cont.atencao + ' em atenção</span>' : '') + (cont.critico ? '<span class="st-critico">' + cont.critico + ' crítico(s)</span>' : '') + '</div>' +
      '<div class="cc-acoes" data-on-click="event.stopPropagation()"><button type="button" class="btn btn-sm btn-outline" data-on-click="UI.formCapacidade(' + c.id + ')">Editar</button> ' +
      '<button type="button" class="btn btn-sm btn-danger" data-on-click="UI.excluirCapacidade(' + c.id + ')">Excluir</button></div></div>';
  }
  function M_ihc(id) { return MET.ihcCapacidade(id); }

  /* ---------- CRUD capacidade ---------- */
  function objetivosDatalist() {
    /* sql-seguro: Vig.condObj() só devolve inteiros (ids coagidos com parseInt) ou 1=1 — ver vigencia.js */
    return '<datalist id="dl_obj">' + DB.rows("SELECT codigo, nome FROM objetivos_estrategicos WHERE status='ativo' AND " + Vig.condObj('id') + " ORDER BY codigo").map(function (o) {
      var label = (norm(o.nome) === norm(o.codigo) || !o.nome) ? o.codigo : (o.codigo + ' — ' + o.nome);
      return '<option value="' + h(label) + '"></option>';
    }).join('') + '</datalist>';
  }
  function labelObjetivo(o) {
    if (!o) return '';
    if (!o.nome || norm(o.nome) === norm(o.codigo)) return o.codigo;
    return o.codigo + ' — ' + o.nome;
  }
  /** Lista de escolha: objetivos cadastrados no Planejamento Estratégico (agrupados por perspectiva). */
  function seletorObjetivo(atual) {
    var lista = window.Mapa ? window.Mapa.objetivosParaEscolha() : [];
    if (!lista.length) return '<div class="muted" style="padding:8px 0">Nenhum objetivo estratégico cadastrado. Cadastre os objetivos no módulo <a href="#/estrategia" data-on-click="UI.fechar && UI.fechar()">Planejamento Estratégico</a> e volte aqui.</div><input type="hidden" id="f_obj" value="">';
    var grupos = [], idx = {};
    lista.forEach(function (x) { if (!idx[x.grupo]) { idx[x.grupo] = []; grupos.push(x.grupo); } idx[x.grupo].push(x); });
    return '<select id="f_obj"><option value="">— escolha o objetivo estratégico —</option>' + grupos.map(function (g) {
      return '<optgroup label="' + h(g) + '">' + idx[g].map(function (x) { return '<option value="' + h(x.codigo) + '"' + (atual && atual.codigo === x.codigo ? ' selected' : '') + '>' + h(x.codigo + ' — ' + x.nome) + '</option>'; }).join('') + '</optgroup>';
    }).join('') + '</select><small class="muted">A lista vem do módulo <a href="#/estrategia">Planejamento Estratégico</a>.</small>';
  }
  /** Cadastro da capacidade em página própria (mesmo padrão dos cadastros de projeto, processo e risco). */
  UI.formCapacidade = function (id) { w.Nav.ir('#/valor/capacidade-form?id=' + (id || 0)); };
  function capEstado(d, id, salvo) {
    var st = document.getElementById('capSt'); if (st) st.textContent = salvo ? 'Salvo ✓' : 'Alterações não salvas…';
    ['capAbrir', 'capDel'].forEach(function (b) { var e = document.getElementById(b); if (e) e.disabled = !id; });
    var ab = document.getElementById('capAbrir'); if (ab && id) { ab.setAttribute('href', '#/valor/capacidade?id=' + id); ab.classList.remove('disabled'); }
    var t = document.getElementById('capTitulo'); if (t) t.textContent = id ? (val('c_nome').trim() || 'Editar capacidade') : 'Nova capacidade';
  }
  UI.paginaFormCapacidade = function (q) {
    var id = parseInt(q.id, 10) || 0, r = id ? DB.one('SELECT * FROM capacidades WHERE id=?', [id]) : null;
    if (id && !r) { w.Nav.ir('#/valor'); return ''; }
    if (!r) r = { codigo: '', nome: '', descricao: '' };
    var o = id ? MET.objetivoDaCapacidade(id) : (parseInt(q.objetivo, 10) ? DB.one('SELECT * FROM objetivos_estrategicos WHERE id=?', [parseInt(q.objetivo, 10)]) : null), voltaObj = o ? '#/valor/objetivo?id=' + o.id : '#/valor';
    setTimeout(function () { var d = document.getElementById('formCap'); if (!d) return; var marca = function () { capEstado(d, parseInt(d.getAttribute('data-id'), 10) || 0, false); }; d.addEventListener('input', marca); d.addEventListener('change', marca); }, 30);
    return '<div class="pagina fpg" id="formCap" data-id="' + h(id) + '" data-volta="' + h(voltaObj) + '" data-novo-obj="' + (!id && o ? 1 : 0) + '"><div class="d-flex align-items-center gap-2 mb-3 flex-wrap"><a class="btn btn-outline-secondary btn-sm" href="' + voltaObj + '"><i class="bi bi-arrow-left"></i> ' + (o ? 'Objetivo ' + h(o.codigo) : 'Valor estratégico') + '</a>' +
      '<h5 class="mb-0 flex-grow-1" id="capTitulo" style="color:var(--verde-esc)">' + (id ? h(r.nome) : 'Nova capacidade') + '</h5><span class="ajuda" id="capSt">Pronto</span>' +
      '<button class="btn btn-success btn-sm" data-on-click="UI.capFormSalvar()"><i class="bi bi-save"></i> Salvar</button>' +
      '<a class="btn btn-outline-primary btn-sm' + (id ? '' : ' disabled') + '" id="capAbrir" href="' + (id ? '#/valor/capacidade?id=' + id : '#') + '" title="Dimensões, indicadores e situação da capacidade"><i class="bi bi-diagram-3"></i> Abrir capacidade</a>' +
      '<button class="btn btn-outline-danger btn-sm" id="capDel" data-on-click="UI.capFormExcluir()" ' + (id ? '' : 'disabled') + '><i class="bi bi-trash"></i> Excluir</button></div>' +
      '<div class="cartao mb-3"><h2><span class="passo">1</span><i class="bi bi-diagram-3"></i> Identificação da capacidade</h2><div class="corpo"><div class="row g-3">' +
      '<div class="col-md-3 campo"><label>Código *</label><input class="form-control" id="c_cod" maxlength="30" value="' + h(r.codigo) + '" placeholder="Ex.: CAP-01" autocomplete="off"></div>' +
      '<div class="col-md-9 campo"><label>Nome da capacidade *</label><input class="form-control" id="c_nome" maxlength="300" value="' + h(r.nome) + '" placeholder="Ex.: Atendimento digital integrado" autocomplete="off"></div>' +
      '<div class="col-12 campo"><label>Descrição <span class="muted">(opcional)</span></label><textarea class="form-control" id="c_desc" rows="3">' + h(r.descricao || '') + '</textarea></div></div></div></div>' +
      '<div class="cartao mb-3"><h2><span class="passo">2</span><i class="bi bi-bullseye"></i> Vínculo com o objetivo estratégico</h2><div class="corpo"><div class="campo"><label>Objetivo estratégico que impacta *</label>' +
      seletorObjetivo(o).replace('<select id="f_obj"', '<select class="form-select" id="c_obj"').replace('<input type="hidden" id="f_obj"', '<input type="hidden" id="c_obj"') + '</div></div></div>' +
      (id ? '' : '<div class="ajuda">Depois de salvar, as dimensões e os indicadores são cadastrados no desdobramento do objetivo (ou em <b>Abrir capacidade</b>).</div>') + '</div>';
  };
  function resolverObjetivo(txt) {
    txt = String(txt || '').trim(); if (!txt) return null;
    var parts = txt.split(/\s+[—–-]\s+/);
    var cod = parts[0].trim();
    var nome = parts.slice(1).join(' — ').trim();
    if (!nome) nome = cod;
    var ex = DB.one('SELECT id FROM objetivos_estrategicos WHERE lower(codigo)=?', [norm(cod)]) || DB.one('SELECT id FROM objetivos_estrategicos WHERE lower(nome)=?', [norm(txt)]) || DB.one('SELECT id FROM objetivos_estrategicos WHERE lower(nome)=?', [norm(nome)]);
    if (ex) return ex.id;
    DB.run("INSERT INTO objetivos_estrategicos (codigo, nome, status) VALUES (?,?,'ativo')", [cod, nome]);
    return lastId();
  }
  function igualarWc(objId) {
    var n = DB.one('SELECT COUNT(*) n FROM objetivo_capacidades WHERE objetivo_id=?', [objId]).n;
    if (n) DB.run('UPDATE objetivo_capacidades SET wc=? WHERE objetivo_id=?', [1 / n, objId]);
  }
  UI.capFormSalvar = function () {
    var d = document.getElementById('formCap'); if (!d) return;
    var id = parseInt(d.getAttribute('data-id'), 10) || 0;
    var cod = val('c_cod').trim(), nome = val('c_nome').trim(), objTxt = val('c_obj').trim(), desc = val('c_desc');
    if (!cod || !nome) { alert('Informe o código e o nome da capacidade.'); return; }
    if (!objTxt) { alert('Informe o objetivo estratégico que a capacidade impacta.'); return; }
    try {
      id = DB.tx(function () {
        if (id) {
          var clash = DB.one('SELECT id FROM capacidades WHERE lower(codigo)=? AND id<>?', [norm(cod), id]);
          if (clash) throw new Error('Já existe uma capacidade com o código "' + cod + '". Use outro código (cada capacidade é independente por objetivo).');
          DB.run('UPDATE capacidades SET codigo=?, nome=?, descricao=? WHERE id=?', [cod, nome, desc, id]);
        } else {
          // sempre cadastro novo; se o código colidir, sufixa (não reutiliza registro de outro OE)
          var base = norm(cod) || 'CAP', cTry = cod || base, nSuf = 2;
          if (!cod) {
            var n = (DB.one('SELECT COUNT(*) AS n FROM capacidades') || {}).n || 0;
            cTry = 'CAP-' + (n + 1 < 10 ? '0' : '') + (n + 1);
          }
          while (DB.one('SELECT id FROM capacidades WHERE lower(codigo)=?', [norm(cTry)])) {
            cTry = (cod || base) + '-' + nSuf; nSuf++;
          }
          cod = cTry;
          DB.run("INSERT INTO capacidades (codigo, nome, descricao, status) VALUES (?,?,?,'ativo')", [cod, nome, desc]);
          id = DB.lastId() || (DB.one('SELECT id FROM capacidades WHERE lower(codigo)=? ORDER BY id DESC LIMIT 1', [norm(cod)]) || {}).id;
          if (!id) throw new Error('Não foi possível criar a capacidade.');
        }
        var oid = resolverObjetivo(objTxt), atual = MET.objetivoDaCapacidade(id);
        if (atual && oid && atual.id !== oid) {
          throw new Error('Esta capacidade já pertence ao objetivo ' + (atual.codigo || atual.id) + '. Capacidades e dimensões não são compartilhadas entre objetivos estratégicos.');
        }
        if (!atual && oid) {
          DB.run('INSERT INTO objetivo_capacidades (objetivo_id, capacidade_id, wc) VALUES (?,?,0)', [oid, id]);
          igualarWc(oid);
        }
        return id;
      });
    } catch (e) { alert(MsgErro.texto(e)); return; }
    var novo = !(parseInt(d.getAttribute('data-id'), 10) || 0);
    d.setAttribute('data-id', id); capEstado(d, id, true);
    if (novo && d.getAttribute('data-novo-obj') === '1') { w.Nav.ir(d.getAttribute('data-volta')); return; }   // veio do desdobramento do objetivo: volta para cadastrar dimensões
    if (novo) { history.replaceState(null, '', '#/valor/capacidade-form?id=' + id); w.Nav.atual = '#/valor/capacidade-form?id=' + id; }
  };
  UI.capFormExcluir = function () {
    var d = document.getElementById('formCap'), id = parseInt(d && d.getAttribute('data-id'), 10) || 0; if (id) UI.excluirCapacidade(id);
  };
  function apagarIndicador(indId) {
    ['lanc_ind', 'lanc_itm', 'ind_ciclos', 'indicador_itens', 'indicador_fatores', 'indicador_comp'].forEach(function (t) { DB.run('DELETE FROM ' + DB.ident(t) + ' WHERE indicador_id=?', [indId]); });
    DB.run('DELETE FROM indicador_comp WHERE componente_id=?', [indId]);
    DB.run("DELETE FROM planos_intervencao WHERE tipo_alvo='indicador' AND alvo_id=?", [indId]);
    DB.run('DELETE FROM indicadores WHERE id=?', [indId]);
  }
  function apagarDimensao(fid) {
    DB.run('DELETE FROM indicador_fatores WHERE fator_id=?', [fid]);   // os indicadores permanecem no módulo Indicadores
    DB.run('DELETE FROM fatores_determinantes WHERE id=?', [fid]);
  }
  UI.excluirCapacidade = function (id) {
    var c = DB.one('SELECT * FROM capacidades WHERE id=?', [id]); if (!c) return;
    var n = DB.one('SELECT COUNT(*) n FROM fatores_determinantes WHERE capacidade_id=?', [id]).n;
    if (!confirm('Excluir a capacidade ' + c.codigo + ' — ' + c.nome + '?' + (n ? '\nSerão excluídas também as ' + n + ' dimensão(ões); os indicadores vinculados NÃO são excluídos (permanecem no módulo Indicadores).' : '') + '\nEsta ação não pode ser desfeita.')) return;
    var o = MET.objetivoDaCapacidade(id);
    DB.rows('SELECT id FROM fatores_determinantes WHERE capacidade_id=?', [id]).forEach(function (f) { apagarDimensao(f.id); });
    DB.run('DELETE FROM objetivo_capacidades WHERE capacidade_id=?', [id]);
    DB.run('DELETE FROM capacidades WHERE id=?', [id]);
    if (o) igualarWc(o.id);
    DB.persistir(); location.hash = '#/valor'; rota();
  };

  /* ====================== PÁGINA DA CAPACIDADE ====================== */
  var ABA = { dim: {}, sub: {} }, CUR_F = 0;
  UI.selDim = function (capId, fid) { ABA.dim[capId] = fid; rota(); };
  UI.selSub = function (capId, s) { ABA.sub[capId] = s; rota(); };

  function celulaInd(e) {
    return '<tr class="' + (e.ativo ? '' : 'inativo') + '"><td><a href="#/indicador?id=' + e.id + '" class="lnk-ind">' + h(e.ind.nome) + '</a><div class="muted" style="font-size:11.5px">' + h(e.ind.codigo) + ' · ' + (e.tipo === 'multiplo' ? 'múltiplo' : 'simples') + '</div></td>' +
      '<td class="num">' + (e.tipo === 'multiplo' || e.tipo === 'composto' ? 'composto' : fmtVal(e.valor, e.ind.unidade)) + '</td>' +
      '<td class="num">' + (e.meta == null ? '—' : num(e.meta, 2)) + '</td>' +
      '<td class="num">' + pct(e.pct, 0) + '</td><td class="num">' + (e.desvio == null ? '—' : num(e.desvio, 2)) + '</td>' +
      '<td>' + chip(e.status) + '</td><td>' + chipRisco(e.status) + '</td>' +
      '<td class="num">' + (e.grh != null ? pct(e.grh, 0) : '—') + '</td>' +
      '<td class="acoes"><a class="btn btn-sm btn-outline" href="#/indicador?id=' + e.id + '" title="Abrir no módulo Indicadores (registros de valores)">Abrir</a> ' +
      '<button type="button" class="btn btn-sm btn-danger" title="Remove o vínculo com esta dimensão (o indicador continua no módulo Indicadores)" data-on-click="UI.desvincularInd(' + e.id + ',' + CUR_F + ')">Desvincular</button></td></tr>';
  }
  function tabelaInds(lista, vazio) {
    if (!lista.length) return '<p class="vazio">' + vazio + '</p>';
    return '<div class="tabela-wrap"><table class="tabela-compacta"><thead><tr><th>Indicador</th><th class="num">Último valor</th><th class="num">Meta</th><th class="num">% da meta</th><th class="num">Desvio da meta</th><th>Situação</th><th>Risco</th><th class="num">Peso (GRH)</th><th>Ações</th></tr></thead><tbody>' + lista.map(celulaInd).join('') + '</tbody></table></div>';
  }

  function paginaCapacidade(q) {
    var id = parseInt(q.id, 10), cap = DB.one('SELECT * FROM capacidades WHERE id=?', [id]);
    if (!cap) return pagina('dashboard', '<div class="card"><p class="vazio">Capacidade não encontrada.</p><a class="btn" href="#/valor">Voltar ao dashboard</a></div>');
    var res = MET.ihcCapacidade(id), obj = MET.objetivoDaCapacidade(id), st = statusCap(res);
    var dims = res.dims, fid = ABA.dim[id];
    if (!dims.some(function (d) { return d.f.id === fid; })) fid = dims.length ? dims[0].f.id : 0;
    var subAba = ABA.sub[id] || 'ativos'; CUR_F = fid;
    var html = '<div class="card"><div class="toolbar"><a class="btn btn-outline btn-sm" href="' + (obj ? '#/valor/objetivo?id=' + obj.id : '#/valor') + '">← ' + (obj ? 'Objetivo ' + h(obj.codigo) : 'Objetivos') + '</a><div class="sp"></div>' +
      '<button type="button" class="btn btn-sm btn-outline" data-on-click="UI.formCapacidade(' + id + ')">Editar capacidade</button></div>' +
      '<div class="cap-head"><div><div class="muted" style="font-size:12px">' + h(cap.codigo) + '</div><h2 style="margin:2px 0 4px">' + h(cap.nome) + '</h2>' +
      (obj ? '<div class="muted" style="font-size:13px">Objetivo: <b>' + h(labelObjetivo(obj)) + '</b></div>' : '<div class="muted" style="font-size:13px">Sem objetivo estratégico vinculado</div>') +
      (cap.descricao ? '<p style="margin:8px 0 0">' + h(cap.descricao) + '</p>' : '') + '</div>' +
      '<div class="classe-card st-' + res.status + ' ihc-card"><div class="cc-top"><span class="cc-cod">IHC</span>' + chip(res.status, true) + '</div><div class="ihc-valor">' + pct(res.ihc) + '</div>' +
      '<div class="cc-meta"><div><span>Grau de risco</span><b>' + h(MET.RISCO[res.status]) + '</b></div><div><span>Cobertura</span><b>' + pct(res.cobertura, 0) + '</b></div></div>' +
      (res.parcial ? '<div class="muted" style="font-size:11.5px">Resultado parcial: há dimensões sem dados.</div>' : '') + '</div></div>' +
      (res.essenciaisCrit.length ? '<div class="alert alert-warn">Atenção: dimensão essencial em situação crítica — ' + h(res.essenciaisCrit.join(', ')) + '.</div>' : '') + '</div>';

    html += '<div class="card"><div class="toolbar"><h2 style="margin:0">Dimensões (fatores determinantes)</h2><div class="sp"></div><button type="button" class="btn" data-on-click="UI.formFator(0,' + id + ')">+ Nova dimensão</button></div>';
    if (!dims.length) html += '<p class="vazio">Nenhuma dimensão cadastrada. Cadastre as dimensões que determinam esta capacidade; cada uma vira uma aba.</p></div>';
    else {
      html += '<div class="abas">' + dims.map(function (d) {
        return '<button type="button" class="aba st-' + d.status + (d.f.id === fid ? ' ativa' : '') + '" data-on-click="UI.selDim(' + id + ',' + d.f.id + ')"><i class="dot"></i>' + h(d.f.codigo + ' — ' + d.f.nome) + '</button>';
      }).join('') + '</div>';
      var d = dims.filter(function (x) { return x.f.id === fid; })[0];
      html += '<div class="aba-corpo st-' + d.status + '"><div class="toolbar"><div><b>' + h(d.f.codigo + ' — ' + d.f.nome) + '</b>' + (d.f.essencial ? ' <span class="badge badge-warn">essencial</span>' : '') +
        '<div class="muted" style="font-size:12px">' + h(d.f.descricao || '') + '</div></div><div class="sp"></div>' + chip(d.status, true) + chipRisco(d.status) +
        ' <span class="muted">Desempenho: <b>' + pct(d.desempenho, 1) + '</b></span></div>' +
        '<div class="toolbar"><button type="button" class="btn btn-sm" data-on-click="UI.vincularInd(' + d.f.id + ')">+ Vincular indicador</button>' +
        (window.OrgSub && OrgSub.tem() ? '<button type="button" class="btn btn-sm" data-on-click="OrgSub.escolherFator(' + d.f.id + ')" title="Indicadores das organizações subordinadas">+ Indicador de subordinada</button>' : '') +
        (d.ativos.length > 1 ? '<button type="button" class="btn btn-sm btn-outline" data-on-click="UI.abrirPesosInd(' + d.f.id + ')">⚖ Calcular pesos dos indicadores (AHP)</button>' : '') +
        '<div class="sp"></div><button type="button" class="btn btn-sm btn-outline" data-on-click="UI.formFator(' + d.f.id + ',' + id + ')">Editar dimensão</button>' +
        '<button type="button" class="btn btn-sm btn-danger" data-on-click="UI.excluirDimensao(' + d.f.id + ')">Excluir dimensão</button></div>' +
        '<div class="subabas"><button type="button" class="subaba' + (subAba === 'ativos' ? ' ativa' : '') + '" data-on-click="UI.selSub(' + id + ',\'ativos\')">Ativos <span class="badge">' + d.ativos.length + '</span></button>' +
        '<button type="button" class="subaba' + (subAba === 'inativos' ? ' ativa' : '') + '" data-on-click="UI.selSub(' + id + ',\'inativos\')">Inativos <span class="badge">' + d.inativos.length + '</span></button></div>' +
        (subAba === 'ativos' ? tabelaInds(d.ativos, 'Nenhum indicador ativo nesta dimensão. Use <b>+ Vincular indicador</b> para escolher na lista do módulo Indicadores.') : tabelaInds(d.inativos, 'Nenhum indicador inativo.')) + '</div></div>';
    }
    return pagina('dashboard', html);
  }

  /* ---------- dimensão ---------- */
  UI.formFator = function (id, capId) {
    var r = id ? DB.one('SELECT * FROM fatores_determinantes WHERE id=?', [id]) : { capacidade_id: capId, codigo: '', nome: '', descricao: '' };
    openModal(modal(id ? 'Editar dimensão' : 'Nova dimensão (fator determinante)',
      '<div class="form-grid"><div class="campo"><label>Código *</label><input id="f_cod" value="' + h(r.codigo) + '" placeholder="Ex.: D1"></div>' +
      '<div class="campo"><label>Dimensão essencial?</label><select id="f_ess"><option value="0">Não</option><option value="1"' + (r.essencial ? ' selected' : '') + '>Sim — requisito legal, de segurança ou continuidade</option></select></div>' +
      '<div class="campo" style="grid-column:1/-1"><label>Nome *</label><input id="f_nome" value="' + h(r.nome) + '"></div>' +
      '<div class="campo" style="grid-column:1/-1"><label>Descrição</label><textarea id="f_desc" rows="2">' + h(r.descricao || '') + '</textarea></div></div>' +
      '<input type="hidden" id="f_cap" value="' + (r.capacidade_id || capId) + '">', 'data-on-click="UI.salvarFator(' + (id || 0) + ')"'));
  };
  UI.salvarFator = function (id) {
    var cap = parseInt(val('f_cap'), 10), cod = val('f_cod').trim(), nome = val('f_nome').trim();
    if (!cod || !nome) { alert('Informe o código e o nome da dimensão.'); return; }
    if (!cap || !DB.one('SELECT id FROM capacidades WHERE id=?', [cap])) { alert('Capacidade inválida para a dimensão.'); return; }
    // código da dimensão é único apenas dentro da capacidade (objetivos independentes)
    var clash = DB.one('SELECT id FROM fatores_determinantes WHERE capacidade_id=? AND lower(codigo)=? AND id<>?', [cap, cod.toLowerCase(), id || 0]);
    if (clash) { alert('Já existe a dimensão com código "' + cod + '" nesta capacidade.'); return; }
    var ess = parseInt(val('f_ess'), 10) || 0;
    if (id) {
      var f0 = DB.one('SELECT capacidade_id FROM fatores_determinantes WHERE id=?', [id]);
      if (f0 && f0.capacidade_id !== cap) { alert('Dimensão pertence a outra capacidade.'); return; }
      DB.run('UPDATE fatores_determinantes SET codigo=?, nome=?, descricao=?, essencial=? WHERE id=? AND capacidade_id=?', [cod, nome, val('f_desc'), ess, id, cap]);
    } else {
      DB.run("INSERT INTO fatores_determinantes (capacidade_id, codigo, nome, descricao, status, essencial) VALUES (?,?,?,?, 'ativo', ?)", [cap, cod, nome, val('f_desc'), ess]);
      var nid = lastId(); ABA.dim[cap] = nid;
      DB.run('DELETE FROM indicador_fatores WHERE fator_id=?', [nid]);
    }
    persistirERota();
  };
  UI.excluirDimensao = function (fid) {
    var f = DB.one('SELECT * FROM fatores_determinantes WHERE id=?', [fid]); if (!f) return;
    var n = DB.one('SELECT COUNT(*) n FROM indicador_fatores WHERE fator_id=?', [fid]).n;
    if (!confirm('Excluir a dimensão ' + f.codigo + ' — ' + f.nome + '?' + (n ? '\nOs ' + n + ' indicador(es) serão apenas desvinculados (permanecem no módulo Indicadores).' : '') + '\nEsta ação não pode ser desfeita.')) return;
    apagarDimensao(fid); DB.persistir(); rota();
  };

  var DASH = { f: 'todas', q: '', mapa: '' };
  /** Objetivos estratégicos na ordem do Planejamento Estratégico (os de fora do mapa vão ao final). */
  function objetivosDesdobro() {
    /* sql-seguro: Vig.condObj() só devolve inteiros ou 1=1 — ver vigencia.js */
    return DB.rows("SELECT o.*, p.nome AS persp, mm.nome AS mapa, mm.id AS mapa_id FROM objetivos_estrategicos o LEFT JOIN me_objetivos mo ON mo.oe_id = o.id LEFT JOIN me_perspectivas p ON p.id = mo.perspectiva_id LEFT JOIN me_mapas mm ON mm.id = p.mapa_id WHERE o.status = 'ativo' AND " + Vig.condObj('o.id') + " GROUP BY o.id ORDER BY COALESCE(mm.id, 99999), COALESCE(p.ordem, 99999), COALESCE(mo.ordem, 99999), o.codigo");
  }
  function resumoObj(o) {
    var r = MET.icvObjetivo(o.id), nd = 0, ni = 0;
    r.caps.forEach(function (x) { nd += x.res.dims.length; ni += x.res.totalInds || 0; });
    return { r: r, caps: r.caps.length, dims: nd, inds: ni, st: r.status || 'sem-dados' };
  }
  function cardObj(o, s) {
    var r = s.r;
    return '<div class="classe-card st-' + s.st + '" data-on-click="Delegado.ir(\'#/valor/objetivo?id=' + o.id + '\')" tabindex="0">' +
      '<div class="cc-top"><span class="cc-cod">' + h(o.codigo) + '</span>' + chip(s.st, true) + '</div>' +
      '<h3 class="cc-nome">' + h(o.nome || o.codigo) + '</h3>' +
      '<div class="cc-obj">' + (o.persp ? 'Perspectiva: <b>' + h(o.persp) + '</b>' : '<span class="muted">Fora do planejamento estratégico</span>') + '</div>' +
      '<div class="cc-meta"><div><span>ICV</span><b>' + pct(r.icv) + '</b></div><div><span>Capacidades</span><b>' + s.caps + '</b></div><div><span>Dimensões</span><b>' + s.dims + '</b></div><div><span>Indicadores</span><b>' + s.inds + '</b></div></div>' +
      '<div class="cc-acoes" data-on-click="event.stopPropagation()"><a class="btn btn-sm" href="#/valor/objetivo?id=' + o.id + '">Desdobrar</a></div></div>';
  }
  function listaObjDash() {
    var q = norm(DASH.q), out = '', n = 0;
    objetivosDesdobro().forEach(function (o) {
      if (DASH.mapa && String(o.mapa_id) !== String(DASH.mapa)) return;
      if (q && (norm(o.codigo) + ' ' + norm(o.nome) + ' ' + norm(o.persp)).indexOf(q) < 0) return;
      var s = resumoObj(o); if (DASH.f !== 'todas' && s.st !== DASH.f) return;
      out += cardObj(o, s); n++;
    });
    return n ? '<div class="cards-grid">' + out + '</div>' : '<div class="dash-vazio"><p>Nenhum objetivo corresponde ao filtro.</p></div>';
  }
  UI.dashFiltro = function (k) { DASH.f = (DASH.f === k && k !== 'todas') ? 'todas' : k; rota(); };
  /* html-seguro: cardObj: status é chave de tabela constante, id inteiro, contagens numéricas; textos escapados por h() */
  UI.dashMapa = function (v) { DASH.mapa = v; var el = document.getElementById('dash_lista'); if (el) el.innerHTML = listaObjDash(); };
  /* html-seguro: cardObj: status é chave de tabela constante, id inteiro, contagens numéricas; textos escapados por h() */
  UI.dashBusca = function (v) { DASH.q = v; var el = document.getElementById('dash_lista'); if (el) el.innerHTML = listaObjDash(); };

  /** Quadro "como o valor estratégico se forma", na ordem do desdobramento: objetivo → capacidades → dimensões → indicadores. */
  function cadeiaValor() {
    function no(ic, t, d) { return '<div class="cv-no"><b>' + t + '</b><span>' + d + '</span></div>'; }
    return '<div class="cv-quadro"><div class="cv-tit">Como se desdobra o valor estratégico</div><div class="cv-fluxo">' +
      no('', 'Objetivo estratégico', 'O que a organização quer alcançar (vem do <b>Planejamento Estratégico</b>)') + '<div class="cv-seta">→</div>' +
      no('', 'Capacidades', 'As capacidades que serão <b>modificadas</b> para atingir o objetivo') + '<div class="cv-seta">→</div>' +
      no('', 'Dimensões', 'Os fatores determinantes de cada capacidade') + '<div class="cv-seta">→</div>' +
      no('', 'Indicadores', 'Entrega dos <b>processos</b> e das <b>iniciativas</b>; medem as dimensões (IHC) e geram o valor (ICV)') + '</div></div>';
  }
  function dashboard(q) {
    if (q && q.ciclo) MET.cicloSel = parseInt(q.ciclo, 10) || null;
    var objs = objetivosDesdobro(), cont = { ok: 0, atencao: 0, critico: 0, 'sem-dados': 0 }, totCap = 0, totInd = 0;
    objs.forEach(function (o) { var s = resumoObj(o); o._s = s; cont[s.st] = (cont[s.st] || 0) + 1; totCap += s.caps; totInd += s.inds; });
    function kpi(k, cls, rot, n) { return '<button type="button" class="kpi k-' + cls + '" data-on-click="UI.dashFiltro(\'' + k + '\')"><b>' + n + '</b><span>' + rot + '</span></button>'; }
    var mapas = DB.rows('SELECT id, nome FROM me_mapas ORDER BY id');
    var html = '<div class="dash-topo"><div><h1>Desdobramento do valor estratégico</h1><p>' + objs.length + ' objetivo' + (objs.length === 1 ? '' : 's') + ' · ' + totCap + ' capacidade' + (totCap === 1 ? '' : 's') + ' · ' + totInd + ' indicador' + (totInd === 1 ? '' : 'es') + ' monitorado' + (totInd === 1 ? '' : 's') + '</p></div><div class="sp"></div>' +
      (objs.length ? '<input class="dash-busca" type="search" placeholder="Buscar objetivo estratégico…" value="' + h(DASH.q) + '" data-on-input="UI.dashBusca(this.value)">' : '') +
      Vig.seletor() + '</div>';
    html += cadeiaValor();
    if (!objs.length) return pagina('dashboard', html + '<div class="dash-vazio"><h2>Comece pelo objetivo estratégico</h2><p>Os objetivos são cadastrados no <a href="#/estrategia">Planejamento Estratégico</a>. Depois de criá-los, volte aqui para incluir as <b>capacidades</b> que serão modificadas para atingi-los, identificar as <b>dimensões</b> de cada capacidade e vincular os <b>indicadores</b>.</p></div>');
    html += '<div class="kpis">' + kpi('todas', 'todas', 'Todos', objs.length) + kpi('critico', 'critico', 'Críticos', cont.critico) + kpi('atencao', 'atencao', 'Em atenção', cont.atencao) + kpi('ok', 'ok', 'Em conformidade', cont.ok) + '</div>' +
      '<div id="dash_lista">' + listaObjDash() + '</div>';
    var orf = DB.rows("SELECT * FROM capacidades WHERE status='ativo' AND id NOT IN (SELECT capacidade_id FROM objetivo_capacidades) ORDER BY codigo");
    if (orf.length) html += '<h3 style="margin-top:22px">Capacidades sem objetivo estratégico</h3>' + ajuda('Estas capacidades não estão ligadas a nenhum objetivo e, por isso, não entram no ICV. Abra um objetivo e use <b>+ Incluir capacidade</b> para vinculá-las.') + '<div class="cards-grid">' + orf.map(cardCap).join('') + '</div>';
    return pagina('dashboard', html);
  }

  /* ====================== DESDOBRAMENTO DO OBJETIVO ====================== */
  var DZ = { fechado: {} };
  UI.dzTog = function (el, k) { if (el.open) delete DZ.fechado[k]; else DZ.fechado[k] = 1; };
  function vincularCapObj(capId, oid) {
    var atual = MET.objetivoDaCapacidade(capId); if (atual && atual.id === oid) return;
    if (atual && atual.id !== oid) {
      throw new Error('Capacidade já vinculada ao objetivo ' + (atual.codigo || atual.id) + '. Objetivos, capacidades e dimensões são independentes.');
    }
    DB.tx(function () {
      DB.run('DELETE FROM objetivo_capacidades WHERE capacidade_id=?', [capId]);
      DB.run('INSERT INTO objetivo_capacidades (objetivo_id, capacidade_id, wc) VALUES (?,?,0)', [oid, capId]);
      igualarWc(oid);
    });
  }
  UI.novaCapNoObj = function (oid) { w.Nav.ir('#/valor/capacidade-form?id=0&objetivo=' + oid); };
  UI.incluirCap = function (oid) {
    /* Capacidades e dimensões são exclusivas do objetivo: só se listam as ainda sem vínculo. */
    var lista = DB.rows("SELECT * FROM capacidades WHERE status='ativo' ORDER BY codigo").filter(function (c) { return !MET.objetivoDaCapacidade(c.id); });
    openModal(modal('Incluir capacidade no objetivo',
      '<p class="ajuda">Cada capacidade (e suas dimensões) pertence a <b>um único</b> objetivo estratégico. Não é possível reutilizar capacidade de outro objetivo. Cadastre uma nova ou vincule uma capacidade ainda sem objetivo.</p>' +
      (lista.length ? '<div class="campo"><label>Capacidade sem objetivo</label><select id="ic_cap"><option value="">— escolha —</option>' + lista.map(function (c) { return '<option value="' + h(c.id) + '">' + h(c.codigo + ' — ' + c.nome) + '</option>'; }).join('') + '</select></div>' : '<p class="vazio">Não há capacidades sem objetivo. Cadastre uma nova neste objetivo.</p>') +
      '<p style="margin-top:10px"><a href="#" data-on-click="UI.fechar();UI.novaCapNoObj(' + oid + ');return false"><b>Cadastrar uma nova capacidade</b></a> neste objetivo.</p>', lista.length ? 'data-on-click="UI.salvarIncluirCap(' + oid + ')"' : '', lista.length ? 'Incluir' : 'Fechar'));
  };
  UI.salvarIncluirCap = function (oid) {
    var cid = parseInt(val('ic_cap'), 10); if (!cid) { alert('Escolha a capacidade.'); return; }
    var atual = MET.objetivoDaCapacidade(cid);
    if (atual && atual.id !== oid) { alert('Esta capacidade já pertence ao objetivo ' + (atual.codigo || atual.nome) + '. Capacidades não são compartilhadas entre objetivos.'); return; }
    vincularCapObj(cid, oid); persistirERota();
  };
  UI.removerCapDoObj = function (capId) {
    var c = DB.one('SELECT * FROM capacidades WHERE id=?', [capId]), o = MET.objetivoDaCapacidade(capId); if (!c || !o) return;
    if (!confirm('Retirar a capacidade ' + c.codigo + ' — ' + c.nome + ' do objetivo ' + o.codigo + '?\nA capacidade, suas dimensões e os vínculos com indicadores NÃO são excluídos; ela só deixa de compor o ICV deste objetivo.')) return;
    DB.tx(function () { DB.run('DELETE FROM objetivo_capacidades WHERE capacidade_id=?', [capId]); igualarWc(o.id); }); persistirERota();
  };
  function blocoDimensao(d, capId) {
    CUR_F = d.f.id;
    var k = 'd' + d.f.id, ati = d.ativos || [], ina = d.inativos || [];
    return '<details class="dz-dim st-' + d.status + '"' + (DZ.fechado[k] ? '' : ' open') + ' data-on-toggle="UI.dzTog(this,\'' + k + '\')"><summary><i class="dot"></i><b>' + h(d.f.codigo + ' — ' + d.f.nome) + '</b>' + (d.f.essencial ? ' <span class="badge badge-warn">essencial</span>' : '') +
      '<span class="dz-sp"></span><span class="muted">' + ati.length + ' indicador' + (ati.length === 1 ? '' : 'es') + '</span> ' + chip(d.status, true) + ' <span class="muted">Desempenho: <b>' + pct(d.desempenho, 1) + '</b></span></summary>' +
      '<div class="dz-corpo">' + (d.f.descricao ? '<div class="muted" style="font-size:12px;margin-bottom:6px">' + h(d.f.descricao) + '</div>' : '') +
      '<div class="toolbar"><button type="button" class="btn btn-sm" data-on-click="UI.vincularInd(' + d.f.id + ')">+ Vincular indicador</button>' +
        (window.OrgSub && OrgSub.tem() ? '<button type="button" class="btn btn-sm" data-on-click="OrgSub.escolherFator(' + d.f.id + ')" title="Indicadores das organizações subordinadas">+ Indicador de subordinada</button>' : '') +
      (ati.length > 1 ? '<button type="button" class="btn btn-sm btn-outline" data-on-click="UI.abrirPesosInd(' + d.f.id + ')">⚖ Pesos dos indicadores (AHP)</button>' : '') +
      '<div class="sp"></div><button type="button" class="btn btn-sm btn-outline" data-on-click="UI.formFator(' + d.f.id + ',' + capId + ')">Editar dimensão</button><button type="button" class="btn btn-sm btn-danger" data-on-click="UI.excluirDimensao(' + d.f.id + ')">Excluir dimensão</button></div>' +
      tabelaInds(ati, 'Nenhum indicador vinculado a esta dimensão. Use <b>+ Vincular indicador</b> para escolher na lista do módulo Indicadores.') +
      (ina.length ? '<p class="muted" style="font-size:12px;margin-top:6px">' + ina.length + ' indicador(es) inativo(s) nesta dimensão — veja em <a href="#/valor/capacidade?id=' + capId + '">Abrir capacidade</a>.</p>' : '') + '</div></details>';
  }
  function blocoCapacidade(x) {
    var c = x.c, res = x.res, k = 'c' + c.id;
    return '<details class="dz-cap st-' + res.status + '"' + (DZ.fechado[k] ? '' : ' open') + ' data-on-toggle="UI.dzTog(this,\'' + k + '\')"><summary><i class="dot"></i><span class="cc-cod">' + h(c.codigo) + '</span> <b>' + h(c.nome) + '</b>' +
      '<span class="dz-sp"></span><span class="muted">IHC <b>' + pct(res.ihc) + '</b></span> ' + chip(res.status, true) + ' <span class="muted">Peso <b>' + (x.wc > 0 ? pct(x.wc, 1) : '—') + '</b></span></summary>' +
      '<div class="dz-corpo">' + (c.descricao ? '<p class="muted" style="margin:0 0 8px;font-size:12.5px">' + h(c.descricao) + '</p>' : '') +
      (res.essenciaisCrit.length ? '<div class="alert alert-warn">Atenção: dimensão essencial em situação crítica — ' + h(res.essenciaisCrit.join(', ')) + '.</div>' : '') +
      '<div class="toolbar"><button type="button" class="btn btn-sm" data-on-click="UI.formFator(0,' + c.id + ')">+ Dimensão</button>' +
      '<div class="sp"></div><a class="btn btn-sm btn-outline" href="#/valor/capacidade?id=' + c.id + '">Abrir capacidade</a><button type="button" class="btn btn-sm btn-outline" data-on-click="UI.formCapacidade(' + c.id + ')">Editar capacidade</button><button type="button" class="btn btn-sm btn-danger" data-on-click="UI.removerCapDoObj(' + c.id + ')" title="Retira a capacidade deste objetivo, sem excluí-la">Retirar do objetivo</button></div>' +
      (res.dims.length ? res.dims.map(function (d) { return blocoDimensao(d, c.id); }).join('') : '<p class="vazio">Nenhuma dimensão cadastrada. Identifique as dimensões (fatores determinantes) que serão modificadas nesta capacidade com <b>+ Dimensão</b>.</p>') + '</div></details>';
  }
  function paginaDesdobro(q) {
    var oid = parseInt(q.id, 10), o = DB.one('SELECT * FROM objetivos_estrategicos WHERE id=?', [oid]);
    if (!o) return pagina('dashboard', '<div class="card"><p class="vazio">Objetivo estratégico não encontrado.</p><a class="btn" href="#/valor">Voltar</a></div>');
    if (q.ciclo) MET.cicloSel = parseInt(q.ciclo, 10) || null;
    var ciclos = MET.ciclos(), cic = MET.cicloAtivo(), r = MET.icvObjetivo(oid), pe = DB.one('SELECT p.nome FROM me_objetivos mo JOIN me_perspectivas p ON p.id = mo.perspectiva_id WHERE mo.oe_id = ?', [oid]), sg = r.sigma ? 'sg-' + r.sigma : 'sg-nd';
    var defl = r.deflatores || MET.deflatoresObjetivo(oid);
    var html = '<div class="card"><div class="toolbar"><a class="btn btn-outline btn-sm" href="#/valor">← Objetivos</a><div class="sp"></div>' +
      '<button type="button" class="btn btn-sm btn-outline" data-on-click="UI.slideOe(' + oid + ',this)" title="Slide do atingimento do objetivo e indicadores deflatores"><i class="bi bi-file-earmark-slides"></i> Slide ICV (.pptx)</button>' +
      '<label style="margin-right:6px"><b>Ciclo estratégico:</b></label>' +
      (ciclos.length ? '<select id="sel_ciclo" data-on-change="UI.selCiclo(this.value)">' + ciclos.map(function (c) { return '<option value="' + h(c.id) + '"' + (cic && cic.id === c.id ? ' selected' : '') + '>' + h((c.codigo ? c.codigo + ' — ' : '') + c.nome + ' (' + MET.fmtData(c.data_inicio) + ' a ' + MET.fmtData(c.data_fim) + ')') + '</option>'; }).join('') + '</select>' : '<span class="muted">Nenhum ciclo cadastrado — meta considerada: 100%.</span>') +
      '<a class="btn btn-sm btn-outline" style="margin-left:8px" href="#/valor/ciclos"><i class="bi bi-calendar-range"></i> Ciclos e metas</a></div>' +
      '<div class="cap-head"><div><div class="muted" style="font-size:12px">' + h(o.codigo) + (pe ? ' · ' + h(pe.nome) : '') + '</div><h2 style="margin:2px 0 4px">' + h(o.nome || o.codigo) + '</h2>' + (o.descricao ? '<p style="margin:8px 0 0">' + h(o.descricao) + '</p>' : '') + '</div>' +
      '<div class="classe-card st-' + r.status + ' ihc-card"><div class="cc-top"><span class="cc-cod">ICV' + (r.ciclo ? ' · ' + h(r.ciclo.codigo || r.ciclo.nome) : '') + '</span>' + chip(r.status, false) + '</div><div class="ihc-valor">' + pct(r.icv) + '</div>' + (r.limitadoPorDeflatores ? '<div class="small" style="color:#8a6d00;margin-top:4px"><b>Meta atingida, mas sem conformidade:</b> há itens ou indicadores em atenção ou críticos.</div>' : '') + '' +
      '<div class="cc-meta"><div><span>Meta do ciclo</span><b>' + pct(r.meta, 0) + (r.metaDefinida ? '' : ' *') + '</b></div><div><span>Desvio da meta</span><b>' + pct(r.desvio) + '</b></div><div><span>Capacidades</span><b>' + r.caps.length + '</b></div></div>' +
      (r.parcial && r.caps.length ? '<div class="muted" style="font-size:11.5px">Resultado parcial: há capacidades sem IHC.</div>' : '') + '</div></div>' +
      (defl.length ? '<details class="defl-oe">' +
        '<summary class="defl-topo"><div><div class="defl-tit"><i class="bi bi-exclamation-circle"></i> Indicadores e itens deflatores <span class="defl-qtd">' + defl.length + '</span></div>' +
          '<div class="defl-sub">' + (r.limitadoPorDeflatores ? 'A meta foi atingida, mas <b>o objetivo não está em conformidade</b> enquanto houver itens ou indicadores em atenção ou críticos (evita falso positivo). Situação limitada a Atenção.' : 'Itens e indicadores abaixo da meta que mais pesam no objetivo. O objetivo só fica em conformidade quando nenhum estiver em atenção ou crítico.') + '</div></div>' +
          '<div class="defl-chips"><span class="status-chip st-' + h(r.status) + '"><i class="dot"></i>' + h(MET.ROTULO[r.status] || r.status) + '</span>' +
          '<span class="status-chip st-' + h(r.status) + '">Risco ' + h(r.risco) + '</span><i class="bi bi-chevron-down defl-seta"></i></div></summary>' +
        '<ul class="defl-lista">' +
        defl.map(function (d) {
          var rot = (d.tipo === 'item' || d.tipo === 'componente') ? (d.nome || '—') : ((d.codigo ? d.codigo + ' — ' : '') + (d.nome || '—'));
          var sub = (d.tipo === 'item' || d.tipo === 'componente') ? ('Item de ' + (d.indicadorPai || '—')) : (d.tipo === 'indicador' ? 'Indicador' : (d.tipo || '—'));
          var onde = [d.capacidade, d.dimensao].filter(Boolean).join(' · ');
          var larg = d.pct != null ? Math.max(2, Math.min(100, Math.round(d.pct * 100))) : 0;
          return '<li class="defl-it st-' + h(d.status) + '"><span class="defl-marca"></span>' +
            '<div class="defl-txt"><div class="defl-nome">' + h(rot) + '</div>' +
              '<div class="defl-meta">' + h(sub) + (onde ? ' · ' + h(onde) : '') + '</div></div>' +
            '<div class="defl-sit">' + chip(d.status) + '<span class="defl-risco">Risco ' + h(d.risco || MET.RISCO[d.status] || '—') + '</span></div>' +
            '<div class="defl-pct"><b>' + (d.pct != null ? pct(d.pct, 0) : '—') + '</b><span class="defl-med"><i style="width:' + larg + '%"></i></span><small>da meta</small></div></li>';
        }).join('') + '</ul></details>' :
        (r.conforme ? '<div class="alert alert-ok" style="margin:12px 0">Objetivo em conformidade: nenhum indicador deflator.</div>' : '')) +
      (r.ciclo && !r.metaDefinida ? '<p class="muted" style="font-size:12.5px">* Este objetivo ainda não tem meta no ciclo <b>' + h(r.ciclo.nome) + '</b>; está sendo considerada a meta de 100%. <a href="#" data-on-click="UI.formMetasCiclo(' + r.ciclo.id + ');return false">Definir metas do ciclo</a></p>' : '') +
      '<div class="veb-diag"><div class="veb-diag-i st-' + r.status + '"><b>Curva ABC · ' + h(MET.ROTULO[r.status]) + '</b><span>' + h(MET.ABC_TXT[r.status] || 'Sem dados suficientes para classificar.') + '</span></div>' +
      '<div class="veb-diag-i ' + sg + '"><b>Desvio Six Sigma · ' + (r.sigma ? h(MET.SIGMA_ROT[r.sigma]) : 'Sem dados') + '</b><span>' + (r.sigma ? h(MET.SIGMA_TXT[r.sigma]) : 'Sem dados suficientes para avaliar o desvio.') + (r.sigmaElevado ? ' <b>Risco elevado pela situação do objetivo (há itens ou indicadores em atenção ou críticos).</b>' : '') + '</span></div></div>' +
      (r.ciclo ? '<div class="toolbar" style="margin-top:10px"><button type="button" class="btn btn-sm btn-outline" data-on-click="UI.formMeta(' + oid + ',' + r.ciclo.id + ')">Meta do objetivo no ciclo</button></div>' : '') + '</div>';
    html += '<div class="card"><div class="toolbar"><h2 style="margin:0">Capacidades que serão modificadas para atingir o objetivo</h2><div class="sp"></div>' +
      (r.caps.length > 1 ? '<button type="button" class="btn btn-sm btn-outline" data-on-click="UI.abrirPesosCap(' + oid + ')">⚖ Pesos das capacidades (AHP)</button>' : '') +
      '<button type="button" class="btn btn-sm" data-on-click="UI.incluirCap(' + oid + ')">+ Incluir capacidade</button></div>' +
      ajuda('Fluxo: <b>1)</b> inclua as capacidades que serão modificadas; <b>2)</b> em cada capacidade, identifique as <b>dimensões</b>; <b>3)</b> em cada dimensão, <b>vincule os indicadores</b>. ICV = Σ Wc × C (C = IHC ÷ meta do objetivo no ciclo, limitado a 100%); a situação segue a Curva ABC (acima de 95% em conformidade · 75% a 95% em atenção · abaixo de 75% estado crítico).') +
      (r.caps.length ? r.caps.map(blocoCapacidade).join('') : '<p class="vazio">Nenhuma capacidade neste objetivo. Use <b>+ Incluir capacidade</b> para escolher uma existente ou cadastrar uma nova.</p>') + '</div>';
    html += planoHtml(oid, r.ciclo);
    return pagina('dashboard', html);
  }

  /* ====================== INDICADOR: ficha (idêntica ao SISREL) ====================== */
  function linhaCiclo(c) {
    c = c || {};
    return '<div class="ciclo-row"><label>Início<input type="date" class="cm-ini" value="' + h(String(c.data_inicio || '').slice(0, 10)) + '"></label>' +
      '<label>Término<input type="date" class="cm-fim" value="' + h(String(c.data_fim || '').slice(0, 10)) + '"></label>' +
      '<label>Meta<input type="number" step="any" class="cm-meta" value="' + h(c.meta != null ? c.meta : '') + '" placeholder="Ex.: 95"></label>' +
      '<button type="button" class="btn btn-sm btn-danger" title="Remover ciclo" data-on-click="this.parentNode.remove()">×</button></div>';
  }
  function linhaItem(it) {
    it = it || {};
    return '<div class="it-row" data-id="' + h(it.id || '') + '" data-peso="' + h(it.peso != null ? it.peso : 1) + '"><input class="it-nome" placeholder="Nome do item" value="' + h(it.nome || '') + '">' +
      '<input class="it-uni" placeholder="Unidade" value="' + h(it.unidade || '') + '"><input class="it-meta" type="number" step="any" title="Meta do item (opcional; se vazia, vale a meta do indicador)" placeholder="Meta do item" value="' + h(it.meta != null ? it.meta : '') + '"><input class="it-obs" placeholder="Observação" value="' + h(it.observacao || '') + '">' +
      '<button type="button" class="btn btn-sm btn-danger" data-on-click="this.parentNode.remove()">×</button></div>';
  }
  /** Lista de indicadores elegíveis (simples ou múltiplos) como componentes de um indicador composto. */
  UI.checksComp = function (indId, macroId, extra) {
    var sel = indId ? DB.rows('SELECT componente_id FROM indicador_comp WHERE indicador_id=?', [indId]).map(function (x) { return +x.componente_id; }) : [];
    (extra || []).forEach(function (e) { if (sel.indexOf(+e) < 0) sel.push(+e); });
    var l = DB.rows("SELECT id, codigo, nome, tipo, org_origem_id FROM indicadores WHERE COALESCE(tipo,'simples') <> 'composto' AND projeto_id IS NULL AND plano_acao_id IS NULL AND id <> ? AND (id IN (SELECT indicador_id FROM ind_processos WHERE processo_id IN (SELECT id FROM processos WHERE macro_id = ?)) OR (macro_id = ? AND org_origem_id IS NOT NULL)) ORDER BY codigo, nome", [indId || 0, macroId || 0, macroId || 0]);
    var bar = (macroId && window.OrgSub && OrgSub.tem()) ? '<div class="mb-1 no-print"><button type="button" class="btn btn-sm btn-outline-success" data-on-click="OrgSub.escolherComp(' + (+macroId) + ',' + (+indId || 0) + ')"><i class="bi bi-plus-lg"></i> Vincular indicador (organização e subordinadas)</button></div>' : '';
    if (!l.length) return '<div id="wrap_comp">' + bar + '<div class="vazio">Nenhum processo deste macroprocesso possui indicador. Cadastre antes os indicadores nos processos (botão Indicador do processo)' + (bar ? ' ou vincule indicadores das subordinadas' : '') + '; eles ficarão disponíveis aqui.</div></div>';
    return '<div id="wrap_comp">' + bar + '<div class="caixa-lista" id="lista_comp" style="max-height:260px;overflow-y:auto">' + l.map(function (x) {
      return '<label class="d-flex align-items-center gap-2 small" style="padding:2px 4px"><input type="checkbox" class="i_compchk" data-id="' + x.id + '"' + (sel.indexOf(+x.id) >= 0 ? ' checked' : '') + '> <span>' + h(x.codigo || '') + ' — ' + h(x.nome) + (x.tipo === 'multiplo' ? ' <span class="muted">(múltiplo)</span>' : '') + '</span>' +
        (x.org_origem_id ? '<button type="button" class="btn btn-sm btn-danger ms-auto no-print" title="Remove o vínculo com este macroprocesso (os dados da subordinada não são alterados)" data-on-click="OrgSub.desvincularComp(' + x.id + ',' + (+macroId) + ',' + (+indId || 0) + ')">Desvincular</button>' : '') + '</label>';
    }).join('') + '</div></div>';
  };
  UI.addCicloMeta = function () { document.getElementById('lista_ciclos').insertAdjacentHTML('beforeend', linhaCiclo()); };
  UI.addItemInd = function () { document.getElementById('lista_itens').insertAdjacentHTML('beforeend', linhaItem()); };
  UI.tipoInd = function () {
    var t = val('i_tipo');
    document.getElementById('bloco_simples').style.display = t === 'simples' ? '' : 'none';
    document.getElementById('bloco_multiplo').style.display = t === 'multiplo' ? '' : 'none';
    document.getElementById('bloco_composto').style.display = t === 'composto' ? '' : 'none';
  };
  /** Cadastro do indicador em página própria (mesmo padrão dos cadastros de projeto, processo e risco). */
  UI.formIndicador = function (id, fatorId) { w.Nav.ir('#/indicador-form?id=' + (id || 0) + (fatorId ? '&fator=' + fatorId : '') + (!id && UI._procPre ? '&processo=' + UI._procPre : '')); };
  UI.novoIndicador = function (pid) { UI._procPre = null; w.Nav.ir('#/indicador-form?id=0' + (pid ? '&processo=' + pid : '')); };
  function indEstado(d, id, salvo) {
    var st = document.getElementById('indSt'); if (st) st.textContent = salvo ? 'Salvo ✓' : 'Alterações não salvas…';
    ['indAbrir', 'indDel'].forEach(function (b) { var e = document.getElementById(b); if (e) e.disabled = !id; });
    var ab = document.getElementById('indAbrir'); if (ab) { if (id) { ab.setAttribute('href', '#/indicador?id=' + id); ab.classList.remove('disabled'); } }
    var t = document.getElementById('indTitulo'); if (t) t.textContent = id ? (val('i_nome').trim() || 'Editar indicador') : 'Novo indicador';
  }
  UI.paginaFormIndicador = function (q) {
    var id = parseInt(q.id, 10) || 0, r = id ? DB.one('SELECT * FROM indicadores WHERE id=?', [id]) : null;
    if (id && !r) { w.Nav.ir('#/indicadores'); return ''; }
    if (!r) r = { processo_id: parseInt(q.processo, 10) || null, nome: '', polaridade: 'maior_melhor', tipo: q.macro ? 'composto' : 'simples', unidade: '', item_nome: '', observacao: '', om_responsavel: '', usuario_cadastro: '' };
    var macroId = parseInt(r.macro_id || q.macro, 10) || 0, macro = macroId ? DB.one('SELECT id, nome FROM macroprocessos WHERE id=?', [macroId]) : null; if (!macro) macroId = 0;
    var iniSel = r.iniciativa_id ? String(r.iniciativa_id) : (q.iniciativa ? String(parseInt(q.iniciativa, 10) || '') : '');
    var vinc = (iniSel || r.vinculo === 'iniciativa') ? 'iniciativa' : 'processo', tipo = r.tipo === 'multiplo' ? 'multiplo' : (r.tipo === 'composto' ? 'composto' : 'simples'), fatorId = parseInt(q.fator, 10) || 0;
    var ciclos = id ? MET.ciclosInd(id) : []; if (!ciclos.length) ciclos = [{}];
    var dvI = w.IndCtx ? w.IndCtx.destinoInd(r, q) : null;
    var itens = id ? MET.itensIndicador(id) : []; if (!itens.length) itens = [{}, {}];
    setTimeout(function () { var d = document.getElementById('formInd'); if (!d) return; var marca = function () { indEstado(d, parseInt(d.getAttribute('data-id'), 10) || 0, false); }; d.addEventListener('input', marca); d.addEventListener('change', marca); }, 30);
    return '<div class="pagina fpg" id="formInd" data-id="' + h(id) + '" data-fator="' + h(fatorId) + '" data-volta="' + h(dvI ? dvI.href : '#/indicadores') + '"><div class="d-flex align-items-center gap-2 mb-3 flex-wrap"><a class="btn btn-outline-secondary btn-sm" href="' + h(dvI ? dvI.href : '#/indicadores') + '"><i class="bi bi-arrow-left"></i> ' + h(dvI ? dvI.rotulo : 'Indicadores') + '</a>' +
      '<h5 class="mb-0 flex-grow-1" id="indTitulo" style="color:var(--verde-esc)">' + (id ? h(r.nome) : 'Novo indicador') + '</h5><span class="ajuda" id="indSt">Pronto</span>' +
      '<button class="btn btn-success btn-sm" data-on-click="UI.indFormSalvar()"><i class="bi bi-save"></i> Salvar</button>' +
      '<a class="btn btn-outline-primary btn-sm' + (id ? '' : ' disabled') + '" id="indAbrir" href="' + (id ? '#/indicador?id=' + id : '#') + '" title="Registro de valores, gráfico, análise e plano de ação"><i class="bi bi-graph-up-arrow"></i> Abrir indicador</a>' +
      '<button class="btn btn-outline-danger btn-sm" id="indDel" data-on-click="UI.indFormExcluir()" ' + (id ? '' : 'disabled') + '><i class="bi bi-trash"></i> Excluir</button></div>' +
      '<div class="cartao mb-3"><h2><span class="passo">1</span><i class="bi bi-graph-up-arrow"></i> Identificação do indicador</h2><div class="corpo"><div class="row g-3">' +
      '<div class="col-md-4 campo"><label>Tipo *</label><select class="form-select" id="i_tipo" data-on-change="UI.tipoInd()">' +
      '<option value="simples"' + (tipo === 'simples' ? ' selected' : '') + '>Simples (um item mensurável)</option>' +
      '<option value="multiplo"' + (tipo === 'multiplo' ? ' selected' : '') + '>Múltiplo (vários itens — ex.: gêneros)</option>' +
      (macroId ? '<option value="composto"' + (tipo === 'composto' ? ' selected' : '') + '>Composto (reúne os indicadores dos processos do macroprocesso)</option>' : '') + '</select>' + (macroId ? '<small class="muted">Macroprocesso da CVA: <b>' + h(macro.nome) + '</b></small>' : '') + '</div>' +
      '<div class="col-md-8 campo"><label>Nome do indicador *</label><input class="form-control" id="i_nome" maxlength="300" value="' + h(r.nome) + '" placeholder="Ex.: Disponibilidade do serviço / Taxa de resolução" autocomplete="off"></div>' +
      '<div class="col-12 campo"><label>Tipo de medição *</label><select class="form-select" id="i_tm"><option value="entrega"' + ((r.tipo_medicao || 'entrega') !== 'melhoria' ? ' selected' : '') + '>Entrega — disponibilidade, prontidão ou qualidade da entrega de um ou mais processos</option><option value="melhoria"' + (r.tipo_medicao === 'melhoria' ? ' selected' : '') + '>Melhoria — aperfeiçoamento, melhoria ou otimização de um processo impactado por iniciativa</option></select><small class="muted">Indica o que o indicador mede: se garante a entrega do processo (ou de vários processos) ou se acompanha o efeito de uma iniciativa que melhora o processo.</small></div>' +
      '<input type="hidden" id="i_vinc" value="' + vinc + '"><input type="hidden" id="i_macro" value="' + macroId + '">' +
      '<div class="col-md-6 campo" id="i_wproj" style="' + (vinc === 'iniciativa' ? '' : 'display:none') + '"><label>Iniciativa estratégica</label><select class="form-select" id="i_proj">' + UI.optsIniInd(iniSel) + '</select><small class="muted">Indicador que mede a iniciativa. Opcionalmente, vincule também o processo que ela busca melhorar.</small></div>' +
      '<div class="col-md-6 campo" id="i_wnat" style="' + (vinc === 'iniciativa' ? '' : 'display:none') + '"><label>Natureza do indicador</label><select class="form-select" id="i_nat"><option value="resultado"' + (r.natureza !== 'execucao' ? ' selected' : '') + '>Resultado — mede o efeito da iniciativa (pode compor dimensões e o ICV)</option><option value="execucao"' + (r.natureza === 'execucao' ? ' selected' : '') + '>Execução — mede a entrega, o prazo ou o esforço (só acompanhamento)</option></select></div>' +
      '<div class="col-12 campo" id="i_wacao" style="' + (vinc === 'iniciativa' ? '' : 'display:none') + '"><label>Ação corretiva</label><textarea class="form-control" id="i_acao" rows="2" maxlength="1000" placeholder="O que será feito quando o indicador estiver em atenção ou crítico">' + h(r.acao_corretiva || '') + '</textarea></div>' +
      (function () {
        var pf = parseInt(q.processo, 10) || (id && vinc === 'processo' && !macroId ? (+r.processo_id || 0) : 0), pn = pf ? DB.one('SELECT nome FROM processos WHERE id=?', [pf]) : null;
        if (pn) return '<div class="col-md-6 campo" id="i_wproc"><label>Processo</label><div class="form-control-plaintext fw-semibold"><i class="bi bi-diagram-3"></i> ' + h(pn.nome) + '</div><small class="muted">O indicador pertence a este processo.</small><div hidden>' + UI.checksProc(id, pf) + '</div></div>';
        return '<div class="col-md-6 campo" id="i_wproc" style="' + (macroId ? 'display:none' : '') + '"><label>Processos vinculados</label>' + UI.checksProc(id, r.processo_id) + '<small class="muted">Pode ficar em branco.</small></div>';
      })() +
      '<div class="col-md-6 campo"><label>Polaridade (direção desejada) *</label><select class="form-select" id="i_pol">' +
      '<option value="maior_melhor"' + (r.polaridade !== 'menor_melhor' ? ' selected' : '') + '>📈 Quanto MAIOR, melhor (ex.: disponibilidade, cobertura)</option>' +
      '<option value="menor_melhor"' + (r.polaridade === 'menor_melhor' ? ' selected' : '') + '>📉 Quanto MENOR, melhor (ex.: perdas, avarias)</option></select>' +
      '<small class="muted">Para "menor é melhor", a meta ideal costuma ser <b>0</b>.</small></div></div></div></div>' +
      '<div class="cartao mb-3"><h2><span class="passo">2</span><i class="bi bi-bullseye"></i> Metas por ciclo</h2><div class="corpo">' +
      '<div id="lista_ciclos" class="caixa-lista">' + ciclos.map(linhaCiclo).join('') + '</div>' +
      '<button type="button" class="btn btn-sm btn-outline-secondary mt-2" data-on-click="UI.addCicloMeta()"><i class="bi bi-plus-lg"></i> Adicionar ciclo</button>' +
      '<div class="ajuda mt-2">A meta é definida <b>somente pelos ciclos</b> (um ou vários). Todos os itens obedecem à meta do ciclo vigente em cada mês.</div></div></div>' +
      '<div class="cartao mb-3"><h2><span class="passo">3</span><i class="bi bi-rulers"></i> O que é medido</h2><div class="corpo">' +
      '<div id="bloco_simples" class="row g-3" style="' + (tipo === 'simples' ? '' : 'display:none') + '">' +
      '<div class="col-md-6 campo"><label>Item *</label><input class="form-control" id="i_item" value="' + h(r.item_nome || '') + '" placeholder="Ex.: Solicitações respondidas"></div>' +
      '<div class="col-md-6 campo"><label>Unidade *</label><input class="form-control" id="i_uni" value="' + h(r.unidade || '') + '" placeholder="Ex.: unidades, horas, %"></div>' +
      '<div class="col-12 campo"><label>Observação</label><input class="form-control" id="i_obs" value="' + h(r.observacao || '') + '" placeholder="Observações adicionais"></div></div>' +
      '<div id="bloco_multiplo" style="' + (tipo === 'multiplo' ? '' : 'display:none') + '"><label class="fw-semibold small mb-1">Itens do indicador *</label>' +
      '<div id="lista_itens" class="caixa-lista">' + itens.map(linhaItem).join('') + '</div><button type="button" class="btn btn-sm btn-outline-secondary mt-2" data-on-click="UI.addItemInd()"><i class="bi bi-plus-lg"></i> Adicionar item</button>' +
      '<div class="ajuda mt-2">Cada item pode ter a sua <b>meta</b> (opcional; sem meta própria vale a do indicador). O valor do indicador é a média ponderada dos itens, confrontada com a meta do próprio indicador; itens abaixo da sua meta são <b>deflatores</b>. Os pesos podem ser calculados por AHP na página do indicador.</div>' +
      '<div class="campo mt-3"><label>Observação geral do indicador</label><input class="form-control" id="i_obsm" value="' + h(r.observacao || '') + '"></div></div>' +
      '<div id="bloco_composto" style="' + (tipo === 'composto' ? '' : 'display:none') + '"><label class="fw-semibold small mb-1">Indicadores componentes * <small class="muted">(mínimo 2)</small></label>' + UI.checksComp(id, macroId) +
      '<div class="ajuda mt-2">Cada componente traz a sua série histórica, o último valor lançado e a sua própria meta. O valor do indicador composto é a média ponderada dos componentes (pesos por AHP, na página do indicador), confrontada com a meta definida acima. Componentes abaixo da própria meta são deflatores. Os valores são lançados nos próprios componentes.</div>' +
      '<div class="campo mt-3"><label>Observação geral do indicador</label><input class="form-control" id="i_obsc" value="' + h(tipo === 'composto' ? (r.observacao || '') : '') + '"></div></div></div></div>' +
      '<div class="cartao mb-3"><h2><span class="passo">4</span><i class="bi bi-person-badge"></i> Responsabilidade pelo cadastro</h2><div class="corpo"><div class="row g-3">' +
      '<div class="col-md-6 campo"><label>Área responsável *</label><input class="form-control" id="i_om" value="' + h(r.om_responsavel || '') + '" placeholder="Ex.: Diretoria de Planejamento"></div>' +
      '<div class="col-md-6 campo"><label>Usuário responsável pelo cadastro *</label><input class="form-control" id="i_usr" value="' + h(r.usuario_cadastro || '') + '" placeholder="Ex.: Gestor da capacidade"></div></div></div></div>' +
      (id ? '' : '<div class="ajuda">Depois de salvar, use <b>Abrir indicador</b> para registrar os valores mensais e acompanhar a análise.</div>') + '</div>';
  };
  UI.indFormSalvar = function () {
    var d = document.getElementById('formInd'); if (!d) return;
    var id = parseInt(d.getAttribute('data-id'), 10) || 0, fatorId = parseInt(d.getAttribute('data-fator'), 10) || 0;
    var nome = val('i_nome').trim(), tipo = ({ multiplo: 'multiplo', composto: 'composto' })[val('i_tipo')] || 'simples', pol = val('i_pol'), compIds = [];
    if (!nome) { alert('Informe o nome do indicador.'); document.getElementById('i_nome').focus(); return; }
    var ciclos = [], okC = true;
    Array.prototype.forEach.call(document.querySelectorAll('#lista_ciclos .ciclo-row'), function (row) {
      var ini = row.querySelector('.cm-ini').value, fim = row.querySelector('.cm-fim').value, mt = parseFloat(row.querySelector('.cm-meta').value);
      if (!ini && !fim && isNaN(mt)) return;
      if (!ini || !fim || isNaN(mt) || fim < ini) { okC = false; return; }
      ciclos.push({ ini: ini, fim: fim, meta: mt });
    });
    if (!okC || !ciclos.length) { alert('Informe ao menos um ciclo de meta com início, término (posterior ao início) e meta.'); return; }
    var itens = [];
    if (tipo === 'multiplo') {
      Array.prototype.forEach.call(document.querySelectorAll('#lista_itens .it-row'), function (row, k) {
        var n = row.querySelector('.it-nome').value.trim(); if (!n) return;
        itens.push({ id: parseInt(row.getAttribute('data-id'), 10) || 0, nome: n, unidade: row.querySelector('.it-uni').value.trim(), meta: (function (v) { v = parseFloat(v); return isNaN(v) ? null : v; })(row.querySelector('.it-meta').value), obs: row.querySelector('.it-obs').value.trim(), peso: parseFloat(row.getAttribute('data-peso')) || 1, ordem: k });
      });
      if (itens.length < 2) { alert('Um indicador múltiplo precisa de pelo menos 2 itens.'); return; }
    } else if (tipo === 'composto') {
      compIds = Array.prototype.filter.call(document.querySelectorAll('.i_compchk'), function (c) { return c.checked; }).map(function (c) { return parseInt(c.getAttribute('data-id'), 10); });
      if (compIds.length < 2) { alert('Um indicador composto precisa de pelo menos 2 indicadores componentes.'); return; }
    } else if (!val('i_item').trim() || !val('i_uni').trim()) { alert('Informe o item e a unidade.'); return; }
    var om = val('i_om').trim(), usr = val('i_usr').trim();
    if (!om || !usr) { alert('Informe a área responsável e o usuário responsável pelo cadastro.'); return; }
    if (id) {
      var ant = DB.one('SELECT tipo FROM indicadores WHERE id=?', [id]) || {};
      if ((ant.tipo || 'simples') !== tipo && !confirm('Mudar o tipo do indicador deixa de considerar os registros já lançados no tipo anterior. Continuar?')) return;
    }
    var simpl = tipo === 'simples', obs = tipo === 'multiplo' ? val('i_obsm') : (tipo === 'composto' ? val('i_obsc') : val('i_obs')), uni = simpl ? val('i_uni').trim() : '', item = simpl ? val('i_item').trim() : '';
    var macroSel = parseInt(val('i_macro'), 10) || 0; if (tipo === 'composto' && !macroSel) { alert('O indicador composto só pode ser criado para um macroprocesso da CVA.'); return; }
    var vincSel = val('i_vinc') === 'iniciativa' ? 'iniciativa' : 'processo', iniId = vincSel === 'iniciativa' ? (parseInt(val('i_proj'), 10) || null) : null, natSel = vincSel === 'iniciativa' && val('i_nat') === 'execucao' ? 'execucao' : 'resultado', acaoCor = vincSel === 'iniciativa' ? val('i_acao').trim() : '', procIds = Array.prototype.map.call(document.querySelectorAll('.i_procchip'), function (c) { return parseInt(c.getAttribute('data-id'), 10); }).filter(Boolean), procId = procIds[0] || null;
    if (vincSel === 'iniciativa' && !iniId) { alert('Escolha a iniciativa estratégica do indicador.'); return; }
    try {
      id = DB.tx(function () {
        if (id) DB.run('UPDATE indicadores SET nome=?, polaridade=?, tipo=?, unidade=?, item_nome=?, observacao=?, om_responsavel=?, usuario_cadastro=?, responsavel=? WHERE id=?', [nome, pol, tipo, uni, item, obs, om, usr, om, id]);
        else {
          var cod = MET.proximoCodigoInd();
          DB.run("INSERT INTO indicadores (codigo, nome, polaridade, tipo, unidade, item_nome, observacao, om_responsavel, usuario_cadastro, responsavel, periodicidade, status) VALUES (?,?,?,?,?,?,?,?,?,?, 'mensal', 'ativo')", [cod, nome, pol, tipo, uni, item, obs, om, usr, om]);
          id = (DB.one('SELECT id FROM indicadores WHERE codigo=? ORDER BY id DESC', [cod]) || {}).id;
        }
        DB.run('UPDATE indicadores SET processo_id=?, vinculo=?, iniciativa_id=?, natureza=?, acao_corretiva=?, macro_id=?, tipo_medicao=? WHERE id=?', [procId, vincSel, iniId, natSel, acaoCor, macroSel || null, (val('i_tm') === 'melhoria' ? 'melhoria' : 'entrega'), id]);
        DB.run('DELETE FROM ind_processos WHERE indicador_id=?', [id]);
        procIds.forEach(function (pid) { DB.run('INSERT OR IGNORE INTO ind_processos (indicador_id, processo_id) VALUES (?,?)', [id, pid]); });
        DB.run('DELETE FROM ind_ciclos WHERE indicador_id=?', [id]);
        ciclos.forEach(function (c) { DB.run('INSERT INTO ind_ciclos (indicador_id, data_inicio, data_fim, meta) VALUES (?,?,?,?)', [id, c.ini, c.fim, c.meta]); });
        if (tipo === 'multiplo') {
          var mantidos = itens.filter(function (i) { return i.id; }).map(function (i) { return i.id; });
          DB.rows('SELECT id FROM indicador_itens WHERE indicador_id=?', [id]).forEach(function (e) {
            if (mantidos.indexOf(e.id) < 0) { DB.run('DELETE FROM lanc_itm WHERE item_id=?', [e.id]); DB.run('DELETE FROM indicador_itens WHERE id=?', [e.id]); }
          });
          itens.forEach(function (i) {
            if (i.id) DB.run('UPDATE indicador_itens SET nome=?, unidade=?, observacao=?, meta=?, ordem=? WHERE id=?', [i.nome, i.unidade, i.obs, i.meta, i.ordem, i.id]);
            else DB.run('INSERT INTO indicador_itens (indicador_id, nome, unidade, observacao, meta, peso, ordem) VALUES (?,?,?,?,?,?,?)', [id, i.nome, i.unidade, i.obs, i.meta, 1 / itens.length, i.ordem]);
          });
          if (itens.some(function (i) { return !i.id; })) DB.run('UPDATE indicador_itens SET peso=? WHERE indicador_id=?', [1 / itens.length, id]);
        }
        if (tipo === 'composto') {
          var ja = DB.rows('SELECT componente_id FROM indicador_comp WHERE indicador_id=?', [id]).map(function (x) { return +x.componente_id; }), novos = compIds.some(function (c) { return ja.indexOf(c) < 0; });
          DB.rows('SELECT componente_id FROM indicador_comp WHERE indicador_id=?', [id]).forEach(function (x) { if (compIds.indexOf(+x.componente_id) < 0) DB.run('DELETE FROM indicador_comp WHERE indicador_id=? AND componente_id=?', [id, x.componente_id]); });
          compIds.forEach(function (c, k) { if (ja.indexOf(c) < 0) DB.run('INSERT INTO indicador_comp (indicador_id, componente_id, peso, ordem) VALUES (?,?,?,?)', [id, c, 1 / compIds.length, k]); });
          if (novos || ja.length !== compIds.length) DB.run('UPDATE indicador_comp SET peso=? WHERE indicador_id=?', [1 / compIds.length, id]);
        } else DB.run('DELETE FROM indicador_comp WHERE indicador_id=?', [id]);
        if (fatorId && !DB.one('SELECT id FROM indicador_fatores WHERE indicador_id=? AND fator_id=?', [id, fatorId])) {
          DB.run('INSERT INTO indicador_fatores (indicador_id, fator_id, grh) VALUES (?,?,0)', [id, fatorId]);
          var qtd = DB.one('SELECT COUNT(*) n FROM indicador_fatores WHERE fator_id=?', [fatorId]).n;
          DB.run('UPDATE indicador_fatores SET grh=? WHERE fator_id=?', [1 / qtd, fatorId]);
        }
        return id;
      });
    } catch (e) { alert(MsgErro.texto(e)); return; }
    var novo = !(parseInt(d.getAttribute('data-id'), 10) || 0);
    d.setAttribute('data-id', id); d.setAttribute('data-fator', '0'); UI._procPre = null; indEstado(d, id, true);
    if (novo) { history.replaceState(null, '', '#/indicador-form?id=' + id); w.Nav.atual = '#/indicador-form?id=' + id; }
    var vlt = d.getAttribute('data-volta'); if (vlt && vlt.indexOf('#/indicadores') !== 0) { setTimeout(function () { w.Nav.ir(vlt); }, 350); }
  };
  UI.indFormExcluir = function () {
    var d = document.getElementById('formInd'), id = parseInt(d && d.getAttribute('data-id'), 10) || 0; if (id) UI.excluirIndicador(id);
  };
  UI.alternarInd = function (id) {
    var r = DB.one('SELECT status FROM indicadores WHERE id=?', [id]); if (!r) return;
    var novo = r.status === 'inativo' ? 'ativo' : 'inativo';
    if (novo === 'inativo' && !confirm('Inativar o indicador? Ele deixa de compor a situação, o IHC e o ICV, mas seus registros são preservados.')) return;
    DB.run('UPDATE indicadores SET status=? WHERE id=?', [novo, id]); DB.persistir(); rota();
  };
  UI.excluirIndicador = function (id) {
    var r = DB.one('SELECT nome FROM indicadores WHERE id=?', [id]); if (!r) return;
    if (!confirm('Excluir o indicador "' + r.nome + '" e todos os seus registros de valores?\nEsta ação não pode ser desfeita.')) return;
    var fx = DB.one('SELECT f.capacidade_id c FROM indicador_fatores x JOIN fatores_determinantes f ON f.id=x.fator_id WHERE x.indicador_id=?', [id]);
    var dv = w.IndCtx ? w.IndCtx.destinoInd(DB.one('SELECT * FROM indicadores WHERE id=?', [id]), {}) : null;
    apagarIndicador(id); DB.persistir();
    if (location.hash.indexOf('#/indicador') === 0) location.hash = (dv && dv.href) || '#/indicadores'; else rota();
  };

  /* ---------- registros de valor ---------- */
  function mesAtual() { return new Date().toISOString().slice(0, 7); }
  function lerMes(txt) {
    txt = String(txt || '').trim();
    if (/^\d{4}-\d{2}/.test(txt)) return txt.slice(0, 7);
    var m = txt.match(/^(\d{1,2})\/(\d{4})$/); if (m) return m[2] + '-' + ('0' + m[1]).slice(-2);
    return '';
  }
  UI.formLanc = function (indId, mesEd) {
    var ind = DB.one('SELECT * FROM indicadores WHERE id=?', [indId]); if (!ind) return;
    var multi = ind.tipo === 'multiplo', mes = mesEd || mesAtual(), corpo;
    if (multi) {
      var itens = MET.itensIndicador(indId);
      corpo = '<div class="campo"><label>Mês de referência *</label><input type="month" id="l_mes" value="' + h(mes) + '" placeholder="AAAA-MM"></div><div class="campo"><label>Valores por item</label>' +
        itens.map(function (it) {
          var r = DB.one('SELECT valor FROM lanc_itm WHERE item_id=? AND mes_ano=?', [it.id, mes]);
          return '<div class="lanc-item"><span>' + h(it.nome) + (it.unidade ? ' <small class="muted">(' + h(it.unidade) + ')</small>' : '') + '</span><input type="number" step="any" class="l_item" data-id="' + h(it.id) + '" value="' + (r && r.valor != null ? r.valor : '') + '"></div>';
        }).join('') + '<small class="muted">Itens em branco não são registrados no mês.</small></div>';
    } else {
      var rr = DB.one('SELECT valor, observacao FROM lanc_ind WHERE indicador_id=? AND mes_ano=?', [indId, mes]) || {};
      corpo = '<div class="form-grid"><div class="campo"><label>Mês de referência *</label><input type="month" id="l_mes" value="' + h(mes) + '" placeholder="AAAA-MM"></div>' +
        '<div class="campo"><label>Valor' + (ind.unidade ? ' (' + h(ind.unidade) + ')' : '') + ' *</label><input type="number" step="any" id="l_valor" value="' + (rr.valor != null ? rr.valor : '') + '"></div>' +
        '<div class="campo" style="grid-column:1/-1"><label>Observação</label><input id="l_obs" value="' + h(rr.observacao || '') + '"></div></div>';
    }
    openModal(modal((mesEd ? 'Editar' : 'Novo') + ' registro — ' + ind.nome, (mesEd ? '' : ajuda('Se já houver registro no mês informado, ele será substituído.')) + corpo, 'data-on-click="UI.salvarLanc(' + indId + ')"'));
  };
  UI.salvarLanc = function (indId) {
    var ind = DB.one('SELECT * FROM indicadores WHERE id=?', [indId]), mes = lerMes(val('l_mes'));
    if (!mes) { alert('Informe o mês de referência.'); return; }
    if (ind.tipo === 'multiplo') {
      var algum = false;
      Array.prototype.forEach.call(document.querySelectorAll('.l_item'), function (el) {
        var v = parseFloat(el.value), iid = parseInt(el.getAttribute('data-id'), 10);
        DB.run('DELETE FROM lanc_itm WHERE item_id=? AND mes_ano=?', [iid, mes]);
        if (!isNaN(v)) { algum = true; DB.run('INSERT INTO lanc_itm (item_id, indicador_id, mes_ano, valor) VALUES (?,?,?,?)', [iid, indId, mes, v]); }
      });
      if (!algum) { alert('Informe o valor de ao menos um item.'); return; }
    } else {
      var v = parseFloat(val('l_valor')); if (isNaN(v)) { alert('Informe o valor.'); return; }
      DB.run('DELETE FROM lanc_ind WHERE indicador_id=? AND mes_ano=?', [indId, mes]);
      DB.run('INSERT INTO lanc_ind (indicador_id, mes_ano, valor, observacao) VALUES (?,?,?,?)', [indId, mes, v, val('l_obs')]);
    }
    persistirERota();
  };
  UI.excluirLanc = function (indId, mes) {
    if (!confirm('Excluir o registro de ' + MET.fmtMes(mes) + '?')) return;
    DB.run('DELETE FROM lanc_ind WHERE indicador_id=? AND mes_ano=?', [indId, mes]);
    DB.run('DELETE FROM lanc_itm WHERE indicador_id=? AND mes_ano=?', [indId, mes]);
    DB.persistir(); rota();
  };

    /* ---------- AXIA: vínculo indicador ↔ dimensão (lista de escolha do módulo Indicadores) ---------- */
  UI.vincularInd = function (fid) {
    /* sql-seguro: Vig.condInd() só monta inteiros de ids e nomes fixos de tabela — ver vigencia.js */
    var f = DB.one('SELECT * FROM fatores_determinantes WHERE id=?', [fid]); if (!f) return;
    var lista = DB.rows("SELECT i.id, i.codigo, i.nome, i.tipo, i.tipo_medicao, i.status, i.unidade, (SELECT GROUP_CONCAT(pr.nome, '; ') FROM ind_processos ip JOIN processos pr ON pr.id = ip.processo_id WHERE ip.indicador_id = i.id) AS proc FROM indicadores i WHERE COALESCE(i.tipo,'simples') <> 'composto' AND COALESCE(i.natureza,'resultado') <> 'execucao' AND i.id NOT IN (SELECT indicador_id FROM indicador_fatores WHERE fator_id=?) AND (i.id IN (SELECT ip.indicador_id FROM ind_processos ip WHERE ip.processo_id IN (" + Vig.processosImpactados() + ")) OR i.processo_id IN (" + Vig.processosImpactados() + "))" + " ORDER BY i.nome COLLATE NOCASE", [fid]);
    var corpo;
    if (!lista.length) {
      corpo = '<p class="vazio">Não há indicadores disponíveis. Só podem ser vinculados às dimensões os indicadores dos <b>processos impactados</b> pelas iniciativas estratégicas. Indique os processos impactados no <a href="#/estrategia">Planejamento Estratégico ▸ Desdobramento estratégico</a> e cadastre os indicadores desses processos no módulo Indicadores.</p>';
    } else {
      corpo = '<div class="campo" style="grid-column:1/-1"><label>Selecione os indicadores que compõem esta dimensão</label>' +
        '<div class="mb-2 d-flex flex-wrap gap-2 align-items-center"><input type="search" class="form-control form-control-sm" id="vi_busca" placeholder="Filtrar por código, nome ou processo…" data-on-input="UI.filtrarVinculoInd(this.value)" style="flex:1;min-width:180px">' +
        '<span class="small muted" id="vi_contagem">0 selecionado(s)</span></div>' +
        '<div class="caixa-lista" id="vi_lista" style="max-height:min(60vh,480px);overflow:auto;border:1px solid var(--borda,#dee2e6);border-radius:8px">' +
        '<table class="table table-sm table-hover align-middle mb-0"><thead class="table-light sticky-top"><tr>' +
        '<th style="width:42px" class="text-center"><input type="checkbox" class="form-check-input vi_ck_all" title="Marcar todos" data-on-click="UI.marcarTodosVinculo(this.checked)"></th>' +
        '<th style="width:100px">Código</th><th>Nome</th><th style="width:90px">Tipo</th><th style="width:90px">Medição</th><th>Processo</th><th style="width:70px">Status</th></tr></thead><tbody>' +
        lista.map(function (i) {
          return '<tr class="vi-row" data-txt="' + h((i.codigo + ' ' + i.nome + ' ' + (i.proc || '')).toLowerCase()) + '" data-on-click="UI.toggleVinculoRow(event, this)">' +
            '<td class="text-center" data-on-click="event.stopPropagation()"><input type="checkbox" class="form-check-input vi_ck" value="' + h(i.id) + '" data-on-change="UI.atualizarVinculoSel()" style="width:1.15rem;height:1.15rem;cursor:pointer"></td>' +
            '<td><b>' + h(i.codigo || '—') + '</b></td>' +
            '<td>' + h(i.nome) + (i.unidade ? ' <small class="muted">(' + h(i.unidade) + ')</small>' : '') + '</td>' +
            '<td><span class="badge text-bg-light border">' + (i.tipo === 'multiplo' ? 'múltiplo' : i.tipo === 'composto' ? 'composto' : 'simples') + '</span></td>' +
            '<td><span class="badge ' + (i.tipo_medicao === 'melhoria' ? 'text-bg-info' : 'text-bg-light border') + '">' + (i.tipo_medicao === 'melhoria' ? 'melhoria' : 'entrega') + '</span></td>' +
            '<td class="small">' + h(i.proc || '—') + '</td>' +
            '<td>' + (i.status === 'inativo' ? '<span class="badge badge-muted">inativo</span>' : '<span class="badge text-bg-success">ativo</span>') + '</td></tr>';
        }).join('') +
        '</tbody></table></div>' +
        '<small class="muted">Clique na linha ou no quadrado para selecionar. Os valores e metas vêm do módulo Indicadores; aqui apenas se escolhe o que compõe a dimensão.</small></div>';
    }
    openModal(modal('Vincular indicadores à dimensão ' + f.codigo + ' — ' + f.nome, corpo, lista.length ? 'data-on-click="UI.salvarVinculoInd(' + fid + ')"' : '', 'Vincular'), { wide: true, xwide: true });
    setTimeout(function () { UI.atualizarVinculoSel(); }, 0);
  };
  UI.filtrarVinculoInd = function (q) {
    q = String(q || '').trim().toLowerCase();
    Array.prototype.forEach.call(document.querySelectorAll('#vi_lista .vi-row'), function (tr) {
      tr.style.display = !q || (tr.getAttribute('data-txt') || '').indexOf(q) >= 0 ? '' : 'none';
    });
  };
  UI.toggleVinculoRow = function (ev, tr) {
    if (!tr) return;
    var ck = tr.querySelector('.vi_ck');
    if (!ck) return;
    ck.checked = !ck.checked;
    UI.atualizarVinculoSel();
  };
  UI.marcarTodosVinculo = function (on) {
    Array.prototype.forEach.call(document.querySelectorAll('#vi_lista .vi-row'), function (tr) {
      if (tr.style.display === 'none') return;
      var ck = tr.querySelector('.vi_ck');
      if (ck) ck.checked = !!on;
    });
    UI.atualizarVinculoSel();
  };
  UI.atualizarVinculoSel = function () {
    var n = 0;
    Array.prototype.forEach.call(document.querySelectorAll('#vi_lista .vi-row'), function (tr) {
      var ck = tr.querySelector('.vi_ck');
      var on = ck && ck.checked;
      if (on) n++;
      if (on) tr.classList.add('table-success'); else tr.classList.remove('table-success');
    });
    var el = document.getElementById('vi_contagem');
    if (el) el.textContent = n + ' selecionado(s)';
    var all = document.querySelector('.vi_ck_all');
    if (all) {
      var vis = Array.prototype.filter.call(document.querySelectorAll('#vi_lista .vi-row'), function (tr) { return tr.style.display !== 'none'; });
      var checked = vis.filter(function (tr) { var c = tr.querySelector('.vi_ck'); return c && c.checked; });
      all.checked = vis.length > 0 && checked.length === vis.length;
      all.indeterminate = checked.length > 0 && checked.length < vis.length;
    }
  };
  UI.salvarVinculoInd = function (fid) {
    var ids = Array.prototype.map.call(document.querySelectorAll('.vi_ck:checked'), function (e) { return parseInt(e.value, 10); });
    if (!ids.length) { alert('Marque ao menos um indicador.'); return; }
    ids.forEach(function (iid) { if (!DB.one('SELECT id FROM indicador_fatores WHERE indicador_id=? AND fator_id=?', [iid, fid])) DB.run('INSERT INTO indicador_fatores (indicador_id, fator_id, grh) VALUES (?,?,0)', [iid, fid]); });
    var qtd = DB.one('SELECT COUNT(*) n FROM indicador_fatores WHERE fator_id=?', [fid]).n;
    DB.run('UPDATE indicador_fatores SET grh=? WHERE fator_id=?', [1 / qtd, fid]);
    persistirERota();
  };
  UI.desvincularInd = function (iid, fid) {
    var i = DB.one('SELECT nome FROM indicadores WHERE id=?', [iid]); if (!i) return;
    if (!confirm('Desvincular "' + i.nome + '" desta dimensão? O indicador e seus registros permanecem no módulo Indicadores.')) return;
    DB.run('DELETE FROM indicador_fatores WHERE indicador_id=? AND fator_id=?', [iid, fid]);
    var qtd = DB.one('SELECT COUNT(*) n FROM indicador_fatores WHERE fator_id=?', [fid]).n;
    if (qtd) DB.run('UPDATE indicador_fatores SET grh=? WHERE fator_id=?', [1 / qtd, fid]);
    if (window.OrgSub) OrgSub.limparOrfao(iid);
    persistirERota();
  };
  /* sql-seguro: Vig.condObj() só devolve inteiros (ids coagidos com parseInt) ou 1=1 — ver vigencia.js */
  UI.optsObjInd = function (sel) { var l = []; try { l = DB.rows("SELECT id, codigo, nome FROM objetivos_estrategicos WHERE COALESCE(status,'ativo')<>'inativo' AND " + Vig.condObj('id') + " ORDER BY codigo"); } catch (e) { l = []; } if (sel && !l.some(function (o) { return o.id === +sel; })) { try { l = l.concat(DB.rows('SELECT id, codigo, nome FROM objetivos_estrategicos WHERE id=?', [+sel])); } catch (e2) { /* sem o atual */ } } return '<option value="">— nenhum —</option>' + l.map(function (o) { return '<option value="' + h(o.id) + '"' + (+sel === o.id ? ' selected' : '') + '>' + h(o.codigo + ' — ' + o.nome) + '</option>'; }).join(''); };
  UI.objDoInd = function (ind) { if (!ind || !ind.objetivo_id) return null; try { return DB.one('SELECT id, codigo, nome FROM objetivos_estrategicos WHERE id=?', [ind.objetivo_id]); } catch (e) { return null; } };
  UI.optsIniInd = function (sel) {
    var l = []; try { l = DB.rows("SELECT i.id, i.codigo, i.nome, a.codigo AS acod, o.codigo AS ocod FROM iniciativas_estrategicas i LEFT JOIN acoes_estrategicas a ON a.id = i.acao_id LEFT JOIN objetivos_estrategicos o ON o.id = a.objetivo_id ORDER BY o.codigo, a.ordem, i.ordem, i.id"); } catch (e) { l = []; }
    return '<option value="">— selecione —</option>' + l.map(function (p) { return '<option value="' + h(p.id) + '"' + (String(sel) === String(p.id) ? ' selected' : '') + '>' + h((p.ocod ? p.ocod + ' › ' : '') + (p.codigo ? p.codigo + ' — ' : '') + p.nome) + '</option>'; }).join('');
  };
  UI.checksProc = function (indId, pre) {
    var sel = indId ? DB.rows('SELECT processo_id FROM ind_processos WHERE indicador_id=?', [indId]).map(function (x) { return +x.processo_id; }) : (pre ? [+pre] : []), l = DB.rows('SELECT id, nome FROM processos ORDER BY nome COLLATE NOCASE');
    if (!l.length) return '<div class="muted">Nenhum processo cadastrado.</div>';
    var chip = function (p) { return '<span class="badge text-bg-light border i_procchip d-inline-flex align-items-center gap-1 mb-1 me-1" data-id="' + h(p.id) + '" style="white-space:normal;text-align:left;font-weight:500">' + h(p.nome) + ' <button type="button" class="btn-close" style="font-size:9px" aria-label="Remover" data-on-click="UI.remProcInd(this)"></button></span>'; };
    return '<div class="input-group"><select class="form-select" id="i_procsel"><option value="">— escolha o processo —</option>' + l.map(function (p) { return '<option value="' + h(p.id) + '">' + h(p.nome) + '</option>'; }).join('') + '</select><button type="button" class="btn btn-outline-primary" data-on-click="UI.addProcInd()"><i class="bi bi-plus-lg"></i> Adicionar</button></div>' +
      '<div id="i_procchips" class="mt-2">' + l.filter(function (p) { return sel.indexOf(+p.id) >= 0; }).map(chip).join('') + '</div>';
  };
  UI.addProcInd = function () {
    var s = document.getElementById('i_procsel'), box = document.getElementById('i_procchips'); if (!s || !box || !s.value) return;
    if (box.querySelector('.i_procchip[data-id="' + s.value.replace(/[^0-9]/g, '') + '"]')) { s.value = ''; return; }
    var nome = s.options[s.selectedIndex].text, sp = document.createElement('span');
    sp.className = 'badge text-bg-light border i_procchip d-inline-flex align-items-center gap-1 mb-1 me-1'; sp.setAttribute('data-id', s.value); sp.style.cssText = 'white-space:normal;text-align:left;font-weight:500';
    sp.appendChild(document.createTextNode(nome + ' '));
    var bt = document.createElement('button'); bt.type = 'button'; bt.className = 'btn-close'; bt.style.fontSize = '9px'; bt.setAttribute('aria-label', 'Remover'); bt.setAttribute('data-on-click', 'UI.remProcInd(this)');
    sp.appendChild(bt); box.appendChild(sp); s.value = '';
  };
  UI.remProcInd = function (el) { var c = el && el.closest ? el.closest('.i_procchip') : null; if (c && c.parentNode) c.parentNode.removeChild(c); };

  UI.vincInd = function () { var ini = document.getElementById('i_vinc').value === 'iniciativa'; ['i_wproj', 'i_wnat', 'i_wacao'].forEach(function (k) { var e = document.getElementById(k); if (e) e.style.display = ini ? '' : 'none'; }); };
  UI.optsProc = function (sel) { return '<option value="">— sem processo —</option>' + DB.rows('SELECT id, nome FROM processos ORDER BY nome COLLATE NOCASE').map(function (p) { return '<option value="' + h(p.id) + '"' + (+sel === p.id ? ' selected' : '') + '>' + h(p.nome) + '</option>'; }).join(''); };
  UI.procsLink = function (iid) { var l = DB.rows('SELECT p.id, p.nome FROM ind_processos ip JOIN processos p ON p.id = ip.processo_id WHERE ip.indicador_id = ? ORDER BY p.nome', [iid]); return l.length ? l.map(function (p) { return '<a href="#/folha?id=' + p.id + '">' + h(p.nome) + '</a>'; }).join('; ') : '—'; };
  UI.procLink = function (pid) { var p = pid ? DB.one('SELECT id, nome FROM processos WHERE id=?', [pid]) : null; return p ? '<a href="#/folha?id=' + p.id + '">' + h(p.nome) + '</a>' : '—'; };

  /* ====================== PÁGINA DO INDICADOR ====================== */
  var EDITORES = {};
  /** Indicadores de projeto e de plano de ação são automáticos (progresso lançado no próprio projeto/plano): não têm ficha nem formulário — abre-se o projeto/plano. */
  function destinoIndAuto(ind) {
    if (!ind) return '';
    var c = String(ind.codigo || ''), m;
    if (ind.plano_acao_id || /^PA-PROG-/.test(c)) { m = /^PA-PROG-(\d+)$/.exec(c); var a = ind.plano_acao_id || (m && +m[1]); return a ? '#/plano-acao?id=' + a : '#/projetos?tipo=planos'; }
    if (ind.projeto_id || /^PRJ-PROG-/.test(c)) { m = /^PRJ-PROG-(\d+)$/.exec(c); var j = ind.projeto_id || (m && +m[1]); return j ? '#/projeto?id=' + j : '#/projetos'; }
    return '';
  }
  function paginaIndicador(q) {
    var id = parseInt(q.id, 10), ind = DB.one('SELECT * FROM indicadores WHERE id=?', [id]);
    if (!ind) return pagina('lista', '<div class="card"><p class="vazio">Indicador não encontrado.</p><a class="btn" href="#/indicadores">Voltar</a></div>');
    var e = MET.avaliarIndicador(ind), comp = e.tipo === 'composto', multi = e.tipo === 'multiplo' || comp;
    var loc = DB.one('SELECT f.id fid, f.codigo fcod, f.nome fnome, c.id cid, c.codigo ccod, c.nome cnome FROM indicador_fatores x JOIN fatores_determinantes f ON f.id=x.fator_id JOIN capacidades c ON c.id=f.capacidade_id WHERE x.indicador_id=?', [id]);
    if (loc) ABA.dim[loc.cid] = loc.fid;
    var disp = MET.dispersao(e);
    var dvF = (!loc && w.IndCtx) ? w.IndCtx.destinoInd(ind, {}) : null;
    var html = '<div class="card"><div class="toolbar"><a class="btn btn-outline btn-sm" href="' + (loc ? '#/valor' : (dvF ? dvF.href : '#/indicadores')) + '">← ' + (loc ? 'Valor Estratégico' : (dvF ? dvF.rotulo : 'Indicadores')) + '</a>' + (loc ? '<a class="btn btn-outline btn-sm" style="margin-left:6px" href="#/valor/capacidade?id=' + loc.cid + '">' + h(loc.ccod) + ' · ' + h(loc.fcod) + ' (Valor Estratégico)</a>' : '') + '<div class="sp"></div>' +
      (comp ? '' : '<button type="button" class="btn btn-sm" data-on-click="UI.formLanc(' + id + ')">Registro</button>') +
      '<button type="button" class="btn btn-sm btn-outline" data-on-click="UI.slideInd(' + id + ',this)" title="Exportar um slide PowerPoint com o gráfico, a situação e os itens críticos"><i class="bi bi-file-earmark-slides"></i> Slide (.pptx)</button>' +
(/^(PRJ|PA)-PROG-/.test(ind.codigo || '') ? '<a class="btn btn-sm btn-outline" href="' + destinoIndAuto(ind) + '" title="Abrir ' + (/^PA-/.test(ind.codigo) ? 'o plano de ação' : 'o projeto') + ', onde o progresso é atualizado automaticamente"><i class="bi bi-box-arrow-up-right"></i> Abrir ' + (/^PA-/.test(ind.codigo) ? 'o plano de ação' : 'o projeto') + '</a>' : '') +
      '<button type="button" class="btn btn-sm btn-outline" data-on-click="UI.formIndicador(' + id + ',0)">Editar</button>' +
      '<button type="button" class="btn btn-sm btn-outline" data-on-click="UI.alternarInd(' + id + ')">' + (e.ativo ? 'Inativar' : 'Ativar') + '</button>' +
      (/^(PRJ|PA)-PROG-/.test(ind.codigo || '') ? '' : '<button type="button" class="btn btn-sm btn-danger" data-on-click="UI.excluirIndicador(' + id + ')">Excluir</button>') + '</div>' +
      '<div class="muted" style="font-size:12px">' + h(ind.codigo) + (loc ? ' · ' + h(loc.cnome) + ' · ' + h(loc.fnome) : '') + '</div><h2 style="margin:2px 0 8px">' + h(ind.nome) + (e.ativo ? '' : ' <span class="badge badge-muted">inativo</span>') + '</h2>' +
      '<div class="kpi-grid">' + kpi('Último valor', multi ? 'composto' : fmtVal(e.valor, ind.unidade), e.mes ? MET.fmtMes(e.mes) : 'sem registros') +
      kpi('Meta vigente', e.meta == null ? '—' : num(e.meta, 2), ind.polaridade === 'menor_melhor' ? 'menor é melhor' : 'maior é melhor') +
      kpi('% da meta', pct(e.pct, 1), '') + kpi('Desvio da meta', e.desvio == null ? '—' : num(e.desvio, 2), 'distância à meta') +
      '<div class="classe-card st-' + e.status + ' kpi-status"><div class="cc-top"><span class="cc-cod">Situação</span></div>' + chip(e.status) + '<div style="margin-top:6px">' + chipRisco(e.status) + '</div></div></div>' +
      (e.limitadoPorItens ? '<div class="alert alert-warn" style="margin:10px 0"><b>Desempenho médio na meta, mas o indicador não está em conformidade.</b> Há itens em atenção ou críticos, então a situação fica limitada a <b>Atenção</b> (evita falso positivo). Itens fora da meta: <ul style="margin:6px 0 0 18px">' +
        e.alertasItens.map(function (it) { return '<li><b>' + h(it.nome) + '</b> — ' + h(MET.ROTULO[it.status] || it.status) + ' (risco ' + h(MET.RISCO[it.status] || '—') + ')' + (it.pct != null ? ', ' + pct(it.pct, 0) + ' da meta' : '') + '</li>'; }).join('') + '</ul></div>' : '') +
      (multi && e.alertasItens && e.alertasItens.length && !e.limitadoPorItens ? '<div class="alert alert-warn" style="margin:10px 0"><b>Há itens abaixo da meta.</b> A situação do indicador (<b>' + h(MET.ROTULO[e.status] || e.status) + '</b>, risco <b>' + h(e.risco) + '</b>) vem do desempenho médio (% da meta atingido, ponderado pelos pesos dos itens).<ul style="margin:6px 0 0 18px">' +
        e.alertasItens.map(function (it) { return '<li><b>' + h(it.nome) + '</b> — ' + h(MET.ROTULO[it.status] || it.status) + ' (risco ' + h(MET.RISCO[it.status] || '—') + ')</li>'; }).join('') + '</ul></div>' : '') +
      '<div class="rel-ficha"><div><span>Tipo:</span> ' + (comp ? 'composto' : multi ? 'múltiplo' : 'simples') + '</div><div><span>Tipo de medição:</span> ' + (ind.tipo_medicao === 'melhoria' ? 'melhoria (aperfeiçoamento do processo impactado)' : 'entrega (disponibilidade e prontidão)') + '</div>' + (multi ? '' : '<div><span>Item:</span> ' + h(ind.item_nome || '—') + '</div><div><span>Unidade:</span> ' + h(ind.unidade || '—') + '</div>') +
      (ind.iniciativa_id ? '<div><span>Iniciativa:</span> ' + h((DB.one('SELECT nome FROM iniciativas_estrategicas WHERE id=?', [ind.iniciativa_id]) || {}).nome || '—') + '</div><div><span>Natureza:</span> ' + (ind.natureza === 'execucao' ? 'execução (só acompanhamento)' : 'resultado') + '</div>' + (ind.acao_corretiva ? '<div><span>Ação corretiva:</span> ' + h(ind.acao_corretiva) + '</div>' : '') : '') +
      '<div><span>Processo vinculado:</span> ' + UI.procsLink(ind.id) + '</div>' + '<div><span>Área responsável:</span> ' + h(ind.om_responsavel || '—') + '</div><div><span>Cadastro:</span> ' + h(ind.usuario_cadastro || '—') + '</div>' + (ind.observacao ? '<div><span>Observação:</span> ' + h(ind.observacao) + '</div>' : '') + '</div>' +
      '<div class="muted" style="font-size:12.5px;margin-top:6px"><b>Ciclos de metas:</b> ' + (e.ciclos.map(function (c) { return MET.fmtMes(String(c.data_inicio).slice(0, 7)) + ' a ' + MET.fmtMes(String(c.data_fim).slice(0, 7)) + ' → meta ' + num(c.meta, 2); }).join(' · ') || '—') + '</div></div>';

    html += '<div class="card"><h2>' + (w.OPTCharts.ehIniciativa(ind) ? 'Meta e progresso' : 'Evolução do indicador') + '</h2>' + (e.serie.length ? '<div class="chart-box" style="height:340px"><canvas id="g_ind"></canvas></div>' : '<p class="vazio">Sem registros — use o botão <b>Registro</b> para ver o gráfico.</p>') +
      (disp ? '<p class="muted" style="font-size:12.5px">Análise de dispersão (Six Sigma, exploratória — ' + disp.n + ' apurações): média ' + num(disp.media, 2) + ', desvio-padrão ' + num(disp.desvio, 2) + ', distância desfavorável à meta de ' + num(disp.z, 2) + ' desvios.</p>' : '') + '</div>';

    if (multi) {
      html += '<div class="card"><div class="toolbar"><h2 style="margin:0">' + (comp ? 'Indicadores componentes' : 'Itens do indicador') + '</h2><div class="sp"></div>' + (e.itens.length > 1 ? '<button type="button" class="btn btn-sm btn-outline" data-on-click="UI.' + (comp ? 'abrirPesosComp' : 'abrirPesosItens') + '(' + id + ')">⚖ Pesos ' + (comp ? 'dos componentes' : 'dos itens') + ' (AHP)</button>' : '') + '</div>' +
        '<table class="tabela-compacta"><thead><tr><th>' + (comp ? 'Componente' : 'Item') + '</th><th>Unidade</th><th class="num">Meta do item</th><th class="num">Último valor</th><th class="num">% da meta</th><th>Situação</th><th class="num">Peso</th></tr></thead><tbody>' +
        e.itens.map(function (i) { var tot = e.itens.reduce(function (s, x) { return s + (+x.peso || 0); }, 0) || 1; return '<tr class="sit-row sit-' + (i.status || 'sem-dados') + '"><td>' + (i.comp ? '<a href="#/indicador?id=' + i.id + '">' + h(i.nome) + '</a>' : h(i.nome)) + (i.deflator ? ' <span class="muted" title="Abaixo da própria meta">· deflator</span>' : '') + '</td><td>' + h(i.unidade || '') + '</td><td class="num">' + num(i.meta, 2) + '</td><td class="num">' + num(i.valor, 2) + '</td><td class="num">' + pct(i.pct, 0) + '</td><td>' + chip(i.status) + '</td><td class="num">' + pct((+i.peso || 0) / tot, 0) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    }

    var regAberto = true; try { regAberto = localStorage.getItem('valore.regAberto') !== '0'; } catch (er) {}
    html += '<div class="card"><h2 class="reg-tog" style="cursor:pointer;display:flex;align-items:center;gap:8px" data-on-click="UI.regTog(this)" role="button" tabindex="0" aria-expanded="' + regAberto + '" title="Clique para retrair ou expandir"><span class="reg-seta">' + (regAberto ? '▾' : '▸') + '</span> Registros de valores <small class="muted" style="font-weight:400">(' + e.serie.length + ')</small></h2><div class="reg-corpo"' + (regAberto ? '' : ' style="display:none"') + '>';
    if (!e.serie.length) html += '<p class="vazio">Nenhum registro lançado.</p>';
    else if (multi) {
      var meses = {}; e.itens.forEach(function (i) { i.registros.forEach(function (r) { (meses[r.mes_ano] = meses[r.mes_ano] || {})[i.id] = r.valor; }); });
      html += '<div class="tabela-wrap"><table class="tabela-compacta"><thead><tr><th>Mês</th>' + e.itens.map(function (i) { return '<th class="num">' + h(i.nome) + '</th>'; }).join('') + '<th class="num">Meta</th><th></th></tr></thead><tbody>' +
        Object.keys(meses).sort().reverse().map(function (m) {
          return '<tr><td>' + h(MET.fmtMes(m)) + '</td>' + e.itens.map(function (i) { return '<td class="num">' + (meses[m][i.id] != null ? num(meses[m][i.id], 2) : '—') + '</td>'; }).join('') + '<td class="num">' + num(MET.metaDoMes(e.ciclos, m), 2) + '</td><td class="acoes">' + (comp ? '' : '<button type="button" class="btn btn-sm btn-outline" data-on-click="UI.formLanc(' + id + ',\'' + m + '\')">Editar</button> <button type="button" class="btn btn-sm btn-danger" data-on-click="UI.excluirLanc(' + id + ',\'' + m + '\')">Excluir</button>') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    } else {
      html += '<div class="tabela-wrap"><table class="tabela-compacta"><thead><tr><th>Mês</th><th class="num">Valor</th><th class="num">Meta do mês</th><th class="num">% da meta</th><th>Situação</th><th>Observação</th><th></th></tr></thead><tbody>' +
        e.serie.slice().reverse().map(function (s) {
          return '<tr><td>' + h(MET.fmtMes(s.mes)) + '</td><td class="num">' + num(s.valor, 2) + '</td><td class="num">' + num(s.meta, 2) + '</td><td class="num">' + pct(s.pct, 0) + '</td><td>' + chip(MET.classe(s.pct)) + '</td><td class="muted">' + h(s.observacao || '') + '</td>' +
            '<td class="acoes">' + (false ? '' : '<button type="button" class="btn btn-sm btn-outline" data-on-click="UI.formLanc(' + id + ',\'' + s.mes + '\')">Editar</button> <button type="button" class="btn btn-sm btn-danger" data-on-click="UI.excluirLanc(' + id + ',\'' + s.mes + '\')">Excluir</button>') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    html += '</div></div>';

    html += '<div class="card"><h2>Análise crítica</h2><p class="muted" style="margin:0 0 8px">Interpretação dos resultados, causas e contexto.</p><div id="ed_analise"></div><div class="toolbar" style="margin-top:10px"><button type="button" class="btn" data-on-click="UI.salvarTexto(' + id + ',\'analise\')">Salvar análise</button><span id="ok_analise" class="muted"></span></div></div>' +
      acoesIndHtml(id, ind);

    setTimeout(function () {
      if (w.OPTCharts.ehIniciativa(ind) && document.getElementById('g_ind')) {
        w.OPTCharts.duasBarras('g_ind', e.meta, e.valor, { titulo: ind.nome, unidade: ind.unidade === '%' ? '%' : '' });
      } else if (e.serie.length && document.getElementById('g_ind')) {
        w.OPTCharts.evolucao('g_ind', e.serie.map(function (s) { return MET.fmtMes(s.mes); }), e.serie.map(function (s) { return s.valor; }), e.serie.map(function (s) { return s.meta; }), { titulo: ind.nome + (ind.unidade ? ' (' + ind.unidade + ')' : ''), labelValor: multi ? 'Valor composto' : 'Valor apurado', labelMeta: 'Meta' });
      }
      [['analise', ind.analise_html]].forEach(function (p) {
        var el = document.getElementById('ed_' + p[0]); if (!el || !w.SisrelEditor) return;
        w.SisrelEditor.criar(el, { placeholder: p[0] === 'plano' ? 'Descreva as ações do plano…' : 'Escreva a análise crítica…', dados: p[1] ? w.SisrelHtml.seguro(p[1]) : '', minAltura: 180 })
          .then(function (ed) { EDITORES[p[0]] = ed; if (p[1] && ed.setData) ed.setData(w.SisrelHtml.seguro(p[1])); }).catch(function (er) { el.innerHTML = '<p class="alert alert-warn">Editor indisponível: ' + h(MsgErro.texto(er)) + '</p>'; });
      });
    }, 60);
    return pagina('indicadores', html);
  }

  /* ---- Plano de ação do indicador: Ação, Responsável, Prazo, Como ---- */
  try { w.DB.migracao('valor-003-ind-acoes', function () {
    w.DB.db.run("CREATE TABLE IF NOT EXISTS ind_acoes (id INTEGER PRIMARY KEY AUTOINCREMENT, indicador_id INTEGER NOT NULL, ordem INTEGER DEFAULT 0, acao_html TEXT, responsavel TEXT, prazo TEXT, como_html TEXT, status TEXT DEFAULT 'Planejada', criado_em TEXT DEFAULT CURRENT_TIMESTAMP)");
    try { w.DB.db.run("INSERT INTO ind_acoes (indicador_id, ordem, acao_html, status) SELECT id, 0, plano_html, 'Planejada' FROM indicadores WHERE plano_html IS NOT NULL AND TRIM(plano_html) <> '' AND REPLACE(REPLACE(plano_html,'<p></p>',''),'&nbsp;','') <> ''"); } catch (e) {}
  }); } catch (e) {}
  /* Plano de ação importado de outro sistema: remove marcas (<p>, <strong>…) exibidas como texto e o rótulo "O que" (também nos dados já gravados) */
  try { w.DB.migracao('valor-004-limpa-plano', function () {
    function limpa(tab, col, oque) {
      var rs = []; try { rs = w.DB.rows('SELECT id, ' + DB.ident(col) + ' AS v FROM ' + DB.ident(tab) + ' WHERE ' + DB.ident(col) + ' IS NOT NULL AND ' + DB.ident(col) + " <> ''"); } catch (e) { return; }
      rs.forEach(function (r) { var n = w.SisrelHtml.limparPlano(r.v, true, oque); if (n !== r.v) w.DB.db.run('UPDATE ' + DB.ident(tab) + ' SET ' + DB.ident(col) + ' = ? WHERE id = ?', [n, r.id]); });
    }
    limpa('indicadores', 'plano_html', true); limpa('indicadores', 'analise_html', false); limpa('ind_acoes', 'acao_html', true); limpa('ind_acoes', 'como_html', false);
  }); } catch (e) {}
  /* Vínculo do indicador: processo ou projeto/plano de ação */
  try { w.DB.migracao('valor-008-ind-processos', function () { w.DB.db.run('CREATE TABLE IF NOT EXISTS ind_processos (id INTEGER PRIMARY KEY AUTOINCREMENT, indicador_id INTEGER NOT NULL, processo_id INTEGER NOT NULL, UNIQUE(indicador_id, processo_id))'); w.DB.db.run('INSERT OR IGNORE INTO ind_processos (indicador_id, processo_id) SELECT id, processo_id FROM indicadores WHERE processo_id IS NOT NULL'); try { w.DB.db.run('ALTER TABLE indicadores ADD COLUMN plano_acao_id INTEGER'); } catch (e) { /* já existe */ } }); } catch (e) {}
  try { w.DB.migracao('valor-007-ind-vinculo', function () { try { w.DB.db.run("ALTER TABLE indicadores ADD COLUMN vinculo TEXT DEFAULT 'processo'"); } catch (e) { /* já existe */ } try { w.DB.db.run('ALTER TABLE indicadores ADD COLUMN projeto_id INTEGER'); } catch (e) { /* já existe */ } }); } catch (e) {}
  /* Objetivo estratégico impactado pelo indicador */
  try { w.DB.migracao('oc-meta-requerida-001', function () { try { w.DB.db.run('ALTER TABLE objetivo_capacidades ADD COLUMN meta_requerida REAL DEFAULT 1.0'); } catch (e) { /* já existe */ } }); } catch (e) {}
  try { w.DB.migracao('ind-tipo-medicao-001', function () { try { w.DB.db.run("ALTER TABLE indicadores ADD COLUMN tipo_medicao TEXT DEFAULT 'entrega'"); } catch (e) { /* já existe */ } }); } catch (e) {}
  try { w.DB.migracao('ind-iniciativa-001', function () { ['iniciativa_id INTEGER', "natureza TEXT DEFAULT 'resultado'", "acao_corretiva TEXT DEFAULT ''"].forEach(function (c) { try { w.DB.db.run('ALTER TABLE indicadores ADD COLUMN ' + c); } catch (e) { /* já existe */ } }); }); } catch (e) {}
  try { w.DB.migracao('valor-006-ind-objetivo', function () { try { w.DB.db.run('ALTER TABLE indicadores ADD COLUMN objetivo_id INTEGER'); } catch (e) { /* já existe */ } }); } catch (e) {}
  /* Remove ações duplicadas (mesmo indicador, mesma ação, responsável, prazo e como) */
  try { w.DB.migracao('valor-005-dedup-acoes', function () {
    try { w.DB.db.run("DELETE FROM ind_acoes WHERE id NOT IN (SELECT MIN(id) FROM ind_acoes GROUP BY indicador_id, COALESCE(acao_html,''), COALESCE(responsavel,''), COALESCE(prazo,''), COALESCE(como_html,''))"); } catch (e) {}
  }); } catch (e) {}
  function acoesIndHtml(id, ind) {
    var l = []; try { l = DB.rows('SELECT * FROM ind_acoes WHERE indicador_id=? ORDER BY ordem, id', [id]); } catch (e) { l = []; }
    var o = '<div class="card"><div class="toolbar"><h2 style="margin:0">Plano de ação</h2><div class="sp"></div><button type="button" class="btn btn-sm" data-on-click="UI.formAcaoInd(' + id + ',0)">+ Nova ação</button></div>' +
      '<p class="muted" style="margin:0 0 8px">Ação, responsável pela ação, prazo de execução e como a ação será realizada.</p>';
    if (!l.length) return o + '<p class="vazio">Nenhuma ação cadastrada para este indicador.</p></div>';
    o += '<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Ação</th><th>Responsável</th><th>Prazo</th><th>Como será realizada</th><th>Situação</th><th></th></tr></thead><tbody>' + l.map(function (a) {
      return '<tr><td>' + seguro(a.acao_html) + '</td><td>' + (a.responsavel ? h(a.responsavel) : '—') + '</td><td>' + (a.prazo ? h(MET.fmtData(a.prazo)) : '—') + '</td><td>' + seguro(a.como_html) + '</td><td>' + badge(a.status || 'Planejada', COR_PLANO[a.status] || 'muted') + '</td>' +
        '<td class="acoes"><button type="button" class="btn btn-outline btn-sm" data-on-click="UI.formAcaoInd(' + id + ',' + a.id + ')">Editar</button> <button type="button" class="btn btn-outline btn-sm btn-excluir" data-on-click="UI.excluirAcaoInd(' + a.id + ')">Excluir</button></td></tr>';
    }).join('') + '</tbody></table></div>';
    return o + '</div>';
  }
  function editoresAcao(prefixo, campos, dados, dicas) {
    campos.forEach(function (k) {
      var el = document.getElementById(prefixo + k); if (!el) return;
      if (!w.SisrelEditor) { el.innerHTML = '<textarea id="' + h(prefixo) + 'ta_' + h(k) + '" rows="3" style="width:100%">' + h(dados[k] || '') + '</textarea>'; return; }
      w.SisrelEditor.criar(el, { placeholder: dicas[k], dados: dados[k] ? w.SisrelHtml.seguro(dados[k]) : '', minAltura: 110 })
        .then(function (ed) { EDITORES[prefixo + k] = ed; if (dados[k] && ed.setData) ed.setData(w.SisrelHtml.seguro(dados[k])); }).catch(function (er) { el.innerHTML = '<p class="alert alert-warn">Editor indisponível: ' + h(MsgErro.texto(er)) + '</p>'; });
    });
  }
  function lerEditor(prefixo, k) { var ed = EDITORES[prefixo + k]; if (ed) return w.SisrelHtml.seguro(ed.getData() || ''); var ta = document.getElementById(prefixo + 'ta_' + k); return ta ? ta.value : ''; }
  function vazioHtml(x) { return !String(x || '').replace(/<[^>]*>|&nbsp;|\s/g, ''); }
  UI.formAcaoInd = function (indId, id) {
    var a = id ? DB.one('SELECT * FROM ind_acoes WHERE id=?', [id]) : { acao_html: '', como_html: '', responsavel: '', prazo: '', status: 'Planejada' };
    openModal(modal(id ? 'Editar ação' : 'Nova ação',
      '<div class="ed5"><label>Ação *</label><div id="ai_acao_html"></div></div>' +
      '<div class="form-grid"><div class="campo"><label>Responsável pela ação</label><input id="ai_resp" value="' + h(a.responsavel || '') + '"></div>' +
      '<div class="campo"><label>Prazo de execução da ação</label><input type="date" id="ai_prazo" value="' + h(a.prazo || '') + '"></div>' +
      '<div class="campo"><label>Situação</label><select id="ai_st">' + ST_PLANO.map(function (s) { return '<option' + (a.status === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="ed5"><label>Como a ação será realizada</label><div id="ai_como_html"></div></div>', 'data-on-click="UI.salvarAcaoInd(' + indId + ',' + (id || 0) + ')"'), { wide: true });
    editoresAcao('ai_', ['acao_html', 'como_html'], a, { acao_html: 'Descreva a ação…', como_html: 'Descreva como a ação será realizada…' });
  };
  UI.salvarAcaoInd = function (indId, id) {
    var ac = lerEditor('ai_', 'acao_html'), co = lerEditor('ai_', 'como_html'); if (vazioHtml(ac)) return alert('Informe a ação.');
    var vs = [ac, val('ai_resp').trim(), val('ai_prazo') || null, co, val('ai_st')];
    if (id) DB.run('UPDATE ind_acoes SET acao_html=?, responsavel=?, prazo=?, como_html=?, status=? WHERE id=?', vs.concat([id]));
    else if (!DB.one('SELECT id FROM ind_acoes WHERE indicador_id=? AND acao_html=? AND COALESCE(responsavel,\'\')=? AND COALESCE(prazo,\'\')=? AND COALESCE(como_html,\'\')=?', [indId, ac, vs[1], vs[2] || '', co])) DB.run('INSERT INTO ind_acoes (indicador_id, ordem, acao_html, responsavel, prazo, como_html, status) VALUES (?, (SELECT COALESCE(MAX(ordem),0)+1 FROM ind_acoes WHERE indicador_id=?), ?,?,?,?,?)', [indId, indId].concat(vs));
    DB.persistir(); fechar(); rota();
  };
  UI.excluirAcaoInd = function (id) { if (!confirm('Excluir esta ação?')) return; DB.run('DELETE FROM ind_acoes WHERE id=?', [id]); DB.persistir(); rota(); };
  /* ---------- Plano de ação (módulo Projetos): ações com responsável, prazo, como, custo (R$), situação e progresso ---------- */
  UI.abrirModal = openModal; UI.modalHtml = modal;
  function brl(v) { return (+v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
  UI.acoesPlanoHtml = function (pid) {
    var l = []; try { l = DB.rows('SELECT * FROM plano_acao_itens WHERE plano_acao_id=? ORDER BY ordem, id', [pid]); } catch (e) { l = []; }
    var tot = l.reduce(function (s0, a) { return s0 + (+a.custo || 0); }, 0);
    var o = '<div class="card"><div class="toolbar"><h2 style="margin:0">Ações do plano</h2><div class="sp"></div><button type="button" class="btn btn-sm" data-on-click="UI.formAcaoPlano(' + pid + ',0)">+ Nova ação</button></div>' +
      '<p class="muted" style="margin:0 0 8px">Ação, responsável, prazo, como será realizada, custo (R$), situação e progresso. O progresso do plano é a média do progresso das ações (ações canceladas não entram).</p>';
    if (!l.length) return o + '<p class="vazio">Nenhuma ação cadastrada neste plano de ação.</p></div>';
    o += '<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Ação</th><th>Responsável</th><th>Prazo</th><th>Como será realizada</th><th>Custo (R$)</th><th>Situação</th><th>Progresso</th><th></th></tr></thead><tbody>' + l.map(function (a) {
      return '<tr><td>' + seguro(a.acao_html) + '</td><td>' + (a.responsavel ? h(a.responsavel) : '—') + '</td><td>' + (a.prazo ? h(MET.fmtData(a.prazo)) : '—') + '</td><td>' + seguro(a.como_html) + '</td><td style="white-space:nowrap">' + h(brl(a.custo)) + '</td><td>' + badge(a.status || 'Planejada', COR_PLANO[a.status] || 'muted') + '</td><td>' + Math.round(+a.progresso || 0) + '%</td>' +
        '<td class="acoes"><button type="button" class="btn btn-outline btn-sm" data-on-click="UI.formAcaoPlano(' + pid + ',' + a.id + ')">Editar</button> <button type="button" class="btn btn-outline btn-sm btn-excluir" data-on-click="UI.excluirAcaoPlano(' + pid + ',' + a.id + ')">Excluir</button></td></tr>';
    }).join('') + '</tbody><tfoot><tr><td colspan="4" style="text-align:right"><b>Custo total do plano</b></td><td colspan="4"><b>' + h(brl(tot)) + '</b></td></tr></tfoot></table></div>';
    return o + '</div>';
  };
  UI.formAcaoPlano = function (pid, id) {
    var a = id ? DB.one('SELECT * FROM plano_acao_itens WHERE id=?', [id]) : { acao_html: '', como_html: '', responsavel: '', prazo: '', status: 'Planejada', custo: 0, progresso: 0 };
    openModal(modal(id ? 'Editar ação do plano' : 'Nova ação do plano',
      '<div class="ed5"><label>Ação *</label><div id="ap_acao_html"></div></div>' +
      '<div class="form-grid"><div class="campo"><label>Responsável pela ação</label><input id="ap_resp" value="' + h(a.responsavel || '') + '"></div>' +
      '<div class="campo"><label>Prazo de execução da ação</label><input type="date" id="ap_prazo" value="' + h(a.prazo || '') + '"></div>' +
      '<div class="campo"><label>Custo da ação (R$)</label><input type="number" step="0.01" min="0" id="ap_custo" value="' + (+a.custo || 0) + '"></div>' +
      '<div class="campo"><label>Situação</label><select id="ap_st">' + ST_PLANO.map(function (s0) { return '<option' + (a.status === s0 ? ' selected' : '') + '>' + s0 + '</option>'; }).join('') + '</select></div>' +
      '<div class="campo"><label>Progresso (%)</label><input type="number" step="1" min="0" max="100" id="ap_prog" value="' + Math.round(+a.progresso || 0) + '"></div></div>' +
      '<div class="ed5"><label>Como a ação será realizada</label><div id="ap_como_html"></div></div>', 'data-on-click="UI.salvarAcaoPlano(' + pid + ',' + (id || 0) + ')"'), { wide: true });
    editoresAcao('ap_', ['acao_html', 'como_html'], a, { acao_html: 'Descreva a ação…', como_html: 'Descreva como a ação será realizada…' });
  };
  UI.salvarAcaoPlano = function (pid, id) {
    var ac = lerEditor('ap_', 'acao_html'), co = lerEditor('ap_', 'como_html'); if (vazioHtml(ac)) return alert('Informe a ação.');
    var st = val('ap_st'), pr = Math.max(0, Math.min(100, parseFloat(val('ap_prog')) || 0)), cu = Math.max(0, parseFloat(val('ap_custo')) || 0);
    if (st === 'Concluída') pr = 100;
    var vs = [ac, val('ap_resp').trim(), val('ap_prazo') || null, co, st, cu, pr];
    if (id) DB.run('UPDATE plano_acao_itens SET acao_html=?, responsavel=?, prazo=?, como_html=?, status=?, custo=?, progresso=? WHERE id=?', vs.concat([id]));
    else DB.run('INSERT INTO plano_acao_itens (plano_acao_id, ordem, acao_html, responsavel, prazo, como_html, status, custo, progresso) VALUES (?, (SELECT COALESCE(MAX(ordem),0)+1 FROM plano_acao_itens WHERE plano_acao_id=?), ?,?,?,?,?,?,?)', [pid, pid].concat(vs));
    if (w.PlanoAcao) w.PlanoAcao.recalcular(pid);
    DB.persistir(); fechar(); rota();
  };
  UI.excluirAcaoPlano = function (pid, id) { if (!confirm('Excluir esta ação?')) return; DB.run('DELETE FROM plano_acao_itens WHERE id=?', [id]); if (w.PlanoAcao) w.PlanoAcao.recalcular(pid); DB.persistir(); rota(); };
  UI.regTog = function (el) {
    var c = el.parentNode.querySelector('.reg-corpo'), ab = c.style.display === 'none';
    c.style.display = ab ? '' : 'none'; el.setAttribute('aria-expanded', ab); el.querySelector('.reg-seta').textContent = ab ? '▾' : '▸';
    try { localStorage.setItem('valore.regAberto', ab ? '1' : '0'); } catch (er) {}
  };
  
  UI.slideOe = function (id, btn) {
    if (!w.Exportar || !Exportar.slideObjetivo) return alert('Exportação de slide indisponível nesta versão.');
    var el = btn || null, t0 = el ? el.innerHTML : '';
    if (el) { el.disabled = true; el.textContent = 'Gerando…'; }
    try {
      Exportar.slideObjetivo(id).catch(function (er) {
        alert('Não foi possível gerar o slide: ' + (w.MsgErro ? MsgErro.texto(er) : (er && er.message) || er));
      }).then(function () { if (el) { el.disabled = false; el.innerHTML = t0; } });
    } catch (er) {
      alert('Não foi possível gerar o slide: ' + (er && er.message || er));
      if (el) { el.disabled = false; el.innerHTML = t0; }
    }
  };
  UI.slideInd = function (id, btn) {
    if (!w.Exportar || !Exportar.slideIndicador) return alert('Exportação indisponível.');
    var t = btn.innerHTML; btn.disabled = true; btn.textContent = 'Gerando…';
    /* html-seguro: restaura o conteúdo original do próprio botão (guardado antes) */
    Exportar.slideIndicador(id).catch(function (er) { alert('Não foi possível gerar o slide: ' + MsgErro.texto(er)); }).then(function () { btn.disabled = false; btn.innerHTML = t; });
  };
  UI.salvarTexto = function (id, qual) {
    var ed = EDITORES[qual]; if (!ed) return;
    var html = w.SisrelHtml.seguro(ed.getData() || '');
    DB.run('UPDATE indicadores SET ' + (qual === 'plano' ? 'plano_html' : 'analise_html') + '=? WHERE id=?', [html, id]); DB.persistir();
    var ok = document.getElementById('ok_' + qual); if (ok) { ok.textContent = 'Salvo às ' + new Date().toLocaleTimeString('pt-BR'); }
  };

  /* ====================== OBJETIVOS / ICV ====================== */
  var OBJ = { sel: 0 };
  UI.selObj = function (id) { OBJ.sel = id; rota(); };
  UI.formObjetivo = function (id) {
    var r = id ? DB.one('SELECT * FROM objetivos_estrategicos WHERE id=?', [id]) : { codigo: '', nome: '', descricao: '' };
    openModal(modal(id ? 'Editar objetivo estratégico' : 'Novo objetivo estratégico',
      '<div class="form-grid"><div class="campo"><label>Código *</label><input id="f_cod" value="' + h(r.codigo) + '" placeholder="Ex.: OE-01"></div><div class="campo"></div>' +
      '<div class="campo" style="grid-column:1/-1"><label>Nome *</label><input id="f_nome" value="' + h(r.nome) + '"></div>' +
      '<div class="campo" style="grid-column:1/-1"><label>Descrição</label><textarea id="f_desc" rows="2">' + h(r.descricao || '') + '</textarea></div></div>', 'data-on-click="UI.salvarObjetivo(' + (id || 0) + ')"'));
  };
  UI.salvarObjetivo = function (id) {
    var cod = val('f_cod').trim(), nome = val('f_nome').trim();
    if (!cod || !nome) { alert('Informe o código e o nome.'); return; }
    if (DB.one('SELECT id FROM objetivos_estrategicos WHERE lower(codigo)=? AND id<>?', [norm(cod), id || 0])) { alert('Já existe um objetivo com esse código.'); return; }
    if (id) DB.run('UPDATE objetivos_estrategicos SET codigo=?, nome=?, descricao=? WHERE id=?', [cod, nome, val('f_desc'), id]);
    else { DB.run("INSERT INTO objetivos_estrategicos (codigo, nome, descricao, status) VALUES (?,?,?, 'ativo')", [cod, nome, val('f_desc')]); OBJ.sel = lastId(); }
    persistirERota();
  };
  UI.excluirObjetivo = function (id) {
    var o = DB.one('SELECT * FROM objetivos_estrategicos WHERE id=?', [id]); if (!o) return;
    var n = DB.one('SELECT COUNT(*) n FROM objetivo_capacidades WHERE objetivo_id=?', [id]).n;
    if (!confirm('Excluir o objetivo ' + o.codigo + ' — ' + o.nome + '?' + (n ? '\nAs ' + n + ' capacidade(s) vinculada(s) não serão excluídas, mas ficarão sem objetivo.' : ''))) return;
    DB.run('DELETE FROM objetivo_capacidades WHERE objetivo_id=?', [id]); DB.run('DELETE FROM metas_objetivo_ciclo WHERE objetivo_id=?', [id]); DB.run('DELETE FROM va_planos WHERE objetivo_id=?', [id]); DB.run('DELETE FROM objetivos_estrategicos WHERE id=?', [id]);
    OBJ.sel = 0; DB.persistir(); rota();
  };
  function paginaObjetivos(q) {
    /* sql-seguro: Vig.condObj() só devolve inteiros (ids coagidos com parseInt) ou 1=1 — ver vigencia.js */
    var objs = DB.rows("SELECT * FROM objetivos_estrategicos WHERE status='ativo' AND " + Vig.condObj('id') + " ORDER BY codigo");
    if (q.ciclo) MET.cicloSel = parseInt(q.ciclo, 10) || null;
    var ciclos = MET.ciclos(), cic = MET.cicloAtivo();
    var html = '<div class="card"><div class="toolbar"><a class="btn btn-outline btn-sm" href="#/valor">← Dashboard</a><h2 style="margin:0 0 0 6px">ICV · Objetivos estratégicos</h2></div>' +
      cadeiaValor() + ajuda('O <b>ICV</b> (Índice de Captura de Valor) de cada objetivo é calculado no <b>ciclo estratégico</b> escolhido: <b>ICV = Σ Wc × C</b>, em que <b>Wc</b> é o peso AHP da capacidade e <b>C</b> a contribuição da capacidade em relação à <b>meta do objetivo no ciclo</b> (C = IHC ÷ meta, limitado a 100%). A situação segue a <b>Curva ABC</b> (acima de 95% em conformidade · 75% a 95% em atenção · abaixo de 75% estado crítico) e o desvio em relação à meta segue o parâmetro <b>Six Sigma</b> (abaixo de 5% risco baixo · 5% a 25% médio · acima de 25% alto).') +
      '<div class="toolbar"><label style="margin-right:8px"><b>Ciclo estratégico:</b></label>' +
      (ciclos.length ? '<select id="sel_ciclo" data-on-change="UI.selCiclo(this.value)">' + ciclos.map(function (c) { return '<option value="' + h(c.id) + '"' + (cic && cic.id === c.id ? ' selected' : '') + '>' + h((c.codigo ? c.codigo + ' — ' : '') + c.nome + ' (' + MET.fmtData(c.data_inicio) + ' a ' + MET.fmtData(c.data_fim) + ')') + '</option>'; }).join('') + '</select>' : '<span class="muted">Nenhum ciclo cadastrado — as metas dos objetivos são consideradas 100%.</span>') +
      '<div class="sp"></div><a class="btn btn-sm btn-outline" href="#/valor/ciclos"><i class="bi bi-calendar-range"></i> Ciclos e metas</a></div></div>';
    if (!objs.length) return pagina('objetivos', html + '<div class="card"><p class="vazio">Nenhum objetivo estratégico cadastrado. Os objetivos são criados no Planejamento Estratégico.</p></div>');
    var sel = parseInt(q.oe, 10) || OBJ.sel; if (!objs.some(function (o) { return o.id === sel; })) sel = objs[0].id; OBJ.sel = sel;
    var res = {}; objs.forEach(function (o) { res[o.id] = MET.icvObjetivo(o.id); });
    html += '<div class="card"><div class="abas">' + objs.map(function (o) { return '<button type="button" class="aba st-' + res[o.id].status + (o.id === sel ? ' ativa' : '') + '" data-on-click="UI.selObj(' + o.id + ')"><i class="dot"></i>' + h(o.codigo) + '</button>'; }).join('') + '</div>';
    var o = objs.filter(function (x) { return x.id === sel; })[0], r = res[sel];
    var sg = r.sigma ? 'sg-' + r.sigma : 'sg-nd';
    html += '<div class="aba-corpo st-' + r.status + '"><div class="cap-head"><div>' +
      (o.nome && norm(o.nome) !== norm(o.codigo)
        ? '<div class="muted" style="font-size:12px">' + h(o.codigo) + '</div><h2 style="margin:2px 0 4px">' + h(o.nome) + '</h2>'
        : '<h2 style="margin:2px 0 4px">' + h(o.codigo) + '</h2>') +
      (o.descricao ? '<p style="margin:6px 0 0">' + h(o.descricao) + '</p>' : '') + '</div>' +
      '<div class="classe-card st-' + r.status + ' ihc-card"><div class="cc-top"><span class="cc-cod">ICV' + (r.ciclo ? ' · ' + h(r.ciclo.codigo || r.ciclo.nome) : '') + '</span>' + chip(r.status, false) + '</div><div class="ihc-valor">' + pct(r.icv) + '</div>' + (r.limitadoPorDeflatores ? '<div class="small" style="color:#8a6d00;margin-top:4px"><b>Meta atingida, mas sem conformidade:</b> há itens ou indicadores em atenção ou críticos.</div>' : '') + '<div class="cc-meta"><div><span>Meta do ciclo</span><b>' + pct(r.meta, 0) + (r.metaDefinida ? '' : ' *') + '</b></div><div><span>Desvio da meta</span><b>' + pct(r.desvio) + '</b></div><div><span>Six Sigma</span><b>' + (r.sigma ? h(MET.SIGMA_ROT[r.sigma]) : '—') + '</b></div><div><span>Cobertura</span><b>' + pct(r.cobertura, 0) + '</b></div></div>' +
      (r.parcial && r.caps.length ? '<div class="muted" style="font-size:11.5px">Resultado parcial: há capacidades sem IHC.</div>' : '') + '</div></div>' +
      (r.ciclo && !r.metaDefinida ? '<p class="muted" style="font-size:12.5px">* Este objetivo ainda não tem meta no ciclo <b>' + h(r.ciclo.nome) + '</b>; está sendo considerada a meta de 100%. <a href="#" data-on-click="UI.formMetasCiclo(' + r.ciclo.id + ');return false">Definir metas do ciclo</a></p>' : '') +
      '<div class="veb-diag"><div class="veb-diag-i st-' + r.status + '"><b>Curva ABC · ' + h(MET.ROTULO[r.status]) + '</b><span>' + h(MET.ABC_TXT[r.status] || 'Sem dados suficientes para classificar.') + '</span></div>' +
      '<div class="veb-diag-i ' + sg + '"><b>Desvio Six Sigma · ' + (r.sigma ? h(MET.SIGMA_ROT[r.sigma]) : 'Sem dados') + '</b><span>' + (r.sigma ? h(MET.SIGMA_TXT[r.sigma]) : 'Sem dados suficientes para avaliar o desvio.') + (r.sigmaElevado ? ' <b>Risco elevado pela situação do objetivo (há itens ou indicadores em atenção ou críticos).</b>' : '') + '</span></div></div>' +
      '<div class="toolbar" style="margin-top:12px"><button type="button" class="btn btn-sm"' + (r.caps.length > 1 ? '' : ' disabled') + ' data-on-click="UI.abrirPesosCap(' + sel + ')">⚖ Calcular pesos das capacidades (AHP)</button>' +
      (r.ciclo ? '<button type="button" class="btn btn-sm btn-outline" data-on-click="UI.formMeta(' + sel + ',' + r.ciclo.id + ')">Meta do objetivo no ciclo</button>' : '') +
      '<div class="sp"></div><button type="button" class="btn btn-sm btn-outline" data-on-click="UI.formObjetivo(' + sel + ')">Editar objetivo</button><button type="button" class="btn btn-sm btn-danger" data-on-click="UI.excluirObjetivo(' + sel + ')">Excluir objetivo</button></div>';
    if (!r.caps.length) html += '<p class="vazio">Nenhuma capacidade vinculada a este objetivo.</p>';
    else html += '<div class="tabela-wrap"><table class="tabela-compacta"><thead><tr><th>Código</th><th>Nome da capacidade</th><th class="num">IHC</th><th class="num">Contribuição C</th><th class="num">Peso da capacidade (AHP)</th></tr></thead><tbody>' +
      r.caps.map(function (x) { return '<tr><td><a href="#/valor/capacidade?id=' + x.c.id + '">' + h(x.c.codigo) + '</a></td><td>' + h(x.c.nome) + '</td><td class="num">' + pct(x.ihc) + ' ' + (x.ihc == null ? '' : chip(x.res.status, true)) + '</td><td class="num">' + pct(x.contribC) + '</td><td class="num">' + (x.wc > 0 ? pct(x.wc, 1) : '<span class="muted">não calculado</span>') + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      (r.caps.length > 1 && !r.pesoDefinido ? '<p class="muted" style="font-size:12.5px">Pesos ainda não calculados: enquanto isso, o ICV considera pesos iguais.</p>' : '') +
      '<p class="muted" style="font-size:12px">IHC informa a habilitação da capacidade; C expressa sua contribuição para a meta do objetivo no ciclo. Os resultados são evidências diagnósticas e não substituem o julgamento gerencial.</p>';
    html += planoHtml(sel, r.ciclo);
    return pagina('objetivos', html + '</div></div>');
  }
  UI.selCiclo = function (id) { MET.cicloSel = parseInt(id, 10) || null; rota(); };

  /* ====================== PLANO DE AÇÃO DO VALOR ESTRATÉGICO (5W2H) ====================== */
  var ST_PLANO = ['Planejada', 'Em execução', 'Concluída', 'Suspensa', 'Cancelada'];
  var COR_PLANO = { 'Planejada': 'muted', 'Em execução': 'warn', 'Concluída': 'ok', 'Suspensa': 'muted', 'Cancelada': 'err' };
  function seguro(t) { return t ? (w.SisrelHtml ? w.SisrelHtml.seguro(t) : h(t)) : '<span class="muted">—</span>'; }
  function planoHtml(oeId, cic) {
    var ps = []; try { ps = DB.rows('SELECT * FROM va_planos WHERE objetivo_id=? ORDER BY id', [oeId]); } catch (e) { ps = []; }
    var o = '<div class="card" style="margin-top:14px"><div class="toolbar"><h2 style="margin:0">Plano de ação do objetivo</h2><div class="sp"></div><button type="button" class="btn btn-sm" data-on-click="UI.formPlano(' + oeId + ',0)">+ Nova ação</button></div>' +
      ajuda('Ação, responsável pela ação, prazo de execução e como a ação será realizada, para corrigir os desvios do objetivo e reavaliar os índices no ciclo seguinte.');
    if (!ps.length) return o + '<p class="vazio">Nenhuma ação cadastrada para este objetivo.</p></div>';
    o += '<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Ação</th><th>Responsável</th><th>Prazo</th><th>Como será realizada</th><th>Situação</th><th></th></tr></thead><tbody>' + ps.map(function (p) {
      return '<tr><td>' + (vazioHtmlP(p.o_que) ? '<b>' + h(p.titulo || 'Ação') + '</b>' : seguro(p.o_que)) + '</td><td>' + (p.quem ? h(p.quem) : '—') + '</td><td>' + (p.quando_fim ? h(MET.fmtData(p.quando_fim)) : '—') + '</td><td>' + seguro(p.como) + '</td><td>' + badge(p.status || 'Planejada', COR_PLANO[p.status] || 'muted') + '</td>' +
        '<td class="acoes"><button type="button" class="btn btn-outline btn-sm" data-on-click="UI.formPlano(' + oeId + ',' + p.id + ')">Editar</button> <button type="button" class="btn btn-outline btn-sm btn-excluir" data-on-click="UI.excluirPlano(' + p.id + ')">Excluir</button></td></tr>';
    }).join('') + '</tbody></table></div>';
    return o + '</div>';
  }
  function vazioHtmlP(x) { return !String(x || '').replace(/<[^>]*>|&nbsp;|\s/g, ''); }
  UI.formPlano = function (oeId, id) {
    var p = id ? DB.one('SELECT * FROM va_planos WHERE id=?', [id]) : { titulo: '', o_que: '', como: '', status: 'Planejada', ciclo_id: (MET.cicloAtivo() || {}).id || '' };
    if (id && vazioHtmlP(p.o_que)) p.o_que = p.titulo || '';
    var cs = MET.ciclos();
    openModal(modal(id ? 'Editar ação do plano' : 'Nova ação do plano',
      '<div class="ed5"><label>Ação *</label><div id="pl_o_que"></div></div>' +
      '<div class="form-grid"><div class="campo"><label>Responsável pela ação</label><input id="pl_quem" value="' + h(p.quem || '') + '"></div>' +
      '<div class="campo"><label>Prazo de execução da ação</label><input type="date" id="pl_fim" value="' + h(p.quando_fim || '') + '"></div>' +
      '<div class="campo"><label>Ciclo estratégico</label><select id="pl_ciclo"><option value="">— nenhum —</option>' + cs.map(function (c) { return '<option value="' + h(c.id) + '"' + (String(p.ciclo_id) === String(c.id) ? ' selected' : '') + '>' + h((c.codigo ? c.codigo + ' — ' : '') + c.nome) + '</option>'; }).join('') + '</select></div>' +
      '<div class="campo"><label>Situação da ação</label><select id="pl_st">' + ST_PLANO.map(function (s) { return '<option' + (p.status === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="ed5"><label>Como a ação será realizada</label><div id="pl_como"></div></div>',
      'data-on-click="UI.salvarPlano(' + oeId + ',' + (id || 0) + ')"'), { wide: true });
    editoresAcao('pl_', ['o_que', 'como'], p, { o_que: 'Descreva a ação…', como: 'Descreva como a ação será realizada…' });
  };
  UI.salvarPlano = function (oeId, id) {
    var ac = lerEditor('pl_', 'o_que'), co = lerEditor('pl_', 'como'); if (vazioHtmlP(ac)) return alert('Informe a ação.');
    var tit = (w.SisrelHtml.texto(ac) || 'Ação').replace(/\s+/g, ' ').slice(0, 160);
    var ant = id ? DB.one('SELECT * FROM va_planos WHERE id=?', [id]) : {};
    var vs = [oeId, parseInt(val('pl_ciclo'), 10) || null, tit, ac, ant.por_que || '', ant.onde || '', ant.quando_inicio || null, val('pl_fim') || null, val('pl_quem').trim(), co, ant.quanto || '', val('pl_st')];
    if (id) DB.run('UPDATE va_planos SET objetivo_id=?, ciclo_id=?, titulo=?, o_que=?, por_que=?, onde=?, quando_inicio=?, quando_fim=?, quem=?, como=?, quanto=?, status=? WHERE id=?', vs.concat([id]));
    else DB.run('INSERT INTO va_planos (objetivo_id,ciclo_id,titulo,o_que,por_que,onde,quando_inicio,quando_fim,quem,como,quanto,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', vs);
    DB.persistir(); fechar(); rota();
  };
  UI.excluirPlano = function (id) { if (!confirm('Excluir esta ação do plano?')) return; DB.run('DELETE FROM va_planos WHERE id=?', [id]); DB.persistir(); rota(); };

  /* ====================== CICLOS ESTRATÉGICOS E METAS DOS OBJETIVOS ====================== */
  function paginaCiclos() {
    /* sql-seguro: Vig.condObj() só devolve inteiros (ids coagidos com parseInt) ou 1=1 — ver vigencia.js */
    var cs = MET.ciclos(), objs = DB.rows("SELECT id FROM objetivos_estrategicos WHERE status='ativo' AND " + Vig.condObj('id')), vig = MET.cicloVigente();
    var html = '<div class="card"><div class="toolbar"><a class="btn btn-outline btn-sm" href="#/valor">← Desdobramento</a><h2 style="margin:0 0 0 6px">Ciclos estratégicos e metas dos objetivos</h2><div class="sp"></div><button type="button" class="btn" data-on-click="UI.formCiclo(0)">+ Novo ciclo</button></div>' +
      ajuda('O <b>ciclo estratégico</b> é o período do planejamento (ex.: 2026–2029). Em cada ciclo, cada objetivo estratégico recebe uma <b>meta</b> (valor estabelecido para o ciclo). O ICV é apurado contra a <b>meta vigente no ciclo</b>, que não se confunde com a capacidade plena de longo prazo. O histórico das metas de cada ciclo é mantido.');
    if (!cs.length) return pagina('ciclos', html + '<p class="vazio">Nenhum ciclo cadastrado. Crie o primeiro ciclo e defina as metas dos objetivos.</p></div>');
    html += '<div class="tabela-wrap"><table class="tabela-compacta"><thead><tr><th>Código</th><th>Ciclo</th><th>Início</th><th>Fim</th><th>Situação</th><th class="num">Metas definidas</th><th></th></tr></thead><tbody>' +
      cs.map(function (c) {
        var n = DB.one('SELECT COUNT(*) n FROM metas_objetivo_ciclo WHERE ciclo_id=?', [c.id]).n;
        return '<tr><td>' + h(c.codigo) + '</td><td>' + h(c.nome) + (vig && vig.id === c.id ? ' <span class="badge badge-ok">em curso</span>' : '') + '</td><td>' + h(MET.fmtData(c.data_inicio)) + '</td><td>' + h(MET.fmtData(c.data_fim)) + '</td><td>' + h(c.status || '') + '</td><td class="num">' + n + ' de ' + objs.length + '</td>' +
          '<td class="acoes"><button type="button" class="btn btn-sm" data-on-click="UI.formMetasCiclo(' + c.id + ')">Metas dos objetivos</button> <a class="btn btn-sm btn-outline" href="#/valor?ciclo=' + c.id + '">Ver ICV</a> <button type="button" class="btn btn-sm btn-outline" data-on-click="UI.formCiclo(' + c.id + ')">Editar</button> <button type="button" class="btn btn-sm btn-danger" data-on-click="UI.excluirCiclo(' + c.id + ')">Excluir</button></td></tr>';
      }).join('') + '</tbody></table></div>';
    return pagina('ciclos', html + '</div>');
  }
  UI.formCiclo = function (id) {
    var c = id ? DB.one('SELECT * FROM ciclos_estrategicos WHERE id=?', [id]) : { codigo: 'CE-' + String(MET.ciclos().length + 1).padStart(2, '0'), nome: '', data_inicio: '', data_fim: '', status: 'vigente', observacoes: '' };
    openModal(modal(id ? 'Editar ciclo estratégico' : 'Novo ciclo estratégico',
      '<div class="form-grid"><div class="campo"><label>Código *</label><input id="ci_cod" value="' + h(c.codigo) + '"></div><div class="campo"><label>Situação</label><select id="ci_st">' + ['planejado', 'vigente', 'encerrado'].map(function (s) { return '<option' + (c.status === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div>' +
      '<div class="campo" style="grid-column:1/-1"><label>Nome *</label><input id="ci_nome" value="' + h(c.nome) + '" placeholder="Ex.: Planejamento Estratégico 2026–2029"></div>' +
      '<div class="campo"><label>Início *</label><input type="date" id="ci_ini" value="' + h(c.data_inicio) + '"></div><div class="campo"><label>Fim *</label><input type="date" id="ci_fim" value="' + h(c.data_fim) + '"></div>' +
      '<div class="campo" style="grid-column:1/-1"><label>Observações</label><textarea id="ci_obs" rows="2">' + h(c.observacoes || '') + '</textarea></div></div>', 'data-on-click="UI.salvarCiclo(' + (id || 0) + ')"'));
  };
  UI.salvarCiclo = function (id) {
    var cod = val('ci_cod').trim(), nome = val('ci_nome').trim(), ini = val('ci_ini'), fim = val('ci_fim');
    if (!cod || !nome || !ini || !fim) return alert('Preencha código, nome, início e fim.'); if (fim < ini) return alert('O fim deve ser posterior ao início.');
    if (window.MapaGarantirCiclos) window.MapaGarantirCiclos();
    var vs = [cod, nome, ini, fim, val('ci_st'), val('ci_obs').trim()];
    if (id) DB.run('UPDATE ciclos_estrategicos SET codigo=?, nome=?, data_inicio=?, data_fim=?, status=?, observacoes=? WHERE id=?', vs.concat([id]));
    else DB.run('INSERT INTO ciclos_estrategicos (codigo,nome,data_inicio,data_fim,status,observacoes) VALUES (?,?,?,?,?,?)', vs);
    DB.persistir(); fechar(); rota();
  };
  UI.excluirCiclo = function (id) {
    var c = DB.one('SELECT * FROM ciclos_estrategicos WHERE id=?', [id]); if (!c) return;
    if (!confirm('Excluir o ciclo "' + c.nome + '" e as metas dos objetivos definidas nele?')) return;
    DB.run('DELETE FROM metas_objetivo_ciclo WHERE ciclo_id=?', [id]); DB.run('UPDATE va_planos SET ciclo_id=NULL WHERE ciclo_id=?', [id]); DB.run('DELETE FROM ciclos_estrategicos WHERE id=?', [id]);
    if (MET.cicloSel === id) MET.cicloSel = null; DB.persistir(); rota();
  };
  function numPct(s) { s = String(s == null ? '' : s).trim().replace('%', '').replace(',', '.'); if (s === '') return null; var n = parseFloat(s); return isNaN(n) ? NaN : n; }
  UI.formMetasCiclo = function (cid) {
    var c = DB.one('SELECT * FROM ciclos_estrategicos WHERE id=?', [cid]); if (!c) return;
    /* sql-seguro: Vig.condObj() só devolve inteiros (ids coagidos com parseInt) ou 1=1 — ver vigencia.js */
    var objs = DB.rows("SELECT * FROM objetivos_estrategicos WHERE status='ativo' AND " + Vig.condObj('id') + " ORDER BY codigo");
    if (!objs.length) return alert('Cadastre objetivos estratégicos antes de definir metas.');
    openModal(modal('Metas dos objetivos — ' + c.nome,
      '<p class="ajuda">Informe a <b>meta</b> de cada objetivo neste ciclo, em % (ex.: 85). Em branco, vale 100%.</p><div class="tabela-wrap"><table class="tabela-compacta"><thead><tr><th>Objetivo</th><th class="num">Meta do ciclo (%)</th></tr></thead><tbody>' +
      objs.map(function (o) { var m = MET.metaObjetivo(o.id, cid) || {}; return '<tr><td><b>' + h(o.codigo) + '</b> ' + h(o.nome) + '</td><td class="num"><input id="mt_' + o.id + '" style="width:80px" value="' + (m.meta_poe == null ? '' : m.meta_poe) + '"></td></tr>'; }).join('') + '</tbody></table></div>', 'data-on-click="UI.salvarMetasCiclo(' + cid + ')"'), { wide: true });
  };
  function gravaMeta(oid, cid, mt) {
    if (isNaN(mt)) return false;
    if (mt == null) { DB.run('DELETE FROM metas_objetivo_ciclo WHERE objetivo_id=? AND ciclo_id=?', [oid, cid]); return true; }
    if (mt <= 0 || mt > 100) return false;
    var ex = DB.one('SELECT id FROM metas_objetivo_ciclo WHERE objetivo_id=? AND ciclo_id=?', [oid, cid]);
    if (ex) DB.run('UPDATE metas_objetivo_ciclo SET meta_poe=? WHERE id=?', [mt, ex.id]); else DB.run('INSERT INTO metas_objetivo_ciclo (objetivo_id,ciclo_id,meta_poe) VALUES (?,?,?)', [oid, cid, mt]);
    return true;
  }
  UI.salvarMetasCiclo = function (cid) {
    /* sql-seguro: Vig.condObj() só devolve inteiros (ids coagidos com parseInt) ou 1=1 — ver vigencia.js */
    var objs = DB.rows("SELECT id, codigo FROM objetivos_estrategicos WHERE status='ativo' AND " + Vig.condObj('id')), erro = '';
    objs.forEach(function (o) { if (!gravaMeta(o.id, cid, numPct(val('mt_' + o.id)))) erro = erro || ('Valor inválido no objetivo ' + o.codigo + ' (use de 0 a 100).'); });
    if (erro) { alert(erro); }
    DB.persistir(); fechar(); rota();
  };
  UI.formMeta = function (oid, cid) {
    var o = DB.one('SELECT * FROM objetivos_estrategicos WHERE id=?', [oid]), c = DB.one('SELECT * FROM ciclos_estrategicos WHERE id=?', [cid]), m = MET.metaObjetivo(oid, cid) || {};
    openModal(modal('Meta do objetivo no ciclo',
      '<p class="ajuda"><b>' + h(o.codigo) + '</b> — ' + h(o.nome) + '<br>Ciclo: <b>' + h(c.nome) + '</b> (' + h(MET.fmtData(c.data_inicio)) + ' a ' + h(MET.fmtData(c.data_fim)) + ')</p><div class="form-grid"><div class="campo"><label>Meta do ciclo (%)</label><input id="mt_' + oid + '" value="' + (m.meta_poe == null ? '' : m.meta_poe) + '" placeholder="100"></div></div>', 'data-on-click="UI.salvarMeta(' + oid + ',' + cid + ')"'));
  };
  UI.salvarMeta = function (oid, cid) {
    if (!gravaMeta(oid, cid, numPct(val('mt_' + oid)))) return alert('Valor inválido (use de 0 a 100; a meta deve ser maior que zero).');
    DB.persistir(); fechar(); rota();
  };

  /* ====================== AHP ====================== */
  var ahp = { modo: '', ref: 0, ids: [], labels: [], rc: null, cons: null };
  function abrirAhp(modo, ref, ids, labels, titulo, intro) { ahp = { modo: modo, ref: ref, ids: ids, labels: labels, rc: null, cons: null }; telaAhp(titulo, intro); }
  UI.abrirPesosCap = function (oeId) {
    var l = MET.capacidadesDoObjetivo(oeId); if (l.length < 2) { alert('Vincule ao menos duas capacidades ao objetivo.'); return; }
    abrirAhp('wc', oeId, l.map(function (x) { return x.id; }), l.map(function (x) { return x.codigo + ' — ' + x.nome; }), 'Pesos das capacidades (AHP)', 'Quanto cada <b>capacidade</b> contribui para o objetivo? Compare-as duas a duas.');
  };
  UI.abrirPesosInd = function (fid) {
    var l = DB.rows("SELECT i.* FROM indicadores i JOIN indicador_fatores x ON x.indicador_id=i.id WHERE x.fator_id=? AND i.status='ativo' ORDER BY i.codigo", [fid]); if (l.length < 2) { alert('A dimensão precisa de ao menos dois indicadores ativos.'); return; }
    abrirAhp('grh', fid, l.map(function (x) { return x.id; }), l.map(function (x) { return x.nome; }), 'Pesos dos indicadores (AHP)', 'Quanto cada <b>indicador</b> importa para medir esta dimensão? Compare-os dois a dois.');
  };
  UI.abrirPesosItens = function (indId) {
    var l = MET.itensIndicador(indId); if (l.length < 2) return;
    abrirAhp('itm', indId, l.map(function (x) { return x.id; }), l.map(function (x) { return x.nome; }), 'Pesos dos itens (AHP)', 'Quanto cada <b>item</b> pesa na composição do indicador? Compare-os dois a dois.');
  };
  UI.abrirPesosComp = function (indId) {
    var l = MET.componentesIndicador(indId); if (l.length < 2) return;
    abrirAhp('cmp', indId, l.map(function (x) { return x.id; }), l.map(function (x) { return x.nome; }), 'Pesos dos indicadores componentes (AHP)', 'Quanto cada <b>indicador componente</b> pesa no indicador composto? Compare-os dois a dois.');
  };
  /** Pesos AHP dos projetos vinculados à mesma iniciativa estratégica (2 ou mais projetos). */
  UI.abrirPesosProj = function (iniId) {
    var l = DB.rows('SELECT id, codigo, nome FROM projetos WHERE iniciativa_id = ? ORDER BY codigo, nome', [iniId]); if (l.length < 2) { alert('A iniciativa precisa de ao menos dois projetos vinculados.'); return; }
    abrirAhp('prj', iniId, l.map(function (x) { return x.id; }), l.map(function (x) { return (x.codigo ? x.codigo + ' — ' : '') + x.nome; }), 'Pesos dos projetos na iniciativa (AHP)', 'Quanto cada <b>projeto</b> contribui para a iniciativa estratégica? Compare-os dois a dois.');
  };
  function telaAhp(titulo, intro) {
    var n = ahp.ids.length, c = '<div class="peso-intro">' + intro + '</div><div class="ahp-pares">';
    for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) {
      var id = i + '_' + j;
      c += '<div class="ahp-par-card"><div class="ahp-par-pergunta">Qual é mais importante?</div><div class="ahp-par-ops">' +
        '<button type="button" class="ahp-chip" id="chip_a_' + id + '" data-on-click="UI._escolhePar(\'' + id + '\',\'a\')">' + h(ahp.labels[i]) + '</button>' +
        '<button type="button" class="ahp-chip ahp-chip-eq ativo" id="chip_eq_' + id + '" data-on-click="UI._escolhePar(\'' + id + '\',\'eq\')">Iguais</button>' +
        '<button type="button" class="ahp-chip" id="chip_b_' + id + '" data-on-click="UI._escolhePar(\'' + id + '\',\'b\')">' + h(ahp.labels[j]) + '</button></div>' +
        '<div class="ahp-intensidade" id="int_' + id + '" style="display:none"><span class="muted">Quanto mais importante?</span> <select id="ahp_int_' + id + '"><option value="1">Quase iguais</option><option value="3" selected>Um pouco mais</option><option value="5">Bastante mais</option><option value="7">Muito mais</option><option value="9">Extremamente mais</option></select></div>' +
        '<input type="hidden" id="ahp_lado_' + id + '" value="eq"></div>';
    }
    c += '</div><div class="toolbar" style="margin-top:12px"><button type="button" class="btn" data-on-click="UI._calcularAhp()">Calcular pesos</button><span id="ahp_cr"></span></div><div id="ahp_resultado"></div>';
    for (var k = 0; k < n; k++) c += '<input type="hidden" id="peso_m_' + k + '" value="">';
    openModal('<div class="vmodal-hd"><h2>' + h(titulo) + '</h2><button type="button" class="btn-fechar" data-on-click="UI.fechar()">×</button></div><div class="vmodal-bd vvmodal-bd-peso">' + c + '</div>' +
      '<div class="vmodal-ft"><button type="button" class="btn btn-outline" data-on-click="UI.fechar()">Cancelar</button><button type="button" class="btn" id="btn_salvar_pesos" data-on-click="UI.salvarPesos()" disabled>Salvar pesos</button></div>', { wide: true });
  }
  UI._escolhePar = function (id, lado) {
    document.getElementById('ahp_lado_' + id).value = lado;
    ['a', 'eq', 'b'].forEach(function (L) { var el = document.getElementById('chip_' + L + '_' + id); if (el) el.classList.toggle('ativo', L === lado); });
    document.getElementById('int_' + id).style.display = lado === 'eq' ? 'none' : 'block';
  };
  UI._calcularAhp = function () {
    var n = ahp.ids.length, Mx = [], i, j;
    for (i = 0; i < n; i++) { Mx[i] = []; for (j = 0; j < n; j++) Mx[i][j] = 1; }
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
      var id = i + '_' + j, lado = val('ahp_lado_' + id) || 'eq', k = parseInt(val('ahp_int_' + id), 10) || 1, v = MET.ahpValor(lado, k);
      Mx[i][j] = v; Mx[j][i] = 1 / v;
    }
    var res = MET.ahpPesos(Mx);
    if (!res || !res.pesos) { alert('Não foi possível calcular.'); return; }
    ahp.rc = res.rc; ahp.cons = res.consistente ? 1 : 0;
    var li = '';
    for (i = 0; i < n; i++) { document.getElementById('peso_m_' + i).value = (res.pesos[i] * 100).toFixed(4); li += '<li><span class="peso-res-nome">' + h(ahp.labels[i]) + '</span><span class="peso-res-val">' + pct(res.pesos[i], 1) + '</span></li>'; }
    document.getElementById('ahp_resultado').innerHTML = '<div class="peso-resultado"><div class="peso-resultado-titulo">Resultado da avaliação</div><ul class="peso-resultado-lista">' + li + '</ul></div>';
    document.getElementById('ahp_cr').innerHTML = (res.consistente || res.rc <= 0.1) ? '<span class="badge badge-ok">Avaliação consistente (RC ' + num(res.rc, 3) + ')</span>' : '<span class="badge badge-warn">Respostas pouco consistentes (RC ' + num(res.rc, 3) + ') — revise os pares</span>';
    document.getElementById('btn_salvar_pesos').disabled = false;
  };
  UI.salvarPesos = function () {
    var n = ahp.ids.length, p = [], s = 0, i;
    for (i = 0; i < n; i++) { var v = parseFloat(val('peso_m_' + i)); if (isNaN(v) || v < 0) v = 0; p.push(v); s += v; }
    if (s <= 0) { alert('Calcule os pesos antes de salvar.'); return; }
    p = p.map(function (x) { return x / s; });
    for (i = 0; i < n; i++) {
      if (ahp.modo === 'wc') DB.run('UPDATE objetivo_capacidades SET wc=? WHERE objetivo_id=? AND capacidade_id=?', [p[i], ahp.ref, ahp.ids[i]]);
      else if (ahp.modo === 'grh') DB.run('UPDATE indicador_fatores SET grh=? WHERE fator_id=? AND indicador_id=?', [p[i], ahp.ref, ahp.ids[i]]);
      else if (ahp.modo === 'prj') DB.run('UPDATE projetos SET peso_ahp=? WHERE id=?', [p[i], ahp.ids[i]]);
      else if (ahp.modo === 'cmp') DB.run('UPDATE indicador_comp SET peso=? WHERE indicador_id=? AND componente_id=?', [p[i], ahp.ref, ahp.ids[i]]);
      else DB.run('UPDATE indicador_itens SET peso=? WHERE id=?', [p[i], ahp.ids[i]]);
    }
    var esc = ahp.modo === 'wc' ? 'Wc (capacidades no objetivo)' : ahp.modo === 'grh' ? 'GRH (indicadores na dimensão)' : ahp.modo === 'prj' ? 'Pesos dos projetos na iniciativa' : ahp.modo === 'cmp' ? 'Pesos dos componentes do indicador composto' : 'Pesos dos itens do indicador';
    DB.run('INSERT INTO ahp_registros (escopo, ref_id, ciclo_id, rotulos_json, pesos_json, rc, consistente, versao) VALUES (?,?,NULL,?,?,?,?,?)', [esc, ahp.ref, JSON.stringify(ahp.labels), JSON.stringify(p), ahp.rc, ahp.cons, 'Metodologia 2.0']);
    MET.registrarHistorico('pesos', null, esc + ' atualizados: ' + ahp.labels.map(function (l, k) { return l.split(' — ')[0] + '=' + (p[k] * 100).toFixed(1) + '%'; }).join('; '));
    persistirERota();
  };

  /* ====================== MONITORAMENTO ====================== */
  var MON = { oe: 0, cap: 0, ind: 0, mes: '' };
  function monRota() { var y = window.scrollY; rota(); window.scrollTo(0, y); }
  UI.monOe = function (v) { MON.oe = parseInt(v, 10) || 0; MON.cap = 0; MON.ind = 0; monRota(); };
  UI.monCap = function (v) { MON.cap = parseInt(v, 10) || 0; MON.ind = 0; monRota(); };
  UI.monInd = function (v) { MON.ind = parseInt(v, 10) || 0; monRota(); };
  UI.monMes = function (v) { MON.mes = v || ''; monRota(); };
  UI.monIrInd = function (id, capId, oeId) { MON.ind = id; MON.cap = capId; MON.oe = oeId; monRota(); setTimeout(function () { var el = document.getElementById('mon_drill'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80); };
  function pctTxt(v) { return v == null ? '—' : num(v * 100, 1) + '%'; }
  function deltaTxt(d, inverso, suf) {
    if (d == null || isNaN(d)) return '';
    var bom = inverso ? d < 0 : d > 0, z = Math.abs(d) < 1e-9;
    return '<em class="dl ' + (z ? 'dl-0' : (bom ? 'dl-bom' : 'dl-ruim')) + '">' + (z ? '= ' : (d > 0 ? '▲ ' : '▼ ')) + (z ? 'sem variação' : num(Math.abs(d), (Math.abs(d) < 10 && d % 1 !== 0) ? 1 : 0)) + (z ? '' : (suf || '')) + '</em>';
  }
  function spark(vals, cor) {
    vals = vals.filter(function (v) { return v != null; }); if (vals.length < 2) return '<span class="muted">—</span>';
    var W = 90, H = 26, mx = Math.max.apply(null, vals.concat([1])), mn = Math.min.apply(null, vals.concat([0])), rg = (mx - mn) || 1;
    var pts = vals.map(function (v, i) { return (i * (W - 6) / (vals.length - 1) + 3).toFixed(1) + ',' + (H - 3 - (v - mn) / rg * (H - 6)).toFixed(1); });
    var l = pts[pts.length - 1].split(',');
    return '<svg class="spark" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '"><polyline fill="none" stroke="' + cor + '" stroke-width="2" points="' + pts.join(' ') + '"/><circle cx="' + l[0] + '" cy="' + l[1] + '" r="3" fill="' + cor + '"/></svg>';
  }
  var COR_ST = { ok: '#2e7d46', atencao: '#e8b800', critico: '#c62828', 'sem-dados': '#9e9e9e' };
  /* agregados do sistema na posição (corte) atual */
  function agregado(objs) {
    var cont = { ok: 0, atencao: 0, critico: 0, 'sem-dados': 0 }, tot = 0, n = 0, caps = [];
    var oR = objs.map(function (o) { var r = MET.icvObjetivo(o.id); if (r.icv != null) { tot += r.icv; n++; } return { o: o, r: r, icv: r.icv }; });
    DB.rows("SELECT * FROM capacidades WHERE status='ativo' ORDER BY codigo").forEach(function (c) { var r = MET.ihcCapacidade(c.id); Object.keys(cont).forEach(function (k) { cont[k] += r.contadores[k] || 0; }); caps.push({ c: c, res: r }); });
    return { cont: cont, oR: oR, icvMedio: n ? tot / n : null, caps: caps, totInd: cont.ok + cont.atencao + cont.critico + cont['sem-dados'] };
  }

  function paginaMonitoramento() {
    /* sql-seguro: Vig.condObj() só devolve inteiros (ids coagidos com parseInt) ou 1=1 — ver vigencia.js */
    var objs = DB.rows("SELECT * FROM objetivos_estrategicos WHERE status='ativo' AND " + Vig.condObj('id') + " ORDER BY codigo");
    var topoBase = function (extra) { return '<div class="dash-topo"><div><h1>Monitoramento</h1><p>Do objetivo estratégico ao indicador: clique nos gráficos para aprofundar a análise.</p></div><div class="sp"></div>' + (extra || '') + '</div>'; };
    if (!objs.length) return pagina('monitoramento', topoBase() + '<div class="dash-vazio"><h2>Sem objetivos cadastrados</h2><p>Cadastre uma capacidade e vincule-a a um objetivo estratégico para acompanhar o desempenho aqui.</p><a class="btn" href="#/valor">Ir ao dashboard</a></div>');
    var meses = MET.meses();
    if (MON.mes && meses.indexOf(MON.mes) < 0) MON.mes = '';
    var corte = MON.mes || null;
    return MET.comCorte(corte, function () { return monitoramentoCorpo(objs, meses, topoBase); });
  }

  function monitoramentoCorpo(objs, meses, topoBase) {
    var G = agregado(objs), cont = G.cont, objRes = G.oR, totInd = G.totInd, icvMedio = G.icvMedio;
    var mesAtual = MON.mes || (meses.length ? meses[meses.length - 1] : ''), ix = meses.indexOf(mesAtual), mesAnt = ix > 0 ? meses[ix - 1] : '';
    var ant = mesAnt ? MET.comCorte(mesAnt, function () { return agregado(objs); }) : null;
    var selMes = meses.length ? '<label class="mon-mes"><span>Posição em</span><select data-on-change="UI.monMes(this.value)"><option value="">Último lançamento' + (meses.length ? ' (' + MET.fmtMes(meses[meses.length - 1]) + ')' : '') + '</option>' +
      meses.slice().reverse().map(function (m) { return '<option value="' + h(m) + '"' + (m === MON.mes ? ' selected' : '') + '>' + MET.fmtMes(m) + '</option>'; }).join('') + '</select></label>' : '';
    var ordObj = objRes.slice().sort(function (a, b) { return (a.icv == null ? 2 : a.icv) - (b.icv == null ? 2 : b.icv); });
    if (!objs.some(function (o) { return o.id === MON.oe; })) MON.oe = ordObj[0].o.id;
    var oSel = objRes.filter(function (x) { return x.o.id === MON.oe; })[0], capsRes = oSel.r.caps.slice().sort(function (a, b) { return (a.ihc == null ? 2 : a.ihc) - (b.ihc == null ? 2 : b.ihc); });
    if (!capsRes.some(function (x) { return x.c.id === MON.cap; })) MON.cap = capsRes.length ? capsRes[0].c.id : 0;
    var cSel = capsRes.filter(function (x) { return x.c.id === MON.cap; })[0], res = cSel ? cSel.res : null, inds = [];
    if (res) res.dims.forEach(function (d) { d.ativos.forEach(function (x) { inds.push(x); }); });
    inds.sort(function (a, b) { return (a.a == null ? 2 : a.a) - (b.a == null ? 2 : b.a); });
    if (inds.length && !inds.some(function (x) { return x.id === MON.ind; })) MON.ind = inds[0].id;
    var iSel = inds.filter(function (x) { return x.id === MON.ind; })[0];

    function kpi(cls, n, rot, sub, dl) { return '<div class="kpi kpi-st k-' + cls + '"><b>' + n + (dl || '') + '</b><span>' + rot + '</span>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>'; }
    var stIcv = MET.pior([MET.classe(icvMedio)].concat((objRes || []).map(function (x) { return x.r.status; }))), kIcv = stIcv === 'sem-dados' ? 'todas' : stIcv;
    var dIcv = ant && ant.icvMedio != null && icvMedio != null ? (icvMedio - ant.icvMedio) * 100 : null;
    var html = topoBase(selMes);
    html += '<div class="kpis">' + kpi(kIcv, pctTxt(icvMedio), 'ICV médio', objs.length + ' objetivo' + (objs.length === 1 ? '' : 's') + (mesAnt ? ' · vs. ' + MET.fmtMes(mesAnt) : ''), deltaTxt(dIcv, false, ' p.p.')) +
      kpi('critico', cont.critico, 'Indicadores críticos', 'abaixo de ' + Math.round(MET.LIM.aten * 100) + '% da meta', ant ? deltaTxt(cont.critico - ant.cont.critico, true) : '') +
      kpi('atencao', cont.atencao, 'Em atenção', 'entre ' + Math.round(MET.LIM.aten * 100) + '% e ' + Math.round(MET.LIM.conf * 100) + '%', ant ? deltaTxt(cont.atencao - ant.cont.atencao, true) : '') +
      kpi('ok', cont.ok, 'Em conformidade', Math.round(MET.LIM.conf * 100) + '% da meta ou mais', ant ? deltaTxt(cont.ok - ant.cont.ok, false) : '') + '</div>';

    /* atenção imediata: piores indicadores do sistema */
    var todos = []; G.caps.forEach(function (x) { var o = MET.objetivoDaCapacidade(x.c.id); x.res.dims.forEach(function (d) { d.ativos.forEach(function (e) { if (e.pct != null) todos.push({ e: e, cap: x.c, obj: o }); }); }); });
    todos.sort(function (a, b) { return a.e.pct - b.e.pct; });
    var urg = todos.filter(function (t) { return t.e.status !== 'ok'; }).slice(0, 7);
    function tend(e) { var s = e.serie; if (s.length < 2) return ''; var d = s[s.length - 1].pct - s[s.length - 2].pct; return d == null || isNaN(d) ? '' : deltaTxt(d * 100, false, ' p.p.'); }
    var urgHtml = urg.length ? '<div class="urg-lista">' + urg.map(function (t) {
      return '<div class="urg-item" data-on-click="UI.monIrInd(' + t.e.id + ',' + t.cap.id + ',' + (t.obj ? t.obj.id : 0) + ')"><span class="urg-dot" style="background:' + COR_ST[t.e.status] + '"></span>' +
        '<div class="urg-t"><b>' + h(t.e.ind.nome) + '</b><small>' + h(t.cap.codigo) + (t.obj ? ' · ' + h(t.obj.codigo) : '') + '</small></div>' +
        spark(t.e.serie.map(function (s) { return s.pct; }), COR_ST[t.e.status]) + '<div class="urg-v"><b>' + pctTxt(t.e.pct) + '</b>' + tend(t.e) + '</div></div>';
    }).join('') + '</div>' : '<p class="vazio">Nenhum indicador abaixo da conformidade. 👏</p>';

    html += '<div class="mon-grid g3"><div class="card"><h3 style="margin-top:0">Atingimento dos objetivos (ICV)</h3><div class="chart-box" style="height:' + Math.max(230, objs.length * 62 + 60) + 'px"><canvas id="m_obj"></canvas></div><p class="muted mon-dica">Do pior para o melhor. Clique para selecionar o objetivo.</p></div>' +
      '<div class="card"><h3 style="margin-top:0">Situação dos indicadores</h3>' + (totInd ? '<div class="chart-box" style="height:' + Math.max(230, objs.length * 62 + 60) + 'px"><canvas id="m_ros"></canvas></div>' : '<p class="vazio">Sem indicadores.</p>') + '</div>' +
      '<div class="card"><h3 style="margin-top:0">Atenção imediata</h3>' + urgHtml + '<p class="muted mon-dica">Piores indicadores do sistema, com tendência recente. Clique para abrir a análise.</p></div></div>';

    /* evolução histórica */
    var mh = meses.slice(-18), hist = null;
    if (mh.length >= 2) {
      var sIcv = objs.map(function (o) { return { nome: o.codigo, vals: [] }; });
      mh.forEach(function (m) { MET.comCorte(m, function () { objs.forEach(function (o, i) { sIcv[i].vals.push(MET.icvObjetivo(o.id).icv); }); }); });
      hist = { labels: mh.map(MET.fmtMes), s: sIcv };
      html += '<div class="card"><h3 style="margin-top:0">Evolução do ICV por objetivo</h3><div class="chart-box" style="height:300px"><canvas id="m_hist"></canvas></div><p class="muted mon-dica">Posição acumulada em cada mês, com as faixas de situação ao fundo (' + Math.round(MET.LIM.aten * 100) + '% e ' + Math.round(MET.LIM.conf * 100) + '%).</p></div>';
    }

    /* mapa de calor: todos os indicadores por capacidade */
    html += '<div class="card"><div class="toolbar"><h3 style="margin:0">Mapa de calor dos indicadores</h3><div class="sp"></div><span class="mapa-leg"><i style="background:#2e7d46"></i>conformidade <i style="background:#e8b800"></i>atenção <i style="background:#c62828"></i>crítico <i style="background:#bdbdbd"></i>sem dados</span></div><div class="mapa">' +
      G.caps.map(function (x) {
        var o = MET.objetivoDaCapacidade(x.c.id), tiles = '';
        x.res.dims.forEach(function (d) { d.ativos.forEach(function (e) {
          tiles += '<div class="tile" style="background:' + COR_ST[e.status] + '" title="' + h(e.ind.nome + ' — ' + (e.pct == null ? 'sem dados' : num(e.pct * 100, 1) + '% da meta')) + '" data-on-click="UI.monIrInd(' + e.id + ',' + x.c.id + ',' + (o ? o.id : 0) + ')"><b>' + (e.pct == null ? '—' : Math.round(e.pct * 100) + '%') + '</b><span>' + h(e.ind.codigo) + '</span></div>';
        }); });
        return '<div class="mapa-linha"><div class="mapa-rot"><b>' + h(x.c.codigo) + '</b><small>' + h(x.c.nome) + '</small></div><div class="mapa-tiles">' + (tiles || '<span class="muted">sem indicadores</span>') + '</div><div class="mapa-ihc"><span>IHC</span><b>' + pctTxt(x.res.ihc) + '</b></div></div>';
      }).join('') + '</div></div>';

    /* aprofundamento */
    html += '<div id="mon_drill"></div><div class="card mon-sel"><div class="toolbar"><h3 style="margin:0">Aprofundar no objetivo</h3><div class="sp"></div><select data-on-change="UI.monOe(this.value)">' + objs.map(function (o) { return '<option value="' + h(o.id) + '"' + (o.id === MON.oe ? ' selected' : '') + '>' + h(labelObjetivo(o)) + '</option>'; }).join('') + '</select></div>' +
      '<div class="mon-resumo"><span class="status-chip st-' + oSel.r.status + '"><i class="dot"></i>' + h(MET.ROTULO[oSel.r.status] || '—') + '</span><span>ICV <b>' + pctTxt(oSel.icv) + '</b></span><span>Risco <b>' + h(oSel.r.risco || '—') + '</b></span><span><b>' + capsRes.length + '</b> capacidade' + (capsRes.length === 1 ? '' : 's') + '</span></div></div>';
    if (!capsRes.length) return pagina('monitoramento', html + '<div class="card"><p class="vazio">Sem capacidades neste objetivo.</p></div>');
    var sCap = null;
    if (mh.length >= 2) { sCap = capsRes.map(function (x) { return { nome: x.c.codigo, id: x.c.id, vals: [] }; }); mh.forEach(function (m) { MET.comCorte(m, function () { sCap.forEach(function (s) { s.vals.push(MET.ihcCapacidade(s.id).ihc); }); }); }); }
    html += '<div class="mon-grid g2"><div class="card"><h3 style="margin-top:0">Capacidades do objetivo (IHC)</h3><div class="chart-box" style="height:' + Math.max(200, capsRes.length * 62 + 60) + 'px"><canvas id="m_cap"></canvas></div><p class="muted mon-dica">Clique em uma capacidade para ver suas dimensões e indicadores.</p></div>' +
      (sCap ? '<div class="card"><h3 style="margin-top:0">Evolução do IHC das capacidades</h3><div class="chart-box" style="height:' + Math.max(260, capsRes.length * 62 + 60) + 'px"><canvas id="m_hcap"></canvas></div></div>' : '<div class="card"><h3 style="margin-top:0">Dimensões de ' + h(cSel.c.codigo) + '</h3><div class="chart-box" style="height:' + Math.max(160, res.dims.length * 50 + 60) + 'px"><canvas id="m_rad"></canvas></div></div>') + '</div>';
    if (sCap && res.dims.length) html += '<div class="card"><h3 style="margin-top:0">Dimensões de ' + h(cSel.c.codigo) + ' — ' + h(cSel.c.nome) + '</h3><div class="chart-box" style="height:' + (res.dims.length >= 3 ? 340 : Math.max(160, res.dims.length * 50 + 60)) + 'px"><canvas id="m_rad"></canvas></div></div>';
    if (!inds.length) return pagina('monitoramento', html + '<div class="card"><p class="vazio">Sem indicadores ativos nesta capacidade.</p></div>');
    var det = iSel.tipo === 'multiplo' && iSel.itens.length ? '<div class="tabela-wrap" style="margin-top:8px"><table class="tabela-compacta"><thead><tr><th>Item</th><th class="num">Último valor</th><th class="num">% da meta</th><th>Situação</th></tr></thead><tbody>' + iSel.itens.slice().sort(function (a, b) { return (a.pct == null ? 9 : a.pct) - (b.pct == null ? 9 : b.pct); }).map(function (it) { return '<tr><td>' + h(it.nome) + '</td><td class="num">' + fmtVal(it.valor, it.unidade) + '</td><td class="num">' + pctTxt(it.pct) + '</td><td>' + chip(it.status) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '';
    html += '<div class="card"><div class="toolbar"><h3 style="margin:0">Indicadores de ' + h(cSel.c.codigo) + ' — ' + h(cSel.c.nome) + '</h3></div><div class="mon-grid g2" style="margin-top:6px"><div><div class="chart-box" style="height:' + Math.max(200, inds.length * 62 + 60) + 'px"><canvas id="m_ind"></canvas></div><p class="muted mon-dica">Percentual da meta no último lançamento. Clique para ver a evolução.</p></div>' +
      '<div><div class="toolbar" style="margin-bottom:4px"><b>' + h(iSel.ind.nome) + '</b><span class="muted">' + h(iSel.ind.codigo) + '</span><div class="sp"></div><a class="btn btn-sm btn-outline" href="#/indicador?id=' + iSel.id + '">Abrir indicador</a></div>' +
      '<div class="mon-resumo"><span class="status-chip st-' + iSel.status + '"><i class="dot"></i>' + h(MET.ROTULO[iSel.status] || '—') + '</span><span>% da meta <b>' + pctTxt(iSel.pct) + '</b></span><span>Último valor <b>' + fmtVal(iSel.valor, iSel.ind.unidade) + '</b></span><span>Meta <b>' + (iSel.meta == null ? '—' : num(iSel.meta, 2)) + '</b></span></div>' +
      (iSel.serie.length ? '<div class="chart-box" style="height:300px"><canvas id="m_evo"></canvas></div>' : '<p class="vazio">Sem lançamentos para este indicador.</p>') + det + '</div></div></div>';
    if (res.itens.length) html += '<div class="card"><h3 style="margin-top:0">Onde está o déficit? Pareto dos indicadores de ' + h(cSel.c.codigo) + '</h3><div class="chart-box" style="height:300px"><canvas id="m_par"></canvas></div><p class="muted mon-dica">Barras: participação de cada indicador no déficit da capacidade (vermelho = classe A, os poucos que concentram ~80% do problema). Linha: acumulado.</p></div>';
    setTimeout(function () {
      var C = w.OPTCharts;
      C.barrasH('m_obj', ordObj.map(function (x) { return labelObjetivo(x.o); }), ordObj.map(function (x) { return x.icv; }), { label: 'ICV', sel: ordObj.findIndex(function (x) { return x.o.id === MON.oe; }), onClick: function (i) { UI.monOe(ordObj[i].o.id); } });
      if (document.getElementById('m_ros')) C.rosca('m_ros', ['Em conformidade', 'Em atenção', 'Críticos', 'Sem dados'], [cont.ok, cont.atencao, cont.critico, cont['sem-dados']], ['#2e7d46', '#e8b800', '#c62828', '#bdbdbd'], { valor: String(totInd), rotulo: 'indicadores' });
      if (hist && document.getElementById('m_hist')) C.lineHist('m_hist', hist.labels, hist.s);
      C.barrasH('m_cap', capsRes.map(function (x) { return x.c.codigo + ' · ' + x.c.nome; }), capsRes.map(function (x) { return x.ihc; }), { label: 'IHC', sel: capsRes.findIndex(function (x) { return x.c.id === MON.cap; }), onClick: function (i) { UI.monCap(capsRes[i].c.id); } });
      if (sCap && document.getElementById('m_hcap')) C.lineHist('m_hcap', mh.map(MET.fmtMes), sCap);
      if (document.getElementById('m_rad')) (res.dims.length >= 3 ? C.radar : function (id, l, v) { C.barrasH(id, l, v, { label: 'Desempenho' }); })('m_rad', res.dims.map(function (d) { return d.f.codigo + ' ' + d.f.nome; }), res.dims.map(function (d) { return d.desempenho; }));
      C.barrasH('m_ind', inds.map(function (x) { return x.ind.codigo + ' · ' + x.ind.nome; }), inds.map(function (x) { return x.a; }), { label: '% da meta', sel: inds.findIndex(function (x) { return x.id === MON.ind; }), onClick: function (i) { UI.monInd(inds[i].id); } });
      if (document.getElementById('m_evo')) C.evolucao('m_evo', iSel.serie.map(function (s) { return MET.fmtMes(s.mes); }), iSel.serie.map(function (s) { return s.valor; }), iSel.serie.map(function (s) { return s.meta; }), { titulo: '', labelValor: iSel.tipo === 'multiplo' ? 'Valor composto' : 'Valor apurado', labelMeta: 'Meta' });
      if (document.getElementById('m_par')) C.pareto('m_par', res.itens.map(function (i) { return { nome: i.codigo || i.nome, part: i.participacao, classe: i.classe_abc }; }));
    }, 60);
    return pagina('monitoramento', html);
  }

  /* ====================== VERIFICAÇÃO ====================== */
  function paginaValidacao() {
    var v = MET.validar(), pend = v.filter(function (x) { return !x.ok; }).length;
    var html = '<div class="card"><div class="toolbar"><a class="btn btn-outline btn-sm" href="#/valor">← Dashboard</a><h2 style="margin:0 0 0 6px">Verificação antes da apuração</h2></div>' +
      ajuda('Consolida as informações cadastradas e aponta o que falta antes de apurar e emitir o relatório (critérios de cálculo da metodologia).') +
      '<p>' + (pend ? '<span class="badge badge-warn">' + pend + ' critério(s) com pendência</span>' : '<span class="badge badge-ok">Estrutura pronta para a apuração</span>') + '</p>' +
      '<table class="tabela-compacta"><thead><tr><th>Critério</th><th>Resultado</th><th>Detalhe</th></tr></thead><tbody>' +
      v.map(function (x) { return '<tr><td>' + h(x.titulo) + '</td><td>' + (x.ok ? badge('atendido', 'ok') : badge('pendente', 'warn')) + '</td><td>' + (x.ok ? h(x.detalhe) : '<ul class="pend">' + x.problemas.slice(0, 12).map(function (p) { return '<li>' + h(p) + '</li>'; }).join('') + (x.problemas.length > 12 ? '<li>… e mais ' + (x.problemas.length - 12) + '</li>' : '') + '</ul>') + '</td></tr>'; }).join('') + '</tbody></table></div>';
    return pagina('validacao', html);
  }

  /* ====================== XML ====================== */
  var TABELAS_XML = ['organizacoes', 'objetivos_estrategicos', 'capacidades', 'objetivo_capacidades', 'fatores_determinantes', 'indicadores', 'indicador_fatores', 'ind_ciclos', 'indicador_itens', 'lanc_ind', 'lanc_itm', 'ahp_registros', 'historico'];
  function escXml(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;'); }
  UI.exportarXml = function () {
    var xml = '<?xml version="1.0" encoding="UTF-8"?>\n<valore versao="1.0" gerado_em="' + escXml(new Date().toISOString()) + '">\n';
    TABELAS_XML.forEach(function (tb) {
      try {
        xml += '  <' + tb + '>\n';
        DB.rows('SELECT * FROM ' + DB.ident(tb)).forEach(function (r) { xml += '    <registro>\n' + Object.keys(r).map(function (k) { return '      <' + k + '>' + escXml(r[k]) + '</' + k + '>\n'; }).join('') + '    </registro>\n'; });
        xml += '  </' + tb + '>\n';
      } catch (e) { xml += '  <!-- ' + tb + ': ' + escXml(e.message) + ' -->\n'; }
    });
    xml += '</valore>\n';
    var nome = 'optimus-export-' + new Date().toISOString().slice(0, 10) + '.xml', hb = w.__maprisHost;
    if (hb && hb.invocar) { try { var b = btoa(unescape(encodeURIComponent(xml))); hb.invocar('salvar', JSON.stringify({ nome: nome, b64: b })); return; } catch (e) {} }
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([xml], { type: 'application/xml;charset=utf-8' })); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };
  UI.importarXml = function (file, destOk) {
    if (!file) return;
    if (!destOk && w.Org && Org.comDestino) { Org.comDestino(function () { UI.importarXml(file, true); }); return; }
    var rd = new FileReader();
    rd.onload = function () {
      try {
        if (w.SEC) { SEC.exigir('editor'); SEC.validateImportText(String(rd.result || '')); }
        var doc = new DOMParser().parseFromString(String(rd.result || ''), 'application/xml');
        if (doc.querySelector('parsererror')) { alert('XML inválido'); return; }
        var root = ((doc.querySelector('valore') || doc.querySelector('vmap3') || doc.querySelector('vio'))); if (!root) { alert('Arquivo não é uma exportação do Valor-E'); return; }
        if (!confirm('Importar XML? Registros com o mesmo identificador serão substituídos.')) return;
        TABELAS_XML.forEach(function (tb) {
          var node = root.querySelector(tb); if (!node) return;
          node.querySelectorAll('registro').forEach(function (reg) {
            var data = {}; Array.prototype.forEach.call(reg.children, function (ch) { data[ch.tagName] = ch.textContent; });
            var validas = {}; try { DB.all('PRAGMA table_info(' + DB.ident(tb) + ')').forEach(function (c) { validas[c.name] = 1; }); } catch (e) { return; }
            var cols = Object.keys(data).filter(function (c) { return validas[c] && /^[A-Za-z_][A-Za-z0-9_]*$/.test(c); }); if (!cols.length) return;
            if (w.PacoteLimpaP) w.PacoteLimpaP(tb, data);
            try { DB.run('INSERT OR REPLACE INTO ' + DB.ident(tb) + ' (' + cols.map(DB.ident).join(',') + ') VALUES (' + cols.map(function () { return '?'; }).join(',') + ')', cols.map(function (c) { return data[c]; })); } catch (e) {}
          });
        });
        DB.persistir(); alert('Importação concluída'); rota();
      } catch (e) { alert('Falha na importação: ' + (MsgErro.texto(e))); }
    };
    rd.readAsText(file, 'UTF-8');
  };
  function exportarView() {
    return pagina('exportar', '<div class="card"><h2>Exportar / Importar XML</h2>' + ajuda('Cópia completa dos cadastros e registros. A importação insere ou atualiza registros.') +
      '<div class="toolbar"><button class="btn" data-on-click="UI.exportarXml()">Baixar XML completo</button></div><h3>Importar XML</h3><input type="file" accept=".xml,application/xml,text/xml" data-on-change="UI.importarXml(this.files[0])"></div>');
  }

  /* ====================== METODOLOGIA ====================== */
  function metodologia() {
    function fm(t) { return '<div class="met-formula">' + t + '</div>'; }
    var cadeia = ['Objetivos estratégicos', 'Capacidades', 'Dimensões', 'Indicadores', 'Situação e risco', 'IHC', 'ICV', 'Curva ABC', 'Plano de ação'];
    var cf = Math.round(MET.LIM.conf * 100), at = Math.round(MET.LIM.aten * 100);
    var html = '<div class="met-wrap"><div class="met-hero"><div class="met-hero-kicker">Valor-E · Metodologia</div><h1>Valor Estratégico Baseado em Capacidades (VEB-C)</h1>' +
      '<p>Planejar, medir, diagnosticar e agir para capturar valor. <b>Sistema e método são um só:</b> cada tela do Valor-E executa uma etapa deste referencial.</p></div>' +
      '<div class="met-cadeia">' + cadeia.map(function (c, i) { return '<span class="met-elo m' + (i % 5) + '">' + c + '</span>'; }).join('<span class="met-seta">→</span>') + '</div>' +

      '<div class="card met-doc"><h2>1. Estrutura</h2><div class="met-grid">' +
      '<div class="met-card"><div class="met-card-num">1</div><h3>Objetivo estratégico</h3><p>Resultado ou condição futura pretendida. Depende de capacidades desenvolvidas. <i>ICV · Objetivos.</i></p></div>' +
      '<div class="met-card"><div class="met-card-num">2</div><h3>Capacidade</h3><p>Aptidão integrada de pessoas, processos, estruturas, tecnologia e informações para produzir os efeitos exigidos. <i>Dashboard (cards).</i></p></div>' +
      '<div class="met-card"><div class="met-card-num">3</div><h3>Dimensão (fator determinante)</h3><p>Elemento que sustenta a capacidade; cada dimensão é uma aba na página da capacidade e pode ser marcada como <b>essencial</b>.</p></div>' +
      '<div class="met-card"><div class="met-card-num">4</div><h3>Indicador</h3><p>Mede o desempenho da dimensão. <b>Simples</b> (um item) ou <b>múltiplo</b> (vários itens que compartilham a meta). A meta é definida <b>por ciclos de metas no próprio indicador</b>; não há cadastro de ciclo estratégico separado. Indicadores inativos não entram nos cálculos.</p></div></div></div>' +

      '<div class="card met-doc"><h2>2. Situação e grau de risco — escala de atingimento da meta</h2>' +
      '<p>Para cada registro mensal, compara-se o valor apurado com a <b>meta do ciclo vigente naquele mês</b>. O <b>percentual da meta</b> (p) é:</p>' +
      fm('maior é melhor: p = valor ÷ meta') + fm('menor é melhor: p = meta ÷ valor   (valor = 0 ⇒ p = 100%; meta = 0 ⇒ p = 1 − valor ÷ pior valor registrado)') +
      '<table class="tabela-compacta met-escala"><thead><tr><th>Percentual da meta (p)</th><th>Situação</th><th>Grau de risco</th></tr></thead><tbody>' +
      '<tr><td>p ≥ ' + cf + '%</td><td><span class="status-chip st-ok"><i class="dot"></i>Em conformidade</span></td><td>Baixo</td></tr>' +
      '<tr><td>' + at + '% ≤ p &lt; ' + cf + '%</td><td><span class="status-chip st-atencao"><i class="dot"></i>Em atenção</span></td><td>Médio</td></tr>' +
      '<tr><td>p &lt; ' + at + '%</td><td><span class="status-chip st-critico"><i class="dot"></i>Crítico</span></td><td>Alto</td></tr></tbody></table>' +
      '<p><b>Desvio da meta (distância da meta)</b> = meta − valor (maior é melhor) ou valor − meta (menor é melhor); valores positivos indicam que a meta ainda não foi alcançada. A faixa de ' + (100 - cf) + '% de desvio relativo é a <b>tolerância</b> de conformidade; de ' + (100 - cf) + '% a ' + (100 - at) + '% configura atenção; acima de ' + (100 - at) + '% é crítico.</p>' +
      '<p>A situação do <b>card da capacidade</b> no dashboard e a da <b>dimensão</b> adotam o <b>pior estado</b> entre seus indicadores ativos (princípio da precaução: um indicador crítico não é "diluído" por indicadores bons). Um indicador múltiplo assume o pior estado entre seus itens.</p>' +
      '<p>Os limites de <b>' + cf + '%</b> (conformidade) e <b>' + at + '%</b> (atenção) são parâmetros únicos do sistema (<i>MET.LIM</i>) e aplicam-se de forma idêntica a indicadores, dimensões, capacidades e objetivos, o que torna as leituras comparáveis em todo o OPTIMUS.</p></div>' +

      '<div class="card met-doc"><h2>3. IHC e ICV</h2>' +
      '<div class="met-defs"><div class="met-def"><span class="met-def-tag">IHC</span> <b>Índice de Habilitação da Capacidade</b> — desempenho ponderado dos indicadores das dimensões da capacidade.</div>' +
      '<div class="met-def"><span class="met-def-tag">ICV</span> <b>Índice de Captura de Valor</b> — contribuição ponderada das capacidades ao objetivo estratégico. Não comprova, sozinho, o alcance do objetivo.</div></div>' +
      '<h3>Cálculo</h3>' + fm('a = limitar(p ; 0 ; 1)      (desempenho normalizado do indicador)') + fm('Desempenho da dimensão = Σ ( GRH × a )     GRH = peso do indicador na dimensão (AHP, soma 1)') +
      fm('IHC = média dos desempenhos das dimensões avaliadas') + fm('ICV = Σ ( Wc × IHC )     Wc = peso da capacidade no objetivo (AHP, soma 1)') +
      '<p>O IHC e o ICV são classificados pela <b>mesma escala</b> da seção 2 (≥ ' + cf + '% em conformidade/risco baixo; ' + at + '% a ' + cf + '% em atenção/risco médio; &lt; ' + at + '% crítico/risco alto).</p>' +
      '<p><b>Pesos (AHP).</b> Quando uma dimensão tem mais de um indicador, os pesos GRH são calculados pelo método AHP (comparação par a par, escala de Saaty, consistência RC ≤ 0,10). O mesmo vale para as capacidades de um objetivo (Wc) e para os itens de um indicador múltiplo. Matrizes e resultados ficam registrados.</p>' +
      '<p><b>Dados ausentes</b> nunca valem zero: o sistema informa a <b>cobertura</b>, renormaliza os pesos dos itens válidos e marca o resultado como <b>parcial</b>.</p></div>' +

      '<div class="card met-doc"><h2>4. Curva ABC — priorização do déficit</h2>' +
      '<p>A <b>curva ABC</b> (diagrama de Pareto) ordena os elementos pela sua participação no <b>déficit ponderado</b> e define onde agir primeiro. É aplicada em três níveis: <b>indicadores</b> dentro da capacidade, <b>capacidades</b> dentro do objetivo e <b>objetivos</b> no conjunto.</p>' +
      fm('Déficit do indicador: D = peso × máx(0 ; 1 − a)      participação = D ÷ ΣD') +
      '<div class="met-abc"><div class="met-abc-item a"><b>A</b><span>até 80% do déficit acumulado</span><small>prioridade principal — poucos itens, maior efeito</small></div>' +
      '<div class="met-abc-item b"><b>B</b><span>80% a 95%</span><small>programar intervenção</small></div><div class="met-abc-item c"><b>C</b><span>95% a 100%</span><small>monitorar</small></div></div>' +
      '<p>A <b>situação</b> (seção 2) diz <i>quão grave</i> é o desvio de cada elemento; a <b>classe ABC</b> diz <i>quanto ele pesa</i> no resultado da capacidade ou do objetivo. A leitura conjunta define a ordem de ação: <b>crítico + classe A</b> = prioridade máxima; crítico + C = tratar sem urgência sistêmica; conforme + A = acompanhar. Dimensões essenciais comprometidas são sempre destacadas, mesmo com pequena participação.</p></div>' +

      '<div class="card met-doc"><h2>5. Desvio e Six Sigma</h2>' +
      '<p>O <b>desvio da meta</b> é a distância entre o resultado e a meta (seção 2). Inspirada no <b>Six Sigma</b>, a análise de dispersão expressa essa distância em <b>desvios-padrão</b> da própria série do indicador, separando variação natural do processo de desvio sistemático:</p>' +
      fm('Z = máx( 0 ; (meta − μ) ÷ σ )      (maior é melhor; invertido para menor é melhor)') +
      '<table class="tabela-compacta"><thead><tr><th>Z (distância à meta)</th><th>Leitura</th></tr></thead><tbody><tr><td>Z &lt; 1</td><td>meta dentro da variação natural do processo; ajustes finos</td></tr><tr><td>1 ≤ Z &lt; 2</td><td>desvio provável do processo; investigar causas</td></tr><tr><td>Z ≥ 2</td><td>desvio sistemático (meta fora de ~95% da variação observada); exige ação estrutural</td></tr></tbody></table>' +
      '<p class="muted">Exploratória: calculada com 6 ou mais registros, a partir de μ e σ amostrais; <b>não</b> corresponde ao nível formal de capacidade Sigma (que exige dados de defeitos por milhão e processo estável).</p></div>' +

      '<div class="card met-doc"><h2>6. Plano de ação, relatório e passo a passo</h2>' +
      '<p>O <b>plano de ação</b> e a <b>análise crítica</b> são registrados na página de cada indicador, em editor de texto formatado. O <b>relatório</b> é organizado por <b>objetivo estratégico → capacidades → dimensões → indicadores</b> e exportado em PDF (ABNT).</p><ol class="met-steps">' +
      '<li><b>Dashboard</b> — cadastre as capacidades e o objetivo que cada uma impacta.</li><li><b>Página da capacidade</b> — cadastre as dimensões (abas) e os indicadores, com seus ciclos de metas.</li>' +
      '<li><b>Registros</b> — lance os valores mensais (coluna de ações da tabela).</li><li><b>Pesos</b> — use o AHP nas dimensões e no objetivo.</li>' +
      '<li><b>Verificação antes da apuração</b> — consolida o que falta.</li><li><b>ICV, Monitoramento e Relatório</b> — acompanhe, priorize e documente.</li></ol></div></div>';
    return pagina('metodologia', html);
  }

  function rota() { if (w.Rota) w.Rota(); }
  UI.render = function (r, q) {
    if (w.OPTCharts && w.OPTCharts.destroyAll) w.OPTCharts.destroyAll();
    EDITORES = {};
    if (r === 'capacidade-form') return UI.paginaFormCapacidade(q);
    if (r === 'indicador-form') return UI.paginaFormIndicador(q);
    if (r === 'objetivo') return paginaDesdobro(q);
    if (r === 'capacidade') return paginaCapacidade(q);
    if (r === 'indicador') return paginaIndicador(q);
    if (r === 'objetivos') { var oeR = parseInt(q.oe, 10); w.Nav.ir(oeR ? '#/valor/objetivo?id=' + oeR : '#/valor' + (q.ciclo ? '?ciclo=' + q.ciclo : '')); return ''; }
    if (r === 'ciclos') return paginaCiclos();
    if (r === 'monitoramento') return paginaMonitoramento();
    if (r === 'validacao') return paginaValidacao();
    if (r === 'relatorio') return pagina('relatorio', w.RPT.tela(q));
    return dashboard(q);
  };
  UI.rota = rota;
  UI._u = { h: h, num: num, pct: pct, kpi: kpi, badge: badge, badgeAbc: badgeAbc, openModal: openModal, modal: modal, val: val, ajuda: ajuda, cadeiaValor: cadeiaValor, chip: chip, chipRisco: chipRisco, rota: rota };
})(window);

})(window.DB);
