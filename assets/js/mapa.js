/* mapa.js — Planejamento Estratégico (padrão BSC): perspectivas, temas e objetivos editados direto na imagem.
   Os objetivos são os mesmos "objetivos estratégicos" do módulo Valor Estratégico (vínculo nos dois sentidos). */
(function (w) {
  'use strict';
  var h = E.esc, Mdl = function () { return w.Mdl.apply(null, arguments); };
  var CORES = ['#0b3a73', '#0a6fc2', '#01b2a1', '#0fbeca', '#085aa0', '#12d3a8'];
  var PADRAO = ['Sociedade e clientes', 'Processos internos', 'Aprendizado e recursos'];

  DB.migracao('mapa-001-tabelas', function () {
    DB.db.run("CREATE TABLE IF NOT EXISTS me_mapas (id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT NOT NULL, missao TEXT DEFAULT '', visao TEXT DEFAULT '', criado_em TEXT DEFAULT CURRENT_TIMESTAMP)");
    DB.db.run("CREATE TABLE IF NOT EXISTS me_perspectivas (id INTEGER PRIMARY KEY AUTOINCREMENT, mapa_id INTEGER NOT NULL, nome TEXT NOT NULL, ordem INTEGER DEFAULT 0)");
    DB.db.run("CREATE TABLE IF NOT EXISTS me_temas (id INTEGER PRIMARY KEY AUTOINCREMENT, perspectiva_id INTEGER NOT NULL, nome TEXT NOT NULL, ordem INTEGER DEFAULT 0)");
    DB.db.run("CREATE TABLE IF NOT EXISTS me_objetivos (id INTEGER PRIMARY KEY AUTOINCREMENT, perspectiva_id INTEGER NOT NULL, tema_id INTEGER, oe_id INTEGER NOT NULL, ordem INTEGER DEFAULT 0)");
    DB.db.run("CREATE TABLE IF NOT EXISTS acoes_estrategicas (id INTEGER PRIMARY KEY AUTOINCREMENT, objetivo_id INTEGER NOT NULL, codigo TEXT DEFAULT '', nome TEXT NOT NULL, descricao TEXT DEFAULT '', ordem INTEGER DEFAULT 0, status TEXT DEFAULT 'ativo')");
    DB.db.run("CREATE INDEX IF NOT EXISTS idx_acoes_oe ON acoes_estrategicas(objetivo_id)");
    // iniciativa estratégica = desdobramento da ação; a iniciativa se relaciona a um processo
    DB.db.run("CREATE TABLE IF NOT EXISTS iniciativas_estrategicas (id INTEGER PRIMARY KEY AUTOINCREMENT, acao_id INTEGER NOT NULL, codigo TEXT DEFAULT '', nome TEXT NOT NULL, descricao TEXT DEFAULT '', ordem INTEGER DEFAULT 0)");
    DB.db.run("CREATE INDEX IF NOT EXISTS idx_ini_acao ON iniciativas_estrategicas(acao_id)");
    try { var cp = DB.all('PRAGMA table_info(projetos)').map(function (c) { return c.name; }); if (cp.length && cp.indexOf('iniciativa_id') < 0) DB.db.run('ALTER TABLE projetos ADD COLUMN iniciativa_id INTEGER'); if (cp.length && cp.indexOf('peso_ahp') < 0) DB.db.run('ALTER TABLE projetos ADD COLUMN peso_ahp REAL'); } catch (e) {}
  });
  DB.migracao('mapa-003-periodo-iniciativa', function () {
    try { var ci = DB.all('PRAGMA table_info(iniciativas_estrategicas)').map(function (c) { return c.name; }); if (ci.indexOf('inicio_prev') < 0) DB.db.run("ALTER TABLE iniciativas_estrategicas ADD COLUMN inicio_prev TEXT DEFAULT ''"); if (ci.indexOf('fim_prev') < 0) DB.db.run("ALTER TABLE iniciativas_estrategicas ADD COLUMN fim_prev TEXT DEFAULT ''"); } catch (e) {}
  });
  DB.migracao('mapa-008-iniciativa-processos', function () {
    /* uma iniciativa pode impactar vários processos */
    DB.db.run('CREATE TABLE IF NOT EXISTS iniciativa_processos (id INTEGER PRIMARY KEY AUTOINCREMENT, iniciativa_id INTEGER NOT NULL, processo_id INTEGER NOT NULL, UNIQUE (iniciativa_id, processo_id))');
    try { DB.db.run('INSERT OR IGNORE INTO iniciativa_processos (iniciativa_id, processo_id) SELECT id, processo_id FROM iniciativas_estrategicas WHERE processo_id IS NOT NULL AND processo_id <> 0'); } catch (e) {}
  });
  DB.migracao('mapa-007-iniciativa-processo', function () {
    try {
      var ci = DB.all('PRAGMA table_info(iniciativas_estrategicas)').map(function (c) { return c.name; });
      if (ci.indexOf('processo_id') < 0) DB.db.run('ALTER TABLE iniciativas_estrategicas ADD COLUMN processo_id INTEGER');
    } catch (e) {}
  });
  DB.migracao('mapa-004-acoes-cols', function () {
    try {
      var ca = DB.all('PRAGMA table_info(acoes_estrategicas)').map(function (c) { return c.name; });
      if (ca.indexOf('estrategia_id') < 0) DB.db.run('ALTER TABLE acoes_estrategicas ADD COLUMN estrategia_id INTEGER');
      if (ca.indexOf('periodo') < 0) DB.db.run("ALTER TABLE acoes_estrategicas ADD COLUMN periodo TEXT DEFAULT ''");
      if (ca.indexOf('status') < 0) DB.db.run("ALTER TABLE acoes_estrategicas ADD COLUMN status TEXT DEFAULT 'ativo'");
    } catch (e) {}
  });
  /* Bancos criados pelo mapa antes do módulo de valor tinham objetivo_capacidades sem a meta requerida (causava ERR-0001 no Valor Estratégico). */
  DB.migracao('mapa-006-oc-meta-requerida', function () {
    try { DB.db.run('ALTER TABLE objetivo_capacidades ADD COLUMN meta_requerida REAL DEFAULT 1.0'); } catch (e) { /* já existe */ }
  });
  DB.migracao('mapa-005-ciclos-caps', function () {
    DB.db.run("CREATE TABLE IF NOT EXISTS ciclos_estrategicos (id INTEGER PRIMARY KEY AUTOINCREMENT, mapa_id INTEGER NOT NULL DEFAULT 0, nome TEXT NOT NULL, inicio TEXT DEFAULT '', fim TEXT DEFAULT '', ordem INTEGER DEFAULT 0)");
    DB.db.run("CREATE TABLE IF NOT EXISTS metas_ciclo (id INTEGER PRIMARY KEY AUTOINCREMENT, ciclo_id INTEGER NOT NULL, objetivo_id INTEGER NOT NULL, meta TEXT DEFAULT '', indicador TEXT DEFAULT '')");
    try {
      DB.db.run("CREATE TABLE IF NOT EXISTS objetivo_capacidades (id INTEGER PRIMARY KEY AUTOINCREMENT, objetivo_id INTEGER NOT NULL, capacidade_id INTEGER NOT NULL, wc REAL DEFAULT 0)");
    } catch (e0) {}
    try {
      var cc = DB.all('PRAGMA table_info(ciclos_estrategicos)').map(function (c) { return c.name; });
      if (cc.indexOf('mapa_id') < 0) DB.db.run('ALTER TABLE ciclos_estrategicos ADD COLUMN mapa_id INTEGER DEFAULT 0');
      if (cc.indexOf('ordem') < 0) DB.db.run('ALTER TABLE ciclos_estrategicos ADD COLUMN ordem INTEGER DEFAULT 0');
      if (cc.indexOf('inicio') < 0) DB.db.run("ALTER TABLE ciclos_estrategicos ADD COLUMN inicio TEXT DEFAULT ''");
      if (cc.indexOf('fim') < 0) DB.db.run("ALTER TABLE ciclos_estrategicos ADD COLUMN fim TEXT DEFAULT ''");
      if (cc.indexOf('inicio') < 0) DB.db.run("ALTER TABLE ciclos_estrategicos ADD COLUMN inicio TEXT DEFAULT ''");
      if (cc.indexOf('fim') < 0) DB.db.run("ALTER TABLE ciclos_estrategicos ADD COLUMN fim TEXT DEFAULT ''");
      if (cc.indexOf('ordem') < 0) DB.db.run('ALTER TABLE ciclos_estrategicos ADD COLUMN ordem INTEGER DEFAULT 0');
    } catch (e1) {}
  });
  // Garante mapa_id em projetos (bases antigas) e recria ciclos se necessário
  DB.migracao('mapa-006-mapa-id-safe', function () {
    try {
      var cp = DB.all('PRAGMA table_info(projetos)').map(function (c) { return c.name; });
      if (cp.length && cp.indexOf('mapa_id') < 0) DB.db.run('ALTER TABLE projetos ADD COLUMN mapa_id INTEGER');
      if (cp.length && cp.indexOf('objetivo_id') < 0) DB.db.run('ALTER TABLE projetos ADD COLUMN objetivo_id INTEGER');
      if (cp.length && cp.indexOf('acao_id') < 0) DB.db.run('ALTER TABLE projetos ADD COLUMN acao_id INTEGER');
      if (cp.length && cp.indexOf('iniciativa_id') < 0) DB.db.run('ALTER TABLE projetos ADD COLUMN iniciativa_id INTEGER');
      if (cp.length && cp.indexOf('peso_ahp') < 0) DB.db.run('ALTER TABLE projetos ADD COLUMN peso_ahp REAL');
    } catch (e) {}
    try {
      var cc = DB.all('PRAGMA table_info(ciclos_estrategicos)').map(function (c) { return c.name; });
      if (!cc.length) {
        DB.db.run("CREATE TABLE IF NOT EXISTS ciclos_estrategicos (id INTEGER PRIMARY KEY AUTOINCREMENT, mapa_id INTEGER NOT NULL DEFAULT 0, nome TEXT NOT NULL, inicio TEXT DEFAULT '', fim TEXT DEFAULT '', ordem INTEGER DEFAULT 0)");
      } else if (cc.indexOf('mapa_id') < 0) {
        DB.db.run('ALTER TABLE ciclos_estrategicos ADD COLUMN mapa_id INTEGER DEFAULT 0');
      }
    } catch (e2) {}
    try {
      DB.db.run("CREATE TABLE IF NOT EXISTS metas_ciclo (id INTEGER PRIMARY KEY AUTOINCREMENT, ciclo_id INTEGER NOT NULL, objetivo_id INTEGER NOT NULL, meta TEXT DEFAULT '', indicador TEXT DEFAULT '')");
    } catch (e3) {}
  });
  DB.migracao('mapa-002-planejamento', function () {
    // planejamento: estratégia (nível entre o objetivo e a ação) e período de execução da ação
    DB.db.run("CREATE TABLE IF NOT EXISTS estrategias_oe (id INTEGER PRIMARY KEY AUTOINCREMENT, objetivo_id INTEGER NOT NULL, codigo TEXT DEFAULT '', nome TEXT NOT NULL, descricao TEXT DEFAULT '', ordem INTEGER DEFAULT 0)");
    DB.db.run("CREATE INDEX IF NOT EXISTS idx_est_oe ON estrategias_oe(objetivo_id)");
    try { var ca = DB.all('PRAGMA table_info(acoes_estrategicas)').map(function (c) { return c.name; }); if (ca.indexOf('estrategia_id') < 0) DB.db.run('ALTER TABLE acoes_estrategicas ADD COLUMN estrategia_id INTEGER'); if (ca.indexOf('periodo') < 0) DB.db.run("ALTER TABLE acoes_estrategicas ADD COLUMN periodo TEXT DEFAULT ''"); } catch (e) {}
  });
  DB.migracao('mapa-004-cenario-swot', function () {
    DB.db.run("CREATE TABLE IF NOT EXISTS me_swot (id INTEGER PRIMARY KEY AUTOINCREMENT, mapa_id INTEGER NOT NULL, ciclo_id INTEGER NOT NULL DEFAULT 0, quadrante TEXT NOT NULL, texto TEXT DEFAULT '', ordem INTEGER DEFAULT 0)");
    DB.db.run("CREATE INDEX IF NOT EXISTS idx_me_swot_mapa ON me_swot(mapa_id)");
    DB.db.run("CREATE INDEX IF NOT EXISTS idx_me_swot_ciclo ON me_swot(ciclo_id)");
  });
  DB.migracao('mapa-006-cenario-ciclo', function () {
    try {
      var cs = DB.all('PRAGMA table_info(me_swot)').map(function (c) { return c.name; });
      if (cs.indexOf('ciclo_id') < 0) DB.db.run('ALTER TABLE me_swot ADD COLUMN ciclo_id INTEGER NOT NULL DEFAULT 0');
    } catch (e) {}
    try {
      var cc = DB.all('PRAGMA table_info(ciclos_estrategicos)').map(function (c) { return c.name; });
      if (cc.indexOf('missao') < 0) DB.db.run("ALTER TABLE ciclos_estrategicos ADD COLUMN missao TEXT DEFAULT ''");
      if (cc.indexOf('visao') < 0) DB.db.run("ALTER TABLE ciclos_estrategicos ADD COLUMN visao TEXT DEFAULT ''");
    } catch (e2) {}
  });
  DB.migracao('mapa-005-sem-estrategia', function () {
    try { DB.db.run('UPDATE acoes_estrategicas SET estrategia_id = NULL WHERE estrategia_id IS NOT NULL'); } catch (e) {}
  });


  // ---------- dados ----------
  function mapas() { return DB.all('SELECT * FROM me_mapas ORDER BY id'); }
  function mapaAtual(q) { var id = parseInt(q && q.mapa, 10), m = id && DB.one('SELECT * FROM me_mapas WHERE id = ?', [id]); if (m) { Vig.definirMapa(m.id); return m; } return DB.one('SELECT * FROM me_mapas WHERE id = ?', [Vig.mapaAtivo()]) || DB.one('SELECT * FROM me_mapas ORDER BY id LIMIT 1'); }
  function persps(mid) { return DB.all('SELECT * FROM me_perspectivas WHERE mapa_id = ? ORDER BY ordem, id', [mid]); }
  function temas(pid) { return DB.all('SELECT * FROM me_temas WHERE perspectiva_id = ? ORDER BY ordem, id', [pid]); }
  function objs(pid) {
    return DB.all('SELECT mo.id, mo.perspectiva_id, mo.tema_id, mo.oe_id, mo.ordem, o.codigo, o.nome, o.descricao FROM me_objetivos mo JOIN objetivos_estrategicos o ON o.id = mo.oe_id WHERE mo.perspectiva_id = ? ORDER BY mo.ordem, mo.id', [pid]);
  }
  function limpar() { DB.run('DELETE FROM me_objetivos WHERE oe_id NOT IN (SELECT id FROM objetivos_estrategicos)'); }
  function proxCodigo() { var n = DB.one('SELECT COUNT(*) AS n FROM objetivos_estrategicos').n + 1, c; do { c = 'OE-' + (n < 10 ? '0' : '') + n; n++; } while (DB.one('SELECT id FROM objetivos_estrategicos WHERE lower(codigo) = ?', [c.toLowerCase()])); return c; }
  function nCaps(oe) { return DB.one('SELECT COUNT(*) AS n FROM objetivo_capacidades WHERE objetivo_id = ?', [oe]).n; }
  function acoesDoOe(oe) { try { return DB.all("SELECT * FROM acoes_estrategicas WHERE objetivo_id = ? AND COALESCE(status,'ativo') <> 'inativo' ORDER BY ordem, id", [oe]); } catch (e) { return []; } }
  function nAcoes(oe) { try { return DB.one('SELECT COUNT(*) AS n FROM acoes_estrategicas WHERE objetivo_id = ?', [oe]).n; } catch (e) { return 0; } }
  function reordenar(tab, filtroSql, args, ids) { ids.forEach(function (id, k) { DB.run('UPDATE ' + DB.ident(tab) + ' SET ordem = ? WHERE id = ?', [k + 1, id]); }); }
  function v(d, s) { return d.querySelector(s).value; }
  function fecha(d) { var m = bootstrap.Modal.getInstance(d.closest ? d.closest('.modal') : d); if (m) m.hide(); }

  // ---------- imagem ----------
  var FS = 12;   // fonte base dos objetivos (figura compacta)
  function quebra(t, max, lim) { return w.SvgUtil.quebra(t, max, lim); }
  function tx(x, y, linhas, cor, size, anc, peso) {
    var o = '<text x="' + x + '" y="' + (y - (linhas.length - 1) * size * 0.6) + '" text-anchor="' + (anc || 'middle') + '" font-family="Arial,Helvetica,sans-serif" font-size="' + size + '" fill="' + cor + '" font-weight="' + (peso || 600) + '">';
    linhas.forEach(function (l, i) { o += '<tspan x="' + x + '" dy="' + (i ? size * 1.22 : 0) + '">' + h(l) + '</tspan>'; });
    return o + '</text>';
  }
  function ic(x, y, acao, dica, tipo) {
    var g = tipo === '+' ? '<path d="M-3.5 0H3.5M0-3.5V3.5" stroke="#0a6fc2" stroke-width="1.8" stroke-linecap="round"/>' :
      tipo === 't' ? '<rect x="-4.5" y="-4.5" width="9" height="9" rx="2" fill="none" stroke="#0a6fc2" stroke-width="1.2" stroke-dasharray="2 1.5"/><path d="M-2 0H2M0-2V2" stroke="#0a6fc2" stroke-width="1.3"/>' :
      '<path d="M-4 4L-3.5 1.3L2.2-4.4L4.4-2.2L-1.3 3.5Z" fill="none" stroke="#0a6fc2" stroke-width="1.3" stroke-linejoin="round"/>';
    return '<g class="ic" data-on-click="' + h(acao) + '" transform="translate(' + x + ',' + y + ')"><title>' + h(dica) + '</title><circle r="9" fill="#fff" stroke="#0a6fc2" stroke-width="1.4"/>' + g + '</g>';
  }
  var CORP = ['#0b3a73', '#0a6fc2', '#01877b', '#0a8da6', '#085aa0', '#0a8f78'];   // cores das perspectivas (paleta do sistema, com contraste para texto branco)
  function svgMapa(m, ed) {
    var W = 1460, L = 24, y = 10, o = '', ps = persps(m.id);
    o += '<text x="' + (W / 2) + '" y="' + (y + 16) + '" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="19" font-weight="700" fill="#06183e">' + h(m.nome) + '</text>';
    o += '<rect x="' + (W / 2 - 28) + '" y="' + (y + 24) + '" width="56" height="3" rx="1.5" fill="#01b2a1"/>';
    y += 38;
    ps.forEach(function (p, pi) {
      var cor = CORP[pi % CORP.length], ts = temas(p.id), os = objs(p.id);
      var grupos = ts.map(function (t) { return { t: t, os: os.filter(function (x) { return x.tema_id === t.id; }) }; });
      var soltos = os.filter(function (x) { return !x.tema_id || !ts.some(function (t) { return t.id === x.tema_id; }); });
      if (soltos.length || !grupos.length) grupos.push({ t: null, os: soltos });
      grupos.forEach(function (g) { g.cols = g.os.length >= 2 ? 2 : 1; g.rows = Math.max(1, Math.ceil(g.os.length / g.cols)); });
      var cx = L + 52, cw = W - L - 12 - cx, gap = 10, soma = grupos.reduce(function (a, g) { return a + g.cols; }, 0);
      var util = cw - gap * (grupos.length - 1), BH = 62, BG = 8;
      var gh = Math.max.apply(null, grupos.map(function (g) { return (g.t ? 30 : 6) + g.rows * (BH + BG) + 2; }));
      var TOP = ed ? 28 : 8, ph = Math.max(gh + TOP + 6, 92), x0 = L, w0 = W - 2 * L;
      // a altura da perspectiva cresce até o título caber inteiro em até 2 linhas (texto girado)
      var cap = Math.max(8, Math.floor((ph - 14) / 7.8));
      while (quebra(p.nome, cap, 99).length > 2 && cap < 200) cap++;
      ph = Math.max(ph, Math.ceil(cap * 7.8 + 14));
      o += '<rect x="' + x0 + '" y="' + y + '" width="' + w0 + '" height="' + ph + '" rx="12" fill="' + cor + '" opacity=".08"/><rect x="' + x0 + '" y="' + y + '" width="' + w0 + '" height="' + ph + '" rx="12" fill="none" stroke="' + cor + '" stroke-opacity=".35" stroke-width="1.2"/>';
      o += '<rect x="' + x0 + '" y="' + y + '" width="40" height="' + ph + '" rx="12" fill="' + cor + '"/><rect x="' + (x0 + 24) + '" y="' + y + '" width="16" height="' + ph + '" fill="' + cor + '"/>';
      var ln = quebra(p.nome, Math.max(8, Math.floor((ph - 14) / 7.8)), 99);
      o += '<text transform="translate(' + (x0 + (ln.length > 1 ? 15 : 20)) + ',' + (y + ph / 2) + ') rotate(-90)" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="12.5" font-weight="700" fill="#ffffff">' + ln.map(function (t, k) { return '<tspan x="0" dy="' + (k ? 14 : 0) + '">' + h(t) + '</tspan>'; }).join('') + '</text>';
      if (ed) {
        o += ic(x0 + w0 - 16, y + 14, 'Mapa.persp(' + m.id + ',' + p.id + ')', 'Editar, mover ou excluir a perspectiva "' + p.nome + '"');
        o += ic(x0 + w0 - 40, y + 14, 'Mapa.obj(' + m.id + ',' + p.id + ',0,0)', 'Novo objetivo em "' + p.nome + '"', '+');
        o += ic(x0 + w0 - 64, y + 14, 'Mapa.tema(' + m.id + ',' + p.id + ',0)', 'Novo tema (agrupador) em "' + p.nome + '"', 't');
      }
      var gx = cx;
      grupos.forEach(function (g) {
        var gw = util * g.cols / soma, gy = y + TOP, bw = (gw - 12 - 8 * (g.cols - 1)) / g.cols;
        if (g.t) {
          o += '<rect x="' + gx + '" y="' + gy + '" width="' + gw + '" height="' + (ph - TOP - 8) + '" rx="9" fill="#ffffff" fill-opacity=".7" stroke="' + cor + '" stroke-width="1" stroke-dasharray="4 3"/>' + tx(gx + gw / 2, gy + 16, [g.t.nome], '#06183e', 11.5, 'middle', 700);
          if (ed) { o += ic(gx + gw - 13, gy + 12, 'Mapa.tema(' + m.id + ',' + p.id + ',' + g.t.id + ')', 'Editar o tema "' + g.t.nome + '"'); o += ic(gx + gw - 35, gy + 12, 'Mapa.obj(' + m.id + ',' + p.id + ',' + g.t.id + ',0)', 'Novo objetivo no tema "' + g.t.nome + '"', '+'); }
        }
        var top = gy + (g.t ? 26 : 4);
        if (!g.os.length && ed) o += tx(gx + gw / 2, top + 24, [g.t ? '(sem objetivos)' : '(sem objetivos — use +)'], '#6b7a8c', 10, 'middle', 400);
        g.os.forEach(function (ob, k) {
          var col = k % g.cols, row = Math.floor(k / g.cols), bx = gx + 6 + col * (bw + 8), by = top + row * (BH + BG);
          var nomeLinhas = quebra(ob.nome, Math.max(10, Math.floor((bw - 34) / (FS * 0.56)))).slice(0, 3);
          o += '<rect x="' + (bx + 1) + '" y="' + (by + 2) + '" width="' + bw + '" height="' + BH + '" rx="9" fill="#06183e" opacity=".10"/>';
          o += '<rect x="' + bx + '" y="' + by + '" width="' + bw + '" height="' + BH + '" rx="9" fill="#ffffff" stroke="' + cor + '" stroke-opacity=".45" stroke-width="1"/>';
          o += '<path d="M' + (bx + 9) + ' ' + by + 'H' + (bx + 7) + 'a9 9 0 0 0 -9 9V' + (by + BH - 9) + 'a9 9 0 0 0 9 9H' + (bx + 9) + 'Z" fill="' + cor + '" transform="translate(2 0)"/>';
          o += '<text x="' + (bx + 18) + '" y="' + (by + 15) + '" font-family="Arial,Helvetica,sans-serif" font-size="9.5" font-weight="700" letter-spacing=".6" fill="' + cor + '">' + h(ob.codigo || '') + '</text>';
          o += '<text font-family="Arial,Helvetica,sans-serif" font-size="' + FS + '" font-weight="600" fill="#06183e">' + nomeLinhas.map(function (l, i) { return '<tspan x="' + (bx + 18) + '" y="' + (by + 31 + i * 14.5) + '">' + h(l) + '</tspan>'; }).join('') + '</text>';
          if (ed) o += ic(bx + bw - 11, by + 11, 'Mapa.obj(' + m.id + ',' + p.id + ',' + (ob.tema_id || 0) + ',' + ob.id + ')', 'Editar ou excluir: ' + ob.nome);
        });
        gx += gw + gap;
      });
      y += ph;
      if (pi < ps.length - 1) { o += '<circle cx="' + (W / 2) + '" cy="' + (y + 14) + '" r="11" fill="#01b2a1"/><path d="M' + (W / 2) + ' ' + (y + 20) + 'V' + (y + 9) + 'M' + (W / 2 - 5) + ' ' + (y + 14) + 'L' + (W / 2) + ' ' + (y + 8.5) + 'L' + (W / 2 + 5) + ' ' + (y + 14) + '" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'; y += 28; }
    });
    if (ed) { y += 10; o += ic(W / 2 - 40, y + 4, 'Mapa.persp(' + m.id + ',0)', 'Nova perspectiva', '+') + tx(W / 2 - 24, y + 8, ['Nova perspectiva'], '#0a6fc2', 11, 'start', 600); y += 20; }
    var H = y + 10;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '"><rect width="' + W + '" height="' + H + '" fill="#ffffff"/>' + o + '</svg>';
  }

  // ---------- ações ----------
  function sel(id, opcoes, atual) { return '<select class="form-select" id="' + id + '">' + opcoes.map(function (o) { return '<option value="' + o[0] + '"' + (String(o[0]) === String(atual) ? ' selected' : '') + '>' + h(o[1]) + '</option>'; }).join('') + '</select>'; }
  function volta(mid) { Nav.ir('#/estrategia?mapa=' + mid); }
  function extra(dlg, html, ligacoes) {
    /* html-seguro: extra(): html vem dos chamadores, que usam constantes e h() para dados; ids inteiros */
    var bd = dlg.querySelector('.modal-body'), ex = document.createElement('div'); ex.className = 'd-flex flex-wrap gap-2 mt-3 pt-2 border-top'; ex.innerHTML = html; bd.appendChild(ex);
    Object.keys(ligacoes).forEach(function (s) { Array.prototype.forEach.call(ex.querySelectorAll(s), function (b) { b.onclick = function () { ligacoes[s](b); }; }); });
  }
  var Mapa = w.Mapa = {
    novo: function () {
      Mdl('Novo planejamento estratégico', '<label class="form-label">Nome do mapa *</label><input class="form-control" id="mn" value="' + h('Planejamento Estratégico ' + new Date().getFullYear()) + '"><div class="form-text">Serão criadas as perspectivas padrão, que você pode renomear, reordenar, incluir ou excluir.</div>', function (d) {
        var n = v(d, '#mn').trim(); if (!n) throw new Error('Informe o nome do mapa.');
        var id = DB.tx(function () { DB.run('INSERT INTO me_mapas (nome) VALUES (?)', [n]); var mid = DB.lastId(); PADRAO.forEach(function (p, i) { DB.run('INSERT INTO me_perspectivas (mapa_id,nome,ordem) VALUES (?,?,?)', [mid, p, i + 1]); }); return mid; });
        volta(id);
      }, 'Criar mapa');
    },
    dados: function (mid) {
      var m = DB.one('SELECT * FROM me_mapas WHERE id = ?', [mid]);
      var dlg = Mdl('Dados do mapa', '<label class="form-label">Nome do mapa *</label><input class="form-control" id="mn" value="' + h(m.nome) + '">', function (d) {
        var n = v(d, '#mn').trim(); if (!n) throw new Error('Informe o nome.'); DB.tx(function () { DB.run('UPDATE me_mapas SET nome = ? WHERE id = ?', [n, mid]); }); volta(mid);
      });
      extra(dlg, '<button type="button" class="btn btn-sm btn-outline-danger ms-auto" data-x><i class="bi bi-trash"></i> Excluir este mapa</button>', { '[data-x]': function () {
        if (!confirm('Excluir o mapa "' + m.nome + '" com suas perspectivas e temas? Os objetivos estratégicos continuam no módulo Valor Estratégico.')) return;
        fecha(dlg); DB.tx(function () { persps(mid).forEach(function (p) { DB.run('DELETE FROM me_objetivos WHERE perspectiva_id = ?', [p.id]); DB.run('DELETE FROM me_temas WHERE perspectiva_id = ?', [p.id]); }); DB.run('DELETE FROM me_perspectivas WHERE mapa_id = ?', [mid]); DB.run('DELETE FROM me_mapas WHERE id = ?', [mid]); }); Nav.ir('#/estrategia');
      } });
    },
    persp: function (mid, id) {
      var p = id ? DB.one('SELECT * FROM me_perspectivas WHERE id = ?', [id]) : { nome: '' };
      var dlg = Mdl(id ? 'Editar perspectiva' : 'Nova perspectiva', '<label class="form-label">Nome da perspectiva *</label><input class="form-control" id="pn" value="' + h(p.nome) + '" placeholder="Ex.: Sociedade, Processos internos, Recursos…">', function (d) {
        var n = v(d, '#pn').trim(); if (!n) throw new Error('Informe o nome da perspectiva.');
        DB.tx(function () { if (id) DB.run('UPDATE me_perspectivas SET nome = ? WHERE id = ?', [n, id]); else DB.run('INSERT INTO me_perspectivas (mapa_id,nome,ordem) VALUES (?,?,(SELECT COALESCE(MAX(ordem),0)+1 FROM me_perspectivas WHERE mapa_id = ?))', [mid, n, mid]); });
        volta(mid);
      }, id ? 'Salvar' : 'Adicionar');
      if (!id) return;
      extra(dlg, '<button type="button" class="btn btn-sm btn-outline-secondary" data-mv="-1"><i class="bi bi-arrow-up"></i> Subir</button><button type="button" class="btn btn-sm btn-outline-secondary" data-mv="1"><i class="bi bi-arrow-down"></i> Descer</button><button type="button" class="btn btn-sm btn-outline-danger ms-auto" data-x><i class="bi bi-trash"></i> Excluir</button>', {
        '[data-mv]': function (b) { var l = persps(mid), i = l.findIndex(function (x) { return x.id === id; }), j = i + (+b.getAttribute('data-mv')); if (j < 0 || j >= l.length) return; fecha(dlg); DB.tx(function () { l.splice(j, 0, l.splice(i, 1)[0]); reordenar('me_perspectivas', '', [], l.map(function (x) { return x.id; })); }); volta(mid); },
        '[data-x]': function () {
          var n = DB.one('SELECT COUNT(*) AS n FROM me_objetivos WHERE perspectiva_id = ?', [id]).n;
          if (n) { alert('Esta perspectiva tem ' + n + ' objetivo(s). Mova ou exclua os objetivos antes de excluí-la.'); return; }
          if (!confirm('Excluir a perspectiva "' + p.nome + '"?')) return;
          fecha(dlg); DB.tx(function () { DB.run('DELETE FROM me_temas WHERE perspectiva_id = ?', [id]); DB.run('DELETE FROM me_perspectivas WHERE id = ?', [id]); }); volta(mid);
        } });
    },
    tema: function (mid, pid, id) {
      var t = id ? DB.one('SELECT * FROM me_temas WHERE id = ?', [id]) : { nome: '', perspectiva_id: pid };
      var dlg = Mdl(id ? 'Editar tema' : 'Novo tema', '<div class="mb-2"><label class="form-label">Nome do tema (agrupador) *</label><input class="form-control" id="tn" value="' + h(t.nome) + '" placeholder="Ex.: Gestão de pessoas, Eficiência operacional…"></div><div><label class="form-label">Perspectiva</label>' + sel('tp', persps(mid).map(function (p) { return [p.id, p.nome]; }), t.perspectiva_id) + '</div>', function (d) {
        var n = v(d, '#tn').trim(); if (!n) throw new Error('Informe o nome do tema.'); var np = +v(d, '#tp');
        DB.tx(function () {
          if (id) { DB.run('UPDATE me_temas SET nome = ?, perspectiva_id = ? WHERE id = ?', [n, np, id]); if (np !== t.perspectiva_id) DB.run('UPDATE me_objetivos SET perspectiva_id = ? WHERE tema_id = ?', [np, id]); }
          else DB.run('INSERT INTO me_temas (perspectiva_id,nome,ordem) VALUES (?,?,(SELECT COALESCE(MAX(ordem),0)+1 FROM me_temas WHERE perspectiva_id = ?))', [np, n, np]);
        }); volta(mid);
      }, id ? 'Salvar' : 'Adicionar');
      if (!id) return;
      extra(dlg, '<button type="button" class="btn btn-sm btn-outline-secondary" data-mv="-1"><i class="bi bi-arrow-left"></i> Mover</button><button type="button" class="btn btn-sm btn-outline-secondary" data-mv="1">Mover <i class="bi bi-arrow-right"></i></button><button type="button" class="btn btn-sm btn-outline-danger ms-auto" data-x><i class="bi bi-trash"></i> Excluir tema</button>', {
        '[data-mv]': function (b) { var l = temas(t.perspectiva_id), i = l.findIndex(function (x) { return x.id === id; }), j = i + (+b.getAttribute('data-mv')); if (j < 0 || j >= l.length) return; fecha(dlg); DB.tx(function () { l.splice(j, 0, l.splice(i, 1)[0]); reordenar('me_temas', '', [], l.map(function (x) { return x.id; })); }); volta(mid); },
        '[data-x]': function () { if (!confirm('Excluir o tema "' + t.nome + '"? Os objetivos dele permanecem na perspectiva, sem agrupador.')) return; fecha(dlg); DB.tx(function () { DB.run('UPDATE me_objetivos SET tema_id = NULL WHERE tema_id = ?', [id]); DB.run('DELETE FROM me_temas WHERE id = ?', [id]); }); volta(mid); } });
    },
    /** id = vínculo do mapa; oe = objetivo já existente no Valor (ainda fora do mapa). */
    obj: function (mid, pid, tid, id, oe) {
      var r = id ? DB.one('SELECT mo.*, o.codigo, o.nome, o.descricao FROM me_objetivos mo JOIN objetivos_estrategicos o ON o.id = mo.oe_id WHERE mo.id = ?', [id])
        : (oe ? (function () { var o = DB.one('SELECT * FROM objetivos_estrategicos WHERE id = ?', [oe]); return { perspectiva_id: pid, tema_id: tid || null, oe_id: oe, codigo: o.codigo, nome: o.nome, descricao: o.descricao || '' }; })()
          : { perspectiva_id: pid, tema_id: tid || null, oe_id: 0, codigo: proxCodigo(), nome: '', descricao: '' });
      var ps = persps(mid), pAtual = r.perspectiva_id || pid;
      function opTemas(p, atual) { return '<option value="">— sem tema —</option>' + temas(p).map(function (t) { return '<option value="' + h(t.id) + '"' + (String(t.id) === String(atual) ? ' selected' : '') + '>' + h(t.nome) + '</option>'; }).join(''); }
      var acoesHtml = '<div class="form-text mt-2">As <b>ações estratégicas</b>, as <b>iniciativas</b> e o <b>processo</b> vinculado a cada iniciativa são preenchidos no botão <b>Desdobramento estratégico</b> (tabela de desdobramento do mapa).</div>';
      var dlg = Mdl(id ? 'Editar objetivo estratégico' : 'Novo objetivo estratégico',
        '<div class="mb-2"><label class="form-label">Objetivo estratégico *</label><textarea class="form-control" id="on" rows="2" placeholder="Ex.: Assegurar um atendimento ágil e confiável ao cidadão">' + h(r.nome) + '</textarea></div>' +
        '<div class="row g-2 mb-2"><div class="col-4"><label class="form-label">Código</label><input class="form-control" id="oc" maxlength="20" value="' + h(r.codigo) + '"></div><div class="col-8"><label class="form-label">Perspectiva</label>' + sel('op', ps.map(function (p) { return [p.id, p.nome]; }), pAtual) + '</div></div>' +
        '<div class="mb-2"><label class="form-label">Tema (agrupador, opcional)</label><select class="form-select" id="ot">' + opTemas(pAtual, r.tema_id) + '</select></div>' +
        '<div><label class="form-label">Descrição (opcional)</label><textarea class="form-control" id="od" rows="2">' + h(r.descricao || '') + '</textarea></div>' +
        '<div class="form-text mt-2">Este objetivo fica disponível, com o mesmo código, na lista de escolha do módulo <b>Valor Estratégico</b> (nova capacidade).</div>' + acoesHtml,
        function (d) {
          var nome = v(d, '#on').trim(), cod = v(d, '#oc').trim(), np = +v(d, '#op'), nt = v(d, '#ot') ? +v(d, '#ot') : null, desc = v(d, '#od').trim();
          if (!nome) throw new Error('Informe o objetivo estratégico.'); if (!cod) throw new Error('Informe o código.');
          if (DB.one('SELECT id FROM objetivos_estrategicos WHERE lower(codigo) = ? AND id <> ?', [cod.toLowerCase(), r.oe_id || 0])) throw new Error('Já existe um objetivo com esse código.');
          DB.tx(function () {
            var oeId = r.oe_id;
            if (oeId) DB.run('UPDATE objetivos_estrategicos SET codigo=?, nome=?, descricao=? WHERE id=?', [cod, nome, desc, oeId]);
            else { DB.run("INSERT INTO objetivos_estrategicos (codigo,nome,descricao,status) VALUES (?,?,?,'ativo')", [cod, nome, desc]); oeId = DB.lastId(); }
            if (id) DB.run('UPDATE me_objetivos SET perspectiva_id=?, tema_id=? WHERE id=?', [np, nt, id]);
            else DB.run('INSERT INTO me_objetivos (perspectiva_id,tema_id,oe_id,ordem) VALUES (?,?,?,(SELECT COALESCE(MAX(ordem),0)+1 FROM me_objetivos WHERE perspectiva_id = ?))', [np, nt, oeId, np]);
          });
          volta(mid);
        }, id ? 'Salvar' : 'Adicionar');
      try { dlg.querySelector('.modal-dialog').classList.add('modal-lg'); } catch (e) {}
      dlg.querySelector('#op').addEventListener('change', function () { dlg.querySelector('#ot').innerHTML = opTemas(+this.value, ''); });
      if (!id) return;
      var n = nCaps(r.oe_id);
      extra(dlg, '<a class="btn btn-sm btn-outline-secondary" href="#/valor/objetivo?id=' + (+r.oe_id) + '" data-bs-dismiss="modal"><i class="bi bi-bullseye"></i> ' + n + ' capacidade(s) no Valor Estratégico</a><button type="button" class="btn btn-sm btn-outline-secondary" data-mv="-1"><i class="bi bi-arrow-left"></i> Mover</button><button type="button" class="btn btn-sm btn-outline-secondary" data-mv="1">Mover <i class="bi bi-arrow-right"></i></button><button type="button" class="btn btn-sm btn-outline-danger ms-auto" data-x><i class="bi bi-trash"></i> Excluir</button>', {
        '[data-mv]': function (b) {
          var l = objs(r.perspectiva_id).filter(function (x) { return (x.tema_id || null) === (r.tema_id || null); }), i = l.findIndex(function (x) { return x.id === id; }), j = i + (+b.getAttribute('data-mv')); if (j < 0 || j >= l.length) return;
          fecha(dlg); DB.tx(function () { var all = objs(r.perspectiva_id), a = all.findIndex(function (x) { return x.id === l[i].id; }), c = all.findIndex(function (x) { return x.id === l[j].id; }); all.splice(c, 0, all.splice(a, 1)[0]); reordenar('me_objetivos', '', [], all.map(function (x) { return x.id; })); }); volta(mid);
        },
        '[data-x]': function () {
          if (n) { alert('Este objetivo tem ' + n + ' capacidade(s) no módulo Valor Estratégico. Reatribua ou exclua essas capacidades antes de excluí-lo.'); return; }
          if (!confirm('Excluir o objetivo estratégico "' + r.nome + '"? Ele também sai do módulo Valor Estratégico.')) return;
          fecha(dlg); DB.tx(function () {
            try { semVinculo('objetivo_id', r.oe_id); DB.run('DELETE FROM iniciativas_estrategicas WHERE acao_id IN (SELECT id FROM acoes_estrategicas WHERE objetivo_id = ?)', [r.oe_id]); limpaIndsOrfaos(); limpaIniProc(); DB.run('DELETE FROM acoes_estrategicas WHERE objetivo_id = ?', [r.oe_id]); } catch (e) {}
            DB.run('DELETE FROM me_objetivos WHERE id = ?', [id]);
            DB.run('DELETE FROM objetivos_estrategicos WHERE id = ?', [r.oe_id]);
          }); volta(mid);
        } });
    },
    svgDe: function (id) { var m = DB.one('SELECT * FROM me_mapas WHERE id = ?', [id]); return m ? svgMapa(m, false) : ''; },
    svg: function (id, fmt) {
      var m = DB.one('SELECT * FROM me_mapas WHERE id = ?', [id]), s = svgMapa(m, false), n = 'mapa-estrategico-' + String(m.nome).replace(/[^A-Za-z0-9_-]+/g, '_');
      if (fmt === 'png') w.SvgUtil.png(s, n + '.png'); else Mapris.baixar(n + '.svg', s, 'image/svg+xml');
    },
    /* Desdobramento por card de objetivo: o clique no card abre a tabela daquele objetivo. */
    oeAbrir: function (id) {
      var p = document.getElementById('pe-oe-' + id), c = document.getElementById('pe-cards'); if (!p || !c) return;
      Array.prototype.forEach.call(document.querySelectorAll('.pe-oe-painel'), function (x) { x.style.display = 'none'; });
      p.style.display = 'block'; c.style.display = 'none'; window.__peOE = id; try { p.scrollIntoView({ block: 'start' }); } catch (e) { /* sem rolagem */ }
    },
    oeFechar: function () {
      Array.prototype.forEach.call(document.querySelectorAll('.pe-oe-painel'), function (x) { x.style.display = 'none'; });
      var c = document.getElementById('pe-cards'); if (c) c.style.display = ''; window.__peOE = null;
    },
    imprimir: function () { document.body.classList.add('imp-cva'); window.print(); setTimeout(function () { document.body.classList.remove('imp-cva'); }, 500); },
    /** Lista de escolha do módulo Valor Estratégico: objetivos do mapa, agrupados por perspectiva. */
    objetivosParaEscolha: function () {
      var res = [];
      DB.all('SELECT p.nome AS pn, mm.nome AS mn, o.codigo, o.nome FROM me_objetivos mo JOIN me_perspectivas p ON p.id = mo.perspectiva_id JOIN me_mapas mm ON mm.id = p.mapa_id JOIN objetivos_estrategicos o ON o.id = mo.oe_id ORDER BY p.mapa_id, p.ordem, mo.ordem').forEach(function (x) { res.push({ grupo: (DB.one('SELECT COUNT(*) AS n FROM me_mapas').n > 1 ? x.mn + ' › ' : '') + x.pn, codigo: x.codigo, nome: x.nome }); });
      DB.all("SELECT codigo, nome FROM objetivos_estrategicos WHERE status = 'ativo' AND id NOT IN (SELECT oe_id FROM me_objetivos) ORDER BY codigo").forEach(function (x) { res.push({ grupo: 'Fora do planejamento estratégico', codigo: x.codigo, nome: x.nome }); });
      return res;
    },
    resumo: function () { var m = mapaAtual({}); return m ? { nome: m.nome, objetivos: DB.one('SELECT COUNT(*) AS n FROM me_objetivos WHERE perspectiva_id IN (SELECT id FROM me_perspectivas WHERE mapa_id = ?)', [m.id]).n } : null; }
  };

  // ---------- tabela de ações e iniciativas estratégicas (objetivo → ação → iniciativa → projetos) ----------
  var SIT = { critico: ['#c62828', '#ffffff', 'Crítico'], atencao: ['#f2c200', '#3b2f00', 'Atenção'], ok: ['#2e7d32', '#ffffff', 'Em conformidade'], nd: ['#94a3b8', '#ffffff', 'Sem dados'] };
  var SIT_PESO = { critico: 3, atencao: 2, ok: 1 };
  var COR_ST = { 'Concluído': '#2e7d32', 'Em andamento': '#0a6fc2', 'Planejado': '#64748b', 'Suspenso': '#f2c200', 'Cancelado': '#6b7280' };
  function q1(sql, args) { try { return DB.all(sql, args); } catch (e) { return []; } }
  /** Processos impactados pela iniciativa estratégica (vários; a iniciativa não cria indicadores). */
  function projsDaIni(iid) {
    /* processos impactados pela iniciativa (vários); mantém o formato das linhas da tabela */
    return q1('SELECT p.id, p.nome, p.status FROM iniciativa_processos ip JOIN processos p ON p.id = ip.processo_id WHERE ip.iniciativa_id = ? ORDER BY p.nome COLLATE NOCASE', [iid]).map(function (p) {
      return { id: p.id, nome: p.nome, status: p.status || 'Ativo', sit: null, progresso: null, acao: '', tipo: 'processo' };
    });
  }
  function projsSemIni() { return []; }
  function projsSemAcao() { return []; }
  function resumoIni(projs) {
    return { sit: projs.length ? 'ok' : 'nd', media: 0, n: projs.length, pond: false };
  }
  function oeNum(ob, i) { var mm = /(\d+)/.exec(ob.codigo || ''); return mm ? String(parseInt(mm[1], 10)) : String(i + 1); }
  function blocoDe(a) {
    var linhas = q1('SELECT * FROM iniciativas_estrategicas WHERE acao_id = ? ORDER BY ordem, id', [a.id]).map(function (i) { var ps = projsDaIni(i.id); return { ini: i, projs: ps, res: resumoIni(ps) }; });
    return { acao: a, linhas: linhas.length ? linhas : [{ ini: null, projs: [], vazia: true }] };
  }
  /** Planejamento: perspectiva → objetivo (OE) → estratégia → ação → iniciativa → processo. */
  function dadosTabela(m) {
    var seq = 0;
    return persps(m.id).map(function (p) {
      var ts = temas(p.id), os = objs(p.id), ordem = [];
      ts.forEach(function (t) { os.forEach(function (x) { if (x.tema_id === t.id) ordem.push(x); }); });
      os.forEach(function (x) { if (!x.tema_id || !ts.some(function (t) { return t.id === x.tema_id; })) ordem.push(x); });
      return { persp: p, objetivos: ordem.map(function (ob) {
        seq++;
        var ests = q1('SELECT * FROM estrategias_oe WHERE objetivo_id = ? ORDER BY ordem, id', [ob.oe_id]), acs = acoesDoOe(ob.oe_id);
        var grupos = ests.map(function (e) { return { est: e, blocos: acs.filter(function (a) { return +a.estrategia_id === +e.id; }).map(blocoDe) }; });
        var sem = acs.filter(function (a) { return !ests.some(function (e) { return +e.id === +a.estrategia_id; }); }).map(blocoDe);
        var sa = projsSemAcao(ob.oe_id); if (sa.length) sem.push({ acao: null, linhas: [{ ini: null, projs: sa, res: resumoIni(sa), rotulo: '(projetos sem ação vinculada)' }] });
        if (sem.length) grupos.push({ est: null, blocos: sem });
        return { obj: ob, num: oeNum(ob, seq - 1), grupos: grupos };
      }) };
    });
  }
  function nomeProj(p) { return (p.codigo ? p.codigo + ' — ' : '') + p.nome; }
  function pct(p) { return Math.round(+p.progresso || 0) + '%'; }
  function selo(t, c, extra) { return '<span class="ag-b" style="background:' + c[0] + ';color:' + c[1] + ';margin-left:0;margin-right:5px"' + (extra || '') + '>' + h(t) + '</span>'; }
  /** Botão redondo no padrão do planejamento estratégico (+ adicionar / lápis editar-mover-excluir). */
  function bIc(tipo, dica, acao, rotulo) {
    return '<span class="mp-bt no-print"><button type="button" class="mp-ic" title="' + h(dica) + '" aria-label="' + h(dica) + '" data-on-click="' + h(acao) + '"><i class="bi ' + (tipo === '+' ? 'bi-plus-lg' : 'bi-pencil') + '"></i></button>' + (rotulo ? '<a href="javascript:void(0)" class="mp-rot" data-on-click="' + h(acao) + '">' + h(rotulo) + '</a>' : '') + '</span>';
  }
  function codTxt(c) { return c ? '<b class="pe-cod">' + h(c) + '</b> ' : ''; }

  function htmlTabela(q) {
    var m = mapaAtual(q); if (!m) return '<div class="pagina"><div class="cartao"><div class="vazio">Nenhum planejamento estratégico criado.</div></div></div>';
    var D = dadosTabela(m), nO = 0, nE = 0, nA = 0, nI = 0, nP = 0;
    D.forEach(function (g) { g.objetivos.forEach(function (o) { nO++; o.grupos.forEach(function (gr) { if (gr.est) nE++; gr.blocos.forEach(function (b) { if (b.acao) nA++; b.linhas.forEach(function (l) { if (l.ini) nI++; nP += l.projs.length; }); }); }); }); });
    var o = '<div class="pagina cva-host">' + (window.RelCfg ? '<div class="rc-so-print">' + RelCfg.cabecalhoHtml() + '</div>' : '') + '<div class="d-flex flex-wrap align-items-center mb-2 no-print"><h1 class="h4 mb-0 me-auto"><i class="bi bi-table"></i> Desdobramento estratégico</h1>' +
      '<button class="btn btn-sm btn-outline-danger" style="margin-right:6px" data-on-click="Mapa.tabelaPdf(' + m.id + ')"><i class="bi bi-filetype-pdf"></i> PDF</button>' +
      '<button class="btn btn-sm btn-outline-secondary" data-on-click="Mapa.imprimir()"><i class="bi bi-printer"></i> Imprimir</button></div>' +
      abasPlanejamento(m.id, 'desdob') +
      '<div class="cartao"><h2><span class="me-auto"><i class="bi bi-diagram-2"></i> ' + h(m.nome) + '</span><span class="small fw-normal text-muted">' + nO + ' objetivo(s) · ' +  + nA + ' ação(ões) · ' + nI + ' iniciativa(s) · ' + nP + ' processo(s) impactado(s)</span></h2><div class="corpo">' +
      '<ul class="nav nav-tabs no-print mb-3" id="peTabs"><li class="nav-item"><a class="nav-link active" href="#pe-desdob" data-bs-toggle="tab">Desdobramento</a></li><li class="nav-item"><a class="nav-link" href="#pe-ciclos" data-bs-toggle="tab">Ciclos e metas</a></li><li class="nav-item"><a class="nav-link" href="#pe-caps" data-bs-toggle="tab">Capacidades</a></li></ul>' +
      '<div class="tab-content"><div class="tab-pane fade show active" id="pe-desdob">' +
      '<p class="ajuda no-print">Desdobramento: <b>OE → ação → iniciativa → processos impactados</b>. Clique no card de um objetivo para abrir a tabela dele e use <b>+</b> em cada coluna. Cada iniciativa estratégica pode impactar um ou mais <b>processos</b> da organização; só os indicadores dos <b>processos impactados</b> podem compor as dimensões do Valor Estratégico.</p>' +
      '<div class="ag-leg mb-2 no-print"><span style="margin-right:6px"><b>Situação:</b></span>' + ['ok', 'atencao', 'critico', 'nd'].map(function (k) { return selo(SIT[k][2], SIT[k]); }).join('') + '</div>';
    if (!nO) return o + '<div class="vazio">O mapa ainda não tem objetivos estratégicos.</div></div></div></div>';
    var ORD_SIT = { critico: 3, atencao: 2, ok: 1, nd: 0 };
    o += '<div id="pe-cards" class="pe-cards no-print">';
    D.forEach(function (g) {
      if (!g.objetivos.length) return;
      o += '<h3 class="pe-persp">' + h(g.persp.nome || '') + '</h3><div class="pe-grade">';
      g.objetivos.forEach(function (ob) {
        var cE = 0, cA = 0, cI = 0, cP = 0, pior = 'nd';
        ob.grupos.forEach(function (gr) { if (gr.est) cE++; gr.blocos.forEach(function (b) { if (b.acao) cA++; b.linhas.forEach(function (l) { if (l.ini) cI++; cP += l.projs.length; var k = l.res ? l.res.sit : 'nd'; if ((ORD_SIT[k] || 0) > (ORD_SIT[pior] || 0)) pior = k; }); }); });
        /* situação do card: pior entre progresso dos projetos e ICV/indicadores do Valor Estratégico */
        try {
          if (w.MET && MET.icvObjetivo) {
            var icvR = MET.icvObjetivo(ob.obj.oe_id);
            var stV = icvR && icvR.status ? icvR.status : 'nd';
            if (stV === 'sem-dados') stV = 'nd';
            if ((ORD_SIT[stV] || 0) > (ORD_SIT[pior] || 0)) pior = stV;
          }
        } catch (eSt) {}
        var sc = SIT[pior] || SIT.nd;
        o += '<button type="button" class="pe-card" style="border-top-color:' + sc[0] + '" data-on-click="Mapa.oeAbrir(' + ob.obj.oe_id + ')" title="Abrir o desdobramento deste objetivo">' +
          '<span class="pe-card-oe">OE ' + h(ob.num) + '</span><span class="pe-card-nome">' + h(ob.obj.nome) + '</span>' +
          '<span class="pe-card-n"><b>' + cA + '</b> ação(ões) · <b>' + cI + '</b> iniciativa(s) · <b>' + cP + '</b> processo(s) impactado(s)</span>' +
          '<span class="pe-card-sit">' + selo(sc[2], sc) + '</span></button>';
      });
      o += '</div>';
    });
    o += '</div>';
    D.forEach(function (g) {
      g.objetivos.forEach(function (ob) {
        o += '<div class="pe-oe-painel" id="pe-oe-' + ob.obj.oe_id + '" style="display:none"><div class="no-print mb-2"><button type="button" class="btn btn-sm btn-outline-secondary" data-on-click="Mapa.oeFechar()"><i class="bi bi-arrow-left"></i> Voltar aos objetivos</button></div><div class="table-responsive pe-bloco"><table class="pe-tab pe-tab-ve"><thead><tr class="pe-oee"><th colspan="4"><span class="pe-oee-t">OE ' + h(ob.num) + ' - ' + h(String(ob.obj.nome).toUpperCase()) + '</span></th></tr>' +
          '<tr class="pe-cab"><th style="width:25%"><span class="pe-ct">Ação Estratégica</span>' + bIc('+', 'Nova ação estratégica em OE ' + ob.num, 'Mapa.acao(' + m.id + ',' + ob.obj.oe_id + ',0,0)') + '</th><th><span class="pe-ct">Iniciativa Estratégica</span>' + bIc('+', 'Nova iniciativa estratégica em OE ' + ob.num, 'Mapa.ini(' + m.id + ',0,0,' + ob.obj.oe_id + ')') + '</th><th style="width:14%"><span class="pe-ct">Período de Execução</span>' + bIc('+', 'Informar a previsão de início e de fim de uma iniciativa de OE ' + ob.num, 'Mapa.per(' + m.id + ',0,' + ob.obj.oe_id + ')') + '</th><th style="width:28%"><span class="pe-ct">Processos impactados</span> ' + bIc('+', 'Indicar processos impactados em OE ' + ob.num, 'Mapa.procIni(0,' + ob.obj.oe_id + ',' + m.id + ')') + '</th></tr></thead><tbody>';
        var todosBlocos = [];
        ob.grupos.forEach(function (gr) { gr.blocos.forEach(function (b) { todosBlocos.push(b); }); });
        if (!todosBlocos.length) o += '<tr><td colspan="4" class="met-vazio">Nenhuma ação estratégica — use o “+” da coluna Ação Estratégica para iniciar o desdobramento.</td></tr>';
        todosBlocos.forEach(function (b) {
          b.linhas.forEach(function (l, i) {
            o += '<tr>';
            if (i === 0) {
              o += '<td class="pe-acao" rowspan="' + b.linhas.length + '">' + (b.acao ? codTxt(b.acao.codigo) + '<div>' + h(b.acao.nome) + '</div><div class="pe-bt">' + bIc('e', 'Editar, mover ou excluir a ação', 'Mapa.acao(' + m.id + ',' + ob.obj.oe_id + ',' + b.acao.id + ')') + '</div>' : '<span class="met-vazio">(sem ação)</span>') + '</td>';
            }
            o += '<td>';
            if (l.ini) {
              o += codTxt(l.ini.codigo) + h(l.ini.nome) + ' ' + bIc('e', 'Editar, mover ou excluir a iniciativa', 'Mapa.ini(' + m.id + ',' + (b.acao ? b.acao.id : 0) + ',' + l.ini.id + ')');
            } else if (l.vazia) o += '<span class="met-vazio">Nenhuma iniciativa — use o “+” da coluna Iniciativa Estratégica.</span>';
            else o += '<span class="met-vazio">' + h(l.rotulo || '') + '</span>';
            o += '</td>';
            o += '<td class="pe-per">' + (l.ini ? (perTxt(l.ini) ? perTxt(l.ini) + ' ' : '<span class="met-vazio">—</span> ') + bIc('e', 'Informar ou editar a previsão de início e fim', 'Mapa.per(' + m.id + ',' + l.ini.id + ',' + ob.obj.oe_id + ')') : '<span class="met-vazio">—</span>') + '</td>';
            o += '<td>';
            if (!l.projs.length) o += '<span class="met-vazio">' + (l.ini ? 'Nenhum processo impactado' : '—') + '</span>';
            l.projs.forEach(function (p) {
              o += '<div class="met-ini"><a href="#/folha?id=' + p.id + '"><i class="bi bi-diagram-3"></i> ' + h(p.nome) + '</a>' +
                (p.status ? '<small class="text-muted" style="margin-left:6px">' + h(p.status) + '</small>' : '') + '</div>';
            });
            if (l.ini) o += bIc(l.projs.length ? 'e' : '+', l.projs.length ? 'Alterar ou remover os processos impactados' : 'Indicar os processos impactados por esta iniciativa', 'Mapa.procIni(' + l.ini.id + ')');
            o += '</td></tr>';
          });
        });
        o += '</tbody></table></div></div>';
      });
    });
    setTimeout(function () { if (window.__peOE) Mapa.oeAbrir(window.__peOE); }, 30);
    o += '</div>'; /* fim pe-desdob */
    try { o += abasCiclosCaps(m); } catch (eAbas) { o += '<div class="tab-pane fade" id="pe-ciclos"><div class="vazio">Ciclos indisponíveis nesta base.</div></div><div class="tab-pane fade" id="pe-caps"><div class="vazio">Capacidades indisponíveis nesta base.</div></div>'; console.warn(eAbas); }
    o += '</div></div></div></div>'; /* tab-content + cartao */
    if (q && (q.aba === 'caps' || q.aba === 'ciclos')) {
      setTimeout(function () {
        try {
          var id = q.aba === 'ciclos' ? 'pe-ciclos' : 'pe-caps';
          var tab = document.querySelector('a[href="#' + id + '"]');
          if (tab && window.bootstrap && bootstrap.Tab) new bootstrap.Tab(tab).show();
          else if (tab) tab.click();
        } catch (eT) {}
      }, 50);
    }
    return o;
  }


  w.MapaGarantirCiclos = function () { ensureCiclosSchema(); };
  function ensureCiclosSchema() {
    try {
      DB.db.run("CREATE TABLE IF NOT EXISTS ciclos_estrategicos (id INTEGER PRIMARY KEY AUTOINCREMENT, mapa_id INTEGER NOT NULL DEFAULT 0, codigo TEXT DEFAULT '', nome TEXT NOT NULL DEFAULT '', inicio TEXT DEFAULT '', fim TEXT DEFAULT '', data_inicio TEXT DEFAULT '', data_fim TEXT DEFAULT '', ordem INTEGER DEFAULT 0)");
    } catch (e0) {}
    try {
      var cc = DB.all('PRAGMA table_info(ciclos_estrategicos)').map(function (c) { return c.name; });
      /* sql-seguro: defSql é sempre um literal fixo de definição de coluna (chamadas abaixo), nunca dado do usuário */
      function addCol(n, defSql) { if (cc.indexOf(n) < 0) { try { DB.db.run('ALTER TABLE ciclos_estrategicos ADD COLUMN ' + defSql); cc.push(n); } catch (eA) {} } }
      addCol('mapa_id', 'mapa_id INTEGER DEFAULT 0');
      addCol('codigo', "codigo TEXT DEFAULT ''");
      addCol('nome', "nome TEXT DEFAULT ''");
      addCol('inicio', "inicio TEXT DEFAULT ''");
      addCol('fim', "fim TEXT DEFAULT ''");
      addCol('data_inicio', "data_inicio TEXT DEFAULT ''");
      addCol('data_fim', "data_fim TEXT DEFAULT ''");
      addCol('ordem', 'ordem INTEGER DEFAULT 0');
      addCol('status', "status TEXT DEFAULT 'vigente'");
      addCol('observacoes', 'observacoes TEXT');
      // preenche NOT NULL legados
      try { DB.db.run("UPDATE ciclos_estrategicos SET codigo = COALESCE(NULLIF(codigo,''), 'CIC-' || id) WHERE codigo IS NULL OR codigo = ''"); } catch (eU) {}
      try { DB.db.run("UPDATE ciclos_estrategicos SET data_inicio = COALESCE(NULLIF(data_inicio,''), NULLIF(inicio,''), '') WHERE data_inicio IS NULL"); } catch (eU2) {}
      try { DB.db.run("UPDATE ciclos_estrategicos SET data_fim = COALESCE(NULLIF(data_fim,''), NULLIF(fim,''), '') WHERE data_fim IS NULL"); } catch (eU3) {}
      try { DB.db.run("UPDATE ciclos_estrategicos SET inicio = COALESCE(NULLIF(inicio,''), NULLIF(data_inicio,''), '') WHERE inicio IS NULL"); } catch (eU4) {}
      try { DB.db.run("UPDATE ciclos_estrategicos SET fim = COALESCE(NULLIF(fim,''), NULLIF(data_fim,''), '') WHERE fim IS NULL"); } catch (eU5) {}
    } catch (e1) {}
    try {
      DB.db.run("CREATE TABLE IF NOT EXISTS metas_ciclo (id INTEGER PRIMARY KEY AUTOINCREMENT, ciclo_id INTEGER NOT NULL, objetivo_id INTEGER NOT NULL, meta TEXT DEFAULT '', indicador TEXT DEFAULT '')");
    } catch (e2) {}
  }
  /** Converte entrada de data para dd/mm/aaaa (aceita aaaa, aaaa-mm-dd, dd/mm/aaaa). */
  function normDataCiclo(s) {
    s = String(s || '').trim();
    if (!s) return '';
    var m;
    if ((m = /^(\d{4})$/.exec(s))) return '01/01/' + m[1];
    if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s))) return m[3] + '/' + m[2] + '/' + m[1];
    if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s))) {
      var d = ('0' + m[1]).slice(-2), mo = ('0' + m[2]).slice(-2);
      return d + '/' + mo + '/' + m[3];
    }
    if ((m = /^(\d{1,2})-(\d{1,2})-(\d{4})$/.exec(s))) {
      return ('0' + m[1]).slice(-2) + '/' + ('0' + m[2]).slice(-2) + '/' + m[3];
    }
    return s;
  }
  function colsCiclo() {
    try { return DB.all('PRAGMA table_info(ciclos_estrategicos)').map(function (c) { return c.name; }); } catch (e) { return []; }
  }


  function abasCiclosCaps(m) {
    var oes = [], ciclos = [];
    try {
      oes = DB.all('SELECT DISTINCT o.id, o.codigo, o.nome FROM objetivos_estrategicos o JOIN me_objetivos mo ON mo.oe_id = o.id WHERE mo.perspectiva_id IN (SELECT id FROM me_perspectivas WHERE mapa_id=?) ORDER BY o.codigo, o.nome', [m.id]) || [];
    } catch (eOe) { oes = []; }
    try {
      ensureCiclosSchema();
      try {
        ciclos = DB.all('SELECT * FROM ciclos_estrategicos WHERE mapa_id=? ORDER BY ordem, id', [m.id]) || [];
      } catch (eOrd) {
        ciclos = DB.all('SELECT * FROM ciclos_estrategicos WHERE mapa_id=? ORDER BY id', [m.id]) || [];
      }
    } catch (eCi) { ciclos = []; }
    var o = '<div class="tab-pane fade" id="pe-ciclos"><div class="d-flex align-items-center mb-2"><h3 class="h6 mb-0 me-auto">Ciclos estratégicos e metas por objetivo</h3>' +
      '<button type="button" class="btn btn-sm btn-success" data-on-click="Mapa.ciclo(' + m.id + ',0)"><i class="bi bi-plus-lg"></i> Ciclo</button></div>';
    if (!ciclos.length) o += '<div class="vazio">Nenhum ciclo cadastrado. Crie um ciclo (ex.: 2024–2027) e defina metas por OE.</div>';
    ciclos.forEach(function (c) {
      o += '<div class="cartao mb-2"><h2 class="h6"><span class="me-auto">' + h(c.nome) + ((c.data_inicio || c.inicio || c.data_fim || c.fim) ? ' <small class="text-muted">(' + h(c.data_inicio || c.inicio || '…') + ' a ' + h(c.data_fim || c.fim || '…') + ')</small>' : '') + '</span>' +
        '<button type="button" class="btn btn-sm btn-outline-secondary" data-on-click="Mapa.ciclo(' + m.id + ',' + c.id + ')"><i class="bi bi-pencil"></i></button></h2><div class="corpo"><table class="table table-sm"><thead><tr><th>Objetivo estratégico</th><th>Meta no ciclo</th><th>Indicador de referência</th></tr></thead><tbody>';
      oes.forEach(function (oe) {
        var mt = DB.one('SELECT * FROM metas_ciclo WHERE ciclo_id=? AND objetivo_id=?', [c.id, oe.id]) || { meta: '', indicador: '' };
        o += '<tr><td>' + h((oe.codigo ? oe.codigo + ' — ' : '') + oe.nome) + '</td><td><input class="form-control form-control-sm" value="' + h(mt.meta) + '" data-on-change="Mapa.metaSalvar(' + c.id + ',' + oe.id + ',this.value,null)"></td>' +
          '<td><input class="form-control form-control-sm" value="' + h(mt.indicador) + '" data-on-change="Mapa.metaSalvar(' + c.id + ',' + oe.id + ',null,this.value)"></td></tr>';
      });
      o += '</tbody></table></div></div>';
    });
    o += '</div>';
    // Capacidades
    o += '<div class="tab-pane fade" id="pe-caps"><div class="d-flex align-items-center mb-2"><h3 class="h6 mb-0 me-auto">Capacidades requeridas por objetivo estratégico</h3></div>' +
      '<p class="ajuda">Informe o <b>nome da capacidade</b> (texto livre). Ao adicionar, a capacidade é criada e vinculada ao OE e já fica disponível no módulo <b>Valor Estratégico</b>.</p>';
    oes.forEach(function (oe) {
      var caps = [];
      try {
        caps = DB.all('SELECT c.id, c.codigo, c.nome FROM capacidades c JOIN objetivo_capacidades oc ON oc.capacidade_id=c.id WHERE oc.objetivo_id=? ORDER BY c.codigo, c.nome', [oe.id]) || [];
      } catch (eCap) { caps = []; }
      o += '<div class="cartao mb-2"><h2 class="h6">' + h((oe.codigo ? oe.codigo + ' — ' : '') + oe.nome) + '</h2><div class="corpo">';
      if (caps.length) {
        o += '<ul class="mb-2">' + caps.map(function (c) {
          return '<li>' + h((c.codigo ? c.codigo + ' — ' : '') + c.nome) +
            ' <button type="button" class="btn btn-sm btn-outline-danger py-0" data-on-click="Mapa.capDesv(' + oe.id + ',' + c.id + ')">×</button></li>';
        }).join('') + '</ul>';
      } else o += '<div class="text-muted small mb-2">Nenhuma capacidade vinculada.</div>';
      o += '<div class="row g-2 align-items-end" style="max-width:640px">' +
        '<div class="col-md-3"><label class="form-label small mb-0">Código (opcional)</label><input type="text" class="form-control form-control-sm" id="cap-cod-' + oe.id + '" maxlength="40" placeholder="Ex.: CAP-01"></div>' +
        '<div class="col-md-6"><label class="form-label small mb-0">Nome da capacidade *</label><input type="text" class="form-control form-control-sm" id="cap-nome-' + oe.id + '" maxlength="300" placeholder="Digite o nome da capacidade"></div>' +
        '<div class="col-md-3"><button type="button" class="btn btn-sm btn-outline-primary w-100" data-on-click="Mapa.capVinc(' + oe.id + ')"><i class="bi bi-plus-lg"></i> Adicionar</button></div>' +
        '</div></div></div>';
    });
    o += '</div>';
    return o;
  }
  function formCiclo(mid, id) {
    ensureCiclosSchema();
    var c = id ? (DB.one('SELECT * FROM ciclos_estrategicos WHERE id=?', [id]) || {}) : {};
    var di = c.data_inicio || c.inicio || '';
    var df = c.data_fim || c.fim || '';
    var dlg = Mdl(id ? 'Editar ciclo' : 'Novo ciclo estratégico',
      '<div class="mb-2"><label class="form-label">Código</label><input class="form-control" id="cc" value="' + h(c.codigo || '') + '" placeholder="Ex.: CIC-1 (opcional)"></div>' +
      '<div class="mb-2"><label class="form-label">Nome do ciclo *</label><input class="form-control" id="cn" value="' + h(c.nome || '') + '" placeholder="Ex.: Ciclo 2024–2027"></div>' +
      '<div class="row g-2"><div class="col-6"><label class="form-label">Data de início</label><input class="form-control" id="ci" value="' + h(di) + '" placeholder="dd/mm/aaaa"></div>' +
      '<div class="col-6"><label class="form-label">Data de término</label><input class="form-control" id="cf" value="' + h(df) + '" placeholder="dd/mm/aaaa"></div></div>' +
      '<p class="ajuda mt-2 mb-0">Informe as datas no formato <b>dd/mm/aaaa</b>. Se informar só o ano (ex.: 2024), será gravado como 01/01/2024.</p>',
      function (d) {
        var nome = v(d, '#cn').trim(); if (!nome) throw new Error('Informe o nome do ciclo.');
        var novoId = id || 0;
        ensureCiclosSchema();
        var cod = v(d, '#cc').trim();
        var ini = normDataCiclo(v(d, '#ci'));
        var fim = normDataCiclo(v(d, '#cf'));
        if (!ini) ini = '01/01/' + (new Date().getFullYear());
        if (!fim) fim = ini;
        DB.tx(function () {
          var cols = colsCiclo();
          var tem = function (n) { return cols.indexOf(n) >= 0; };
          if (id) {
            var sets = [], vals = [];
            if (tem('codigo')) { sets.push('codigo=?'); vals.push(cod || ('CIC-' + id)); }
            if (tem('nome')) { sets.push('nome=?'); vals.push(nome); }
            if (tem('inicio')) { sets.push('inicio=?'); vals.push(ini); }
            if (tem('fim')) { sets.push('fim=?'); vals.push(fim); }
            if (tem('data_inicio')) { sets.push('data_inicio=?'); vals.push(ini); }
            if (tem('data_fim')) { sets.push('data_fim=?'); vals.push(fim); }
            vals.push(id);
            if (sets.length) DB.run('UPDATE ciclos_estrategicos SET ' + sets.join(',') + ' WHERE id=?', vals);
          } else {
            var ord = 1;
            try {
              if (tem('ordem') && tem('mapa_id'))
                ord = (DB.one('SELECT COALESCE(MAX(ordem),0)+1 AS n FROM ciclos_estrategicos WHERE mapa_id=?', [mid]) || {}).n || 1;
              else
                ord = (DB.one('SELECT COUNT(*)+1 AS n FROM ciclos_estrategicos') || {}).n || 1;
            } catch (eOrd) { ord = 1; }
            if (!cod) cod = 'CIC-' + ord;
            // monta INSERT só com colunas existentes
            var fields = [], params = [];
            function put(col, val) { if (tem(col)) { fields.push(col); params.push(val); } }
            put('mapa_id', mid);
            put('codigo', cod);
            put('nome', nome);
            put('inicio', ini);
            put('fim', fim);
            put('data_inicio', ini);
            put('data_fim', fim);
            put('ordem', ord);
            if (!fields.length) throw new Error('Tabela de ciclos sem colunas reconhecidas.');
            /* sql-seguro: fields contém apenas nomes de coluna literais vindos de put() com cadeias fixas; valores vão em parâmetros (?) */
            DB.run('INSERT INTO ciclos_estrategicos (' + fields.join(',') + ') VALUES (' + fields.map(function () { return '?'; }).join(',') + ')', params);
            try { novoId = DB.one('SELECT last_insert_rowid() AS id').id; } catch (eId) { novoId = 0; }
          }
        });
        if (w.__cenarioVolta != null) {
          var midC = w.__cenarioVolta; w.__cenarioVolta = null;
          Nav.ir('#/estrategia-cenario?mapa=' + midC + (novoId ? '&ciclo=' + novoId : ''));
        } else VOLTA_T(mid);
      }, id ? 'Salvar' : 'Adicionar');
  }


  function metaSalvar(cicloId, oeId, meta, ind) {
    DB.tx(function () {
      var ex = DB.one('SELECT id, meta, indicador FROM metas_ciclo WHERE ciclo_id=? AND objetivo_id=?', [cicloId, oeId]);
      var m = meta != null ? meta : (ex && ex.meta) || '';
      var i = ind != null ? ind : (ex && ex.indicador) || '';
      if (ex) DB.run('UPDATE metas_ciclo SET meta=?, indicador=? WHERE id=?', [m, i, ex.id]);
      else DB.run('INSERT INTO metas_ciclo (ciclo_id,objetivo_id,meta,indicador) VALUES (?,?,?,?)', [cicloId, oeId, m, i]);
    });
  }
  function ensureCapSchema() {
    try {
      DB.db.run("CREATE TABLE IF NOT EXISTS capacidades (id INTEGER PRIMARY KEY AUTOINCREMENT, codigo TEXT DEFAULT '', nome TEXT NOT NULL, descricao TEXT DEFAULT '', criado_em TEXT DEFAULT CURRENT_TIMESTAMP)");
    } catch (e0) {}
    try {
      DB.db.run("CREATE TABLE IF NOT EXISTS objetivo_capacidades (id INTEGER PRIMARY KEY AUTOINCREMENT, objetivo_id INTEGER NOT NULL, capacidade_id INTEGER NOT NULL, wc REAL DEFAULT 0)");
    } catch (e1) {}
  }
  function capVinc(oeId) {
    ensureCapSchema();
    var elNome = document.getElementById('cap-nome-' + oeId);
    var elCod = document.getElementById('cap-cod-' + oeId);
    var nome = elNome ? String(elNome.value || '').trim() : '';
    var cod = elCod ? String(elCod.value || '').trim() : '';
    if (!nome) { alert('Informe o nome da capacidade.'); return; }
    DB.tx(function () {
      // Capacidades e dimensões são exclusivas do objetivo: sempre cria cadastro novo neste OE.
      // Nome igual em outro objetivo NÃO reutiliza o registro (evita replicar dimensões).
      var cid, jaNome = null;
      try {
        jaNome = DB.one('SELECT c.id FROM capacidades c JOIN objetivo_capacidades oc ON oc.capacidade_id=c.id WHERE lower(c.nome)=? AND oc.objetivo_id=?', [nome.toLowerCase(), oeId]);
      } catch (e) {}
      if (jaNome && jaNome.id) {
        throw new Error('Já existe a capacidade "' + nome + '" neste objetivo. Edite a existente no Valor Estratégico.');
      }
      if (!cod) {
        var n = (DB.one('SELECT COUNT(*) AS n FROM capacidades') || {}).n || 0;
        cod = 'CAP-' + (n + 1 < 10 ? '0' : '') + (n + 1);
      }
      var baseCod = String(cod), nSuf = 2;
      while (DB.one('SELECT id FROM capacidades WHERE lower(codigo)=?', [cod.toLowerCase()])) {
        cod = baseCod + '-' + nSuf; nSuf++;
      }
      try {
        DB.run("INSERT INTO capacidades (codigo, nome, descricao, status) VALUES (?,?,?,'ativo')", [cod, nome, '']);
      } catch (eIns) {
        try { DB.run('INSERT INTO capacidades (codigo, nome, descricao) VALUES (?,?,?)', [cod, nome, '']); }
        catch (e2) { DB.run('INSERT INTO capacidades (nome) VALUES (?)', [nome]); }
      }
      cid = DB.lastId();
      if (!cid) {
        var row = DB.one('SELECT id FROM capacidades WHERE lower(codigo)=? ORDER BY id DESC LIMIT 1', [cod.toLowerCase()]);
        cid = row ? row.id : 0;
      }
      if (!cid) throw new Error('Não foi possível criar a capacidade.');
      // vínculo exclusivo com este OE
      try { DB.run('INSERT INTO objetivo_capacidades (objetivo_id,capacidade_id,wc) VALUES (?,?,0)', [oeId, cid]); } catch (e2) {}
      var n = (DB.one('SELECT COUNT(*) AS n FROM objetivo_capacidades WHERE objetivo_id=?', [oeId]) || {}).n || 0;
      if (n) try { DB.run('UPDATE objetivo_capacidades SET wc=? WHERE objetivo_id=?', [1 / n, oeId]); } catch (eW) {}
    });
    // permanece na aba Capacidades
    try {
      var mid = (location.hash.match(/mapa=(\d+)/) || [])[1];
      Nav.ir('#/estrategia-tabela?mapa=' + (mid || '') + '&aba=caps');
    } catch (eNav) {
      if (w.Rota) w.Rota();
    }
  }
  function capDesv(oeId, capId) {
    DB.tx(function () {
      DB.run('DELETE FROM objetivo_capacidades WHERE objetivo_id=? AND capacidade_id=?', [oeId, capId]);
      var n = DB.one('SELECT COUNT(*) AS n FROM objetivo_capacidades WHERE objetivo_id=?', [oeId]).n;
      if (n) DB.run('UPDATE objetivo_capacidades SET wc=? WHERE objetivo_id=?', [1 / n, oeId]);
    });
    if (w.Rota) w.Rota();
  }

  function ordemMover(tab, filhos, id, dir, sub) {
    // filhos: todos os irmãos (ordenados); sub: subconjunto onde o movimento acontece
    var all = filhos.map(function (x) { return x.id; }), s = (sub || filhos).map(function (x) { return x.id; }), i = s.indexOf(id), j = i + dir;
    if (i < 0 || j < 0 || j >= s.length) return false;
    var a = all.indexOf(s[i]), b = all.indexOf(s[j]); var t = all[a]; all[a] = all[b]; all[b] = t;
    reordenar(tab, '', [], all); return true;
  }
  var VOLTA_T = function (mid) { Nav.ir('#/estrategia-tabela?mapa=' + mid); };
  var BT_MV = '<button type="button" class="btn btn-sm btn-outline-secondary" data-mv="-1"><i class="bi bi-arrow-up"></i> Subir</button><button type="button" class="btn btn-sm btn-outline-secondary" data-mv="1"><i class="bi bi-arrow-down"></i> Descer</button><button type="button" class="btn btn-sm btn-outline-danger ms-auto" data-x="1"><i class="bi bi-trash"></i> Excluir</button>';

  /** Estratégia do objetivo (oe = objetivo estratégico; id = 0 para nova). */
  function formEst(mid, oe, id) {
    var e = id ? DB.one('SELECT * FROM estrategias_oe WHERE id = ?', [id]) : { codigo: '', nome: '', descricao: '' }, ob = DB.one('SELECT codigo, nome FROM objetivos_estrategicos WHERE id = ?', [oe]) || {};
    if (!id) { var n = DB.one('SELECT COUNT(*) AS n FROM estrategias_oe WHERE objetivo_id = ?', [oe]).n + 1; e.codigo = (/(\d+)/.exec(ob.codigo || '') ? String(parseInt(/(\d+)/.exec(ob.codigo)[1], 10)) : '0') + '.' + n; }
    var dlg = Mdl(id ? 'Editar estratégia' : 'Nova estratégia',
      '<p class="small text-muted mb-2">Objetivo: <b>' + h((ob.codigo ? ob.codigo + ' — ' : '') + (ob.nome || '')) + '</b></p>' +
      '<div class="mb-2"><label class="form-label">Estratégia *</label><textarea class="form-control" id="en" rows="2"></textarea></div>' +
      '<div class="mb-0"><label class="form-label">Código</label><input class="form-control" id="ec" maxlength="20" value="' + h(e.codigo || '') + '"></div>',
      function (d) {
        var nome = v(d, '#en').trim(); if (!nome) throw new Error('Informe a estratégia.');
        DB.tx(function () {
          if (id) DB.run('UPDATE estrategias_oe SET codigo=?, nome=? WHERE id=?', [v(d, '#ec').trim(), nome, id]);
          else DB.run('INSERT INTO estrategias_oe (objetivo_id,codigo,nome,ordem) VALUES (?,?,?,(SELECT COALESCE(MAX(ordem),0)+1 FROM estrategias_oe WHERE objetivo_id=?))', [oe, v(d, '#ec').trim(), nome, oe]);
        });
        VOLTA_T(mid);
      }, id ? 'Salvar' : 'Adicionar');
    setTimeout(function () { var t = document.querySelector('.modal.show #en'); if (t) { t.value = e.nome || ''; t.focus(); } }, 30);
    if (!id) return;
    extra(dlg, BT_MV, {
      '[data-mv]': function (b) { fecha(dlg); DB.tx(function () { ordemMover('estrategias_oe', q1('SELECT id FROM estrategias_oe WHERE objetivo_id = ? ORDER BY ordem, id', [oe]), id, +b.getAttribute('data-mv')); }); VOLTA_T(mid); },
      '[data-x]': function () {
        var na = DB.one('SELECT COUNT(*) AS n FROM acoes_estrategicas WHERE estrategia_id = ?', [id]).n;
        if (!confirm('Excluir a estratégia "' + e.nome + '"?' + (na ? '\nAs ' + na + ' ação(ões) dela não serão excluídas: passam para "(sem estratégia)".' : ''))) return;
        fecha(dlg); DB.tx(function () { DB.run('UPDATE acoes_estrategicas SET estrategia_id = NULL WHERE estrategia_id = ?', [id]); DB.run('DELETE FROM estrategias_oe WHERE id = ?', [id]); }); VOLTA_T(mid);
      } });
  }
  /** Formulário de ação (oe = objetivo estratégico; id = 0 para nova; est = estratégia sugerida). */
  function formAcao(mid, oe, id, est) {
    var a = id ? DB.one('SELECT * FROM acoes_estrategicas WHERE id = ?', [id]) : { codigo: '', nome: '', descricao: '', periodo: '', estrategia_id: null }, ob = DB.one('SELECT codigo, nome FROM objetivos_estrategicos WHERE id = ?', [oe]) || {};
    function codigoSug() {
      var n = (DB.one('SELECT COUNT(*) AS n FROM acoes_estrategicas WHERE objetivo_id = ?', [oe]) || {}).n + 1;
      return 'AE-' + (ob.codigo ? String(ob.codigo).replace(/^OE-?/i, '') + '.' : '') + n;
    }
    if (!id) a.codigo = codigoSug();
    var dlg = Mdl(id ? 'Editar ação estratégica' : 'Nova ação estratégica',
      '<p class="small text-muted mb-2">Objetivo: <b>' + h((ob.codigo ? ob.codigo + ' — ' : '') + (ob.nome || '')) + '</b></p>' +
      '<div class="mb-2"><label class="form-label">Ação estratégica *</label><textarea class="form-control" id="an" rows="2"></textarea></div>' +
      '<div class="row g-2 mb-2"><div class="col-6"><label class="form-label">Código</label><input class="form-control" id="ac" maxlength="20" value="' + h(a.codigo || '') + '"></div>' +
      '<div class="col-6"></div></div>' +
      '<div class="mb-0"><label class="form-label">Descrição (opcional)</label><textarea class="form-control" id="ad" rows="2">' + h(a.descricao || '') + '</textarea></div>',
      function (d) {
        var nome = v(d, '#an').trim(); if (!nome) throw new Error('Informe a ação estratégica.');
        DB.tx(function () {
          if (id) DB.run('UPDATE acoes_estrategicas SET codigo=?, nome=?, descricao=?, periodo=?, estrategia_id=NULL WHERE id=?', [v(d, '#ac').trim(), nome, v(d, '#ad').trim(), a.periodo || '', id]);
          else {
            var ordA = (DB.one('SELECT COALESCE(MAX(ordem),0)+1 AS n FROM acoes_estrategicas WHERE objetivo_id=?', [oe]) || {}).n || 1;
            DB.run('INSERT INTO acoes_estrategicas (objetivo_id,codigo,nome,descricao,periodo,estrategia_id,ordem,status) VALUES (?,?,?,?,?,NULL,?,?)', [oe, v(d, '#ac').trim(), nome, v(d, '#ad').trim(), '', ordA, 'ativo']);
          }
        });
        VOLTA_T(mid);
      }, id ? 'Salvar' : 'Adicionar');
    setTimeout(function () { var t = document.querySelector('.modal.show #an'); if (t) { t.value = a.nome || ''; t.focus(); } }, 30);
    if (!id) return;
    extra(dlg, BT_MV, {
      '[data-mv]': function (b) {
        var todas = q1('SELECT id FROM acoes_estrategicas WHERE objetivo_id = ? ORDER BY ordem, id', [oe]);
        fecha(dlg); DB.tx(function () { ordemMover('acoes_estrategicas', todas, id, +b.getAttribute('data-mv')); }); VOLTA_T(mid);
      },
      '[data-x]': function () { fecha(dlg); excluirAcao(mid, id); } });
  }
  function dBr(d) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; }
  function perTxt(i) { var a = dBr(i.inicio_prev), b = dBr(i.fim_prev); return a && b ? a + '<br>a ' + b : (a ? 'a partir de ' + a : (b ? 'até ' + b : '')); }
  function perPdf(i) { var a = dBr(i.inicio_prev), b = dBr(i.fim_prev); return a && b ? a + ' a ' + b : (a ? 'de ' + a : (b ? 'até ' + b : '-')); }
  function formPer(mid, iniId, oe) {
    var lista = q1('SELECT i.id, i.codigo, i.nome, i.inicio_prev, i.fim_prev FROM iniciativas_estrategicas i JOIN acoes_estrategicas a ON a.id = i.acao_id WHERE a.objetivo_id = ? ORDER BY a.ordem, a.id, i.ordem, i.id', [oe]);
    if (!lista.length) return alert('Cadastre antes uma iniciativa estratégica neste objetivo (botão + da coluna Iniciativa Estratégica).');
    var ini = iniId ? lista.filter(function (x) { return +x.id === +iniId; })[0] : lista[0]; if (!ini) ini = lista[0];
    var dlg = Mdl('Período de execução da iniciativa',
      '<div class="mb-2"><label class="form-label">Iniciativa estratégica</label><select class="form-select" id="pi"' + (iniId ? ' disabled' : '') + '>' + lista.map(function (x) { return '<option value="' + h(x.id) + '"' + (+x.id === +ini.id ? ' selected' : '') + '>' + h((x.codigo ? x.codigo + ' — ' : '') + x.nome) + '</option>'; }).join('') + '</select></div>' +
      '<div class="row g-2"><div class="col-6"><label class="form-label">Previsão de início</label><input type="date" class="form-control" id="pa" value="' + h(ini.inicio_prev || '') + '"></div>' +
      '<div class="col-6"><label class="form-label">Previsão de fim</label><input type="date" class="form-control" id="pb" value="' + h(ini.fim_prev || '') + '"></div></div>',
      function (d) {
        var a = v(d, '#pa'), b = v(d, '#pb'); if (a && b && b < a) throw new Error('A previsão de fim não pode ser anterior à previsão de início.');
        DB.tx(function () { DB.run('UPDATE iniciativas_estrategicas SET inicio_prev=?, fim_prev=? WHERE id=?', [a, b, +v(d, '#pi')]); });
        VOLTA_T(mid);
      }, 'Salvar');
    var sel = dlg.querySelector('#pi'); sel.addEventListener('change', function () { var x = lista.filter(function (y) { return +y.id === +sel.value; })[0]; dlg.querySelector('#pa').value = x.inicio_prev || ''; dlg.querySelector('#pb').value = x.fim_prev || ''; });
  }
  function formIni(mid, acaoId, id, oe) {
    var i = id ? DB.one('SELECT * FROM iniciativas_estrategicas WHERE id = ?', [id]) : { codigo: '', nome: '', descricao: '', inicio_prev: '', fim_prev: '' };
    if (id) acaoId = i.acao_id;
    var acs = [];
    if (!id && !acaoId) {
      acs = q1('SELECT id, codigo, nome FROM acoes_estrategicas WHERE objetivo_id = ? ORDER BY ordem, id', [oe]);
      if (!acs.length) return alert('Cadastre antes uma ação estratégica neste objetivo (botão + da coluna Ação Estratégica).');
      acaoId = acs[0].id;
    }
    function acaoDe(aid) { return DB.one('SELECT codigo, nome FROM acoes_estrategicas WHERE id = ?', [aid]) || {}; }
    function codigoSug(aid) { var ac = acaoDe(aid), n = DB.one('SELECT COUNT(*) AS n FROM iniciativas_estrategicas WHERE acao_id = ?', [aid]).n + 1; return /^[\d.]+$/.test(ac.codigo || '') ? ac.codigo + '.' + n : 'IE-' + (ac.codigo ? String(ac.codigo).replace(/^AE-?/i, '') + '.' : '') + n; }
    if (!id) i.codigo = codigoSug(acaoId);
    var ac0 = acaoDe(acaoId);
    var dlg = Mdl(id ? 'Editar iniciativa estratégica' : 'Nova iniciativa estratégica',
      (acs.length ? '<div class="mb-2"><label class="form-label">Ação estratégica *</label><select class="form-select" id="ia">' + acs.map(function (x) { return '<option value="' + h(x.id) + '">' + h((x.codigo ? x.codigo + ' — ' : '') + x.nome) + '</option>'; }).join('') + '</select></div>'
        : '<p class="small text-muted mb-2">Ação: <b>' + h((ac0.codigo ? ac0.codigo + ' — ' : '') + (ac0.nome || '')) + '</b></p>') +
      '<div class="mb-2"><label class="form-label">Iniciativa estratégica *</label><textarea class="form-control" id="in" rows="2" placeholder="Nome do programa, projeto ou plano de ação definido como iniciativa estratégica"></textarea></div>' +
      '<div class="mb-2"><label class="form-label">Código</label><input class="form-control" id="ic" maxlength="20" value="' + h(i.codigo || '') + '"></div>' +
      '<div class="row g-2 mb-2"><div class="col-6"><label class="form-label">Previsão de início</label><input type="date" class="form-control" id="ipa" value="' + h(i.inicio_prev || '') + '"></div><div class="col-6"><label class="form-label">Previsão de fim</label><input type="date" class="form-control" id="ipb" value="' + h(i.fim_prev || '') + '"></div></div>' +
      '<div class="mb-0"><label class="form-label">Descrição (opcional)</label><textarea class="form-control" id="id" rows="2">' + h(i.descricao || '') + '</textarea></div>' +
      '<div class="form-text mt-2">Cada iniciativa impacta um ou mais <b>processos</b>, definidos na coluna Processos impactados da tabela de desdobramento.</div>',
      function (d) {
        var nome = v(d, '#in').trim(); if (!nome) throw new Error('Informe a iniciativa estratégica.');
        var aid = acs.length ? +v(d, '#ia') : acaoId;
        DB.tx(function () {
          if (id) DB.run('UPDATE iniciativas_estrategicas SET codigo=?, nome=?, descricao=?, inicio_prev=?, fim_prev=? WHERE id=?', [v(d, '#ic').trim(), nome, v(d, '#id').trim(), v(d, '#ipa'), v(d, '#ipb'), id]);
          else DB.run('INSERT INTO iniciativas_estrategicas (acao_id,codigo,nome,descricao,inicio_prev,fim_prev,ordem) VALUES (?,?,?,?,?,?,(SELECT COALESCE(MAX(ordem),0)+1 FROM iniciativas_estrategicas WHERE acao_id=?))', [aid, v(d, '#ic').trim(), nome, v(d, '#id').trim(), v(d, '#ipa'), v(d, '#ipb'), aid]);
        });
        VOLTA_T(mid);
      }, id ? 'Salvar' : 'Adicionar');
    setTimeout(function () { var t = document.querySelector('.modal.show #in'); if (t) { t.value = i.nome || ''; t.focus(); } }, 30);
    if (!id) { if (acs.length) dlg.querySelector('#ia').addEventListener('change', function () { dlg.querySelector('#ic').value = codigoSug(+this.value); }); return; }
    extra(dlg, BT_MV, {
      '[data-mv]': function (b) { fecha(dlg); DB.tx(function () { ordemMover('iniciativas_estrategicas', q1('SELECT id FROM iniciativas_estrategicas WHERE acao_id = ? ORDER BY ordem, id', [acaoId]), id, +b.getAttribute('data-mv')); }); VOLTA_T(mid); },
      '[data-x]': function () { fecha(dlg); excluirIni(mid, id); } });
  }
  function excluirAcao(mid, id) {
    var a = DB.one('SELECT * FROM acoes_estrategicas WHERE id = ?', [id]); if (!a) return;
    var ni = DB.one('SELECT COUNT(*) AS n FROM iniciativas_estrategicas WHERE acao_id = ?', [id]).n;
    if (!confirm('Excluir a ação "' + a.nome + '"?' + (ni ? '\nAs ' + ni + ' iniciativa(s) dela também serão excluídas.' : '') + '\nOs processos impactados não são excluídos: apenas deixam de constar da iniciativa.')) return;
    DB.tx(function () { semVinculo('acao_id', id); DB.run('DELETE FROM iniciativas_estrategicas WHERE acao_id = ?', [id]); DB.run('DELETE FROM acoes_estrategicas WHERE id = ?', [id]); limpaIndsOrfaos(); limpaIniProc(); });
    VOLTA_T(mid);
  }
  function excluirIni(mid, id) {
    var i = DB.one('SELECT * FROM iniciativas_estrategicas WHERE id = ?', [id]); if (!i) return;
    if (!confirm('Excluir a iniciativa "' + i.nome + '"?\nO vínculo com o processo impactado é apenas desfeito; o processo em si não é excluído.')) return;
    DB.tx(function () { try { DB.run('UPDATE projetos SET iniciativa_id = NULL WHERE iniciativa_id = ?', [id]); } catch (e) {} DB.run('DELETE FROM iniciativas_estrategicas WHERE id = ?', [id]); limpaIndsOrfaos(); limpaIniProc(); });
    VOLTA_T(mid);
  }
  function semVinculo(coluna, valor) { try { DB.run('UPDATE projetos SET iniciativa_id = NULL, acao_id = NULL WHERE ' + DB.ident(coluna) + ' = ?', [+valor]); } catch (e) {} }
  /** Indicadores cuja iniciativa deixou de existir voltam a ser indicadores comuns (não se perdem). */
  function limpaIniProc() { try { DB.run('DELETE FROM iniciativa_processos WHERE iniciativa_id NOT IN (SELECT id FROM iniciativas_estrategicas)'); } catch (e) {} }
  function limpaIndsOrfaos() { try { DB.run("UPDATE indicadores SET iniciativa_id = NULL, vinculo = 'processo' WHERE iniciativa_id IS NOT NULL AND iniciativa_id NOT IN (SELECT id FROM iniciativas_estrategicas)"); } catch (e) {} }




  function tabelaPdf(mid) {
    if (!w.jspdf || !w.jspdf.jsPDF) return alert('Biblioteca PDF não disponível. Recarregue o aplicativo.');
    var m = DB.one('SELECT * FROM me_mapas WHERE id = ?', [mid]), D = dadosTabela(m), T = Arvore.pdfTxt;
    var doc = new w.jspdf.jsPDF({ unit: 'pt', format: 'a4', orientation: 'landscape' }), M = 32, PW = doc.internal.pageSize.getWidth(), PH = doc.internal.pageSize.getHeight(), y = M, LH = 10.5, LIM = PH - M - 16;
    var TW = PW - 2 * M, fr = [0.14, 0.20, 0.31, 0.12, 0.23], cw = fr.map(function (k) { return TW * k; }), cx = [M]; cw.forEach(function (c, k) { if (k) cx.push(cx[k - 1] + cw[k - 1]); });
    function rgb(hx) { return [parseInt(hx.slice(1, 3), 16), parseInt(hx.slice(3, 5), 16), parseInt(hx.slice(5, 7), 16)]; }
    function f(est, tam, c) { doc.setFont('helvetica', est); doc.setFontSize(tam); c = c || [30, 41, 59]; doc.setTextColor(c[0], c[1], c[2]); }
    function quebrar(t, i) { return doc.splitTextToSize(T(String(t)), cw[i] - 10); }
    function banner(ob, cont) {
      var tt = 'OE ' + ob.num + ' - ' + String(ob.obj.nome).toUpperCase() + (cont ? ' (cont.)' : ''); f('bold', 10, [255, 255, 255]);
      var ls = doc.splitTextToSize(T(tt), TW - 16), hh = ls.length * 12 + 8;
      doc.setFillColor(11, 36, 71); doc.rect(M, y, TW, hh, 'F'); doc.setFillColor(18, 211, 168); doc.rect(M, y + hh - 2, TW, 2, 'F');
      doc.text(ls, M + TW / 2, y + 13, { align: 'center' }); y += hh;
      doc.setFillColor(232, 241, 251); doc.rect(M, y, TW, 16, 'F'); f('bold', 8, [11, 36, 71]);
      ['Estratégia', 'Ação Estratégica', 'Iniciativa Estratégica', 'Período', 'Processos impactados'].forEach(function (t, k) { doc.text(T(t), cx[k] + cw[k] / 2, y + 11, { align: 'center' }); });
      doc.setDrawColor(150, 170, 195); doc.setLineWidth(0.5); doc.rect(M, y, TW, 16); for (var k = 1; k < 5; k++) doc.line(cx[k], y, cx[k], y + 16); y += 16;
    }
    if (w.RelCfg) y = w.RelCfg.pdfCabLivre(doc, y, M, PW - M, 'helvetica', function (t) { return String(t); });
    f('normal', 8, [100, 116, 139]); doc.text('Valor-E - Gestão e Realização Estratégica', M, y + 6); y += 22;
    f('bold', 15, [11, 36, 71]); doc.text(T('Planejamento estratégico — ' + m.nome), M, y); y += 8;
    f('normal', 8, [100, 116, 139]); doc.text(T('Emitido em ' + E.dataBr(E.hoje()) + '  |  Cada iniciativa pode impactar mais de um processo; os indicadores desses processos são os que podem compor as dimensões do Valor Estratégico.'), M, y + 10); y += 20;
    D.forEach(function (g) {
      g.objetivos.forEach(function (ob) {
        // linhas planas com cálculo de altura; células mescladas (estratégia, ação, período) reservam sua altura no fim do trecho
        var rows = [];
        ob.grupos.forEach(function (gr, gi) {
          var codE = gr.est ? (gr.est.codigo || (ob.num + '.' + (gi + 1))) : '', tE = gr.est ? (codE ? codE + ' ' : '') + gr.est.nome : '(sem estratégia)', firstG = rows.length;
          if (!gr.blocos.length) { rows.push({ est: tE, vazio: 'Nenhuma ação estratégica cadastrada', gi: gi }); }
          gr.blocos.forEach(function (b) {
            var tA = b.acao ? (b.acao.codigo ? b.acao.codigo + ' ' : '') + b.acao.nome : '(sem ação)', firstB = rows.length;
            b.linhas.forEach(function (l, li) { rows.push({ l: l, tA: li === 0 ? tA : null, per: l.ini ? perPdf(l.ini) : '-', gi: gi, nB: b.linhas.length }); });
            rows[firstB].spanA = b.linhas.length;
          });
          rows[firstG].estTxt = tE; rows[firstG].spanE = rows.length - firstG; rows[firstG].gStart = true;
        });
        if (!rows.length) rows.push({ solo: 'Nenhuma estratégia cadastrada para este objetivo' });
        f('normal', 8);
        rows.forEach(function (r) {
          if (r.solo) { r.h = 16; return; }
          var tI = r.l ? (r.l.ini ? (r.l.ini.codigo ? r.l.ini.codigo + ' ' : '') + r.l.ini.nome : (r.l.vazia ? 'Nenhuma iniciativa cadastrada' : (r.l.rotulo || ''))) : r.vazio;
          r.tI = tI; r.lI = r.l ? quebrar(tI, 2) : quebrar(r.vazio, 2);
          r.pr = r.l && r.l.projs.length ? r.l.projs.map(function (p) { return quebrar((p.nome || '') + (p.status ? '  [' + p.status + ']' : ''), 4); }) : [['-']];
          var hP = r.pr.reduce(function (s2, x) { return s2 + x.length * LH + 2; }, 0), hI = r.lI.length * LH + (r.l && r.l.ini ? 12 : 0);
          r.h = Math.max(hP, hI, 14) + 8;
        });
        // alturas mínimas dos blocos mesclados
        for (var a = 0; a < rows.length; a++) {
          var r0 = rows[a];
          [['estTxt', 'spanE', 0], ['tA', 'spanA', 1]].forEach(function (c) {
            if (r0[c[0]] && r0[c[1]]) { var need = quebrar(r0[c[0]], c[2]).length * LH + 12, soma = 0, k; for (k = 0; k < r0[c[1]]; k++) soma += rows[a + k].h; if (soma < need) rows[a + r0[c[1]] - 1].h += need - soma; }
          });
        }
        var novaPg = false;
        if (y + 34 + (rows[0].h || 16) > LIM) { doc.addPage(); y = M; }
        banner(ob, false);
        var openE = null, openA = null;
        rows.forEach(function (r, ri) {
          novaPg = false;
          if (y + r.h > LIM) { doc.addPage(); y = M; banner(ob, true); novaPg = true; }
          if (r.solo) { doc.setDrawColor(150, 170, 195); doc.rect(M, y, TW, r.h); f('italic', 8, [140, 150, 165]); doc.text(T(r.solo), M + 6, y + 11); y += r.h; return; }
          if (r.spanE) openE = { ate: ri + r.spanE - 1, t: r.estTxt }; if (r.spanA) openA = { ate: ri + r.spanA - 1, t: r.tA, per: r.per };
          var fimE = openE && ri === openE.ate, fimA = openA && ri === openA.ate;
          doc.setFillColor(232, 241, 251); doc.rect(cx[0], y, cw[0], r.h, 'F');
          doc.setDrawColor(150, 170, 195); doc.setLineWidth(0.5);
          for (var k = 0; k <= 5; k++) { var xx = k < 5 ? cx[k] : M + TW; doc.line(xx, y, xx, y + r.h); }
          doc.line(cx[2], y + r.h, cx[3], y + r.h); doc.line(cx[4], y + r.h, M + TW, y + r.h);
          if (fimE || ri === rows.length - 1) doc.line(cx[0], y + r.h, cx[1], y + r.h);
          if (fimA || ri === rows.length - 1 || r.vazio) { doc.line(cx[1], y + r.h, cx[2], y + r.h); doc.line(cx[3], y + r.h, cx[4], y + r.h); }
          if (r.vazio) doc.line(cx[2], y + r.h, cx[4], y + r.h);
          if (r.estTxt) { f('bold', 8, [11, 36, 71]); doc.text(quebrar(r.estTxt, 0), cx[0] + cw[0] / 2, y + 10, { align: 'center' }); }
          else if (novaPg && openE) { f('italic', 7, [100, 116, 139]); doc.text(T('(cont.)'), cx[0] + cw[0] / 2, y + 10, { align: 'center' }); }
          if (r.tA) { f('normal', 8, [15, 23, 42]); doc.text(quebrar(r.tA, 1), cx[1] + 5, y + 10); }
          else if (novaPg && openA) { f('italic', 7, [100, 116, 139]); doc.text(T('(cont.)'), cx[1] + 5, y + 10); }
          if (r.per) { f('normal', 8, [15, 23, 42]); doc.text(T(r.per), cx[3] + cw[3] / 2, y + 10, { align: 'center' }); }
          f(r.l && r.l.ini ? 'normal' : 'italic', 8, r.l && r.l.ini ? [15, 23, 42] : [140, 150, 165]); doc.text(r.lI, cx[2] + 5, y + 10);
          var yy = y + 10; r.pr.forEach(function (ls2, k) { var p = r.l && r.l.projs[k]; if (p) { var cc = rgb(SIT[p.sit || 'nd'][0]); doc.setFillColor(cc[0], cc[1], cc[2]); doc.circle(cx[4] + 7, yy - 2.5, 2.4, 'F'); } f('normal', 8, [15, 23, 42]); doc.text(ls2, cx[4] + 14, yy); yy += ls2.length * LH + 2; });
          y += r.h;
        });
        y += 14;
      });
    });
    var n = doc.internal.getNumberOfPages();
    for (var pg = 1; pg <= n; pg++) { doc.setPage(pg); f('normal', 7.5, [140, 150, 165]); doc.text('Página ' + pg + ' de ' + n, PW - M, PH - 14, { align: 'right' }); doc.text('Valor-E - Planejamento estratégico', M, PH - 14); }
    var nomeArq = T('planejamento-estrategico-' + String(m.nome).replace(/[^A-Za-z0-9_-]+/g, '_')) + '.pdf';
    if (w.RPT && w.RPT.salvar) w.RPT.salvar(doc, nomeArq); else doc.save(nomeArq);
  }
  w.Mapa.est = formEst; w.Mapa.acao = formAcao;
  w.Mapa.indIni = function (iid) { w.Mapa.procIni(iid); };
  function mapaDaIni(ini) {
    var mid = 0;
    try {
      var mo = DB.one("SELECT p.mapa_id FROM acoes_estrategicas a JOIN me_objetivos mo ON mo.oe_id = a.objetivo_id JOIN me_perspectivas p ON p.id = mo.perspectiva_id WHERE a.id = ? LIMIT 1", [ini.acao_id]);
      if (mo) mid = +mo.mapa_id || 0;
    } catch (e) {}
    if (!mid) { try { mid = +((String(location.hash).match(/mapa=(\d+)/) || [])[1]) || 0; } catch (e2) {} }
    return mid;
  }
  /** Indica os processos impactados pela iniciativa (vários). iid = 0: escolhe a iniciativa dentro do objetivo (botão + do título da coluna). */
  w.Mapa.procIni = function (iid, oeId, mapaId) {
    iid = +iid || 0; oeId = +oeId || 0;
    var ini = iid ? DB.one('SELECT * FROM iniciativas_estrategicas WHERE id = ?', [iid]) : null;
    if (iid && !ini) return alert('Iniciativa não encontrada.');
    var mid = +mapaId || (ini ? mapaDaIni(ini) : 0);
    var inis = ini ? [ini] : DB.all('SELECT i.* FROM iniciativas_estrategicas i JOIN acoes_estrategicas a ON a.id = i.acao_id WHERE a.objetivo_id = ? ORDER BY a.ordem, i.ordem, i.id', [oeId]);
    if (!inis.length) return alert('Cadastre antes uma iniciativa estratégica neste objetivo (coluna Iniciativa Estratégica).');
    var procs = DB.all('SELECT id, nome, status FROM processos ORDER BY nome COLLATE NOCASE') || [];
    var sel = {};
    inis.forEach(function (x) { sel[x.id] = DB.all('SELECT processo_id FROM iniciativa_processos WHERE iniciativa_id = ?', [x.id]).map(function (r) { return +r.processo_id; }); });
    w.__ipSel = sel;
    var checks = procs.map(function (p) {
      return '<label class="d-flex gap-2 align-items-center py-1 px-2" style="cursor:pointer"><input type="checkbox" class="form-check-input ip_ck" value="' + p.id + '"' + (sel[inis[0].id].indexOf(+p.id) >= 0 ? ' checked' : '') + '><span>' + h(p.nome) + (p.status && String(p.status).toLowerCase() !== 'ativo' ? ' <small class="text-muted">(' + h(p.status) + ')</small>' : '') + '</span></label>';
    }).join('');
    var cab = ini ? '<p class="small text-muted mb-2">A iniciativa <b>' + h((ini.codigo ? ini.codigo + ' — ' : '') + ini.nome) + '</b> pode impactar mais de um processo.</p><input type="hidden" id="ip_ini" value="' + ini.id + '">'
      : '<div class="mb-2"><label class="form-label">Iniciativa estratégica</label><select class="form-select" id="ip_ini" data-on-change="Mapa.procIniTroca(this.value)">' + inis.map(function (x) { return '<option value="' + x.id + '">' + h((x.codigo ? x.codigo + ' — ' : '') + x.nome) + '</option>'; }).join('') + '</select></div>';
    Mdl('Processos impactados',
      cab + '<label class="form-label">Processos impactados <small class="text-muted">(marque um ou mais)</small></label><div id="ip_lista" style="max-height:320px;overflow:auto;border:1px solid #dee2e6;border-radius:8px">' + (checks || '<p class="text-warning small m-2">Nenhum processo cadastrado. Cadastre processos no módulo Processos e volte aqui.</p>') + '</div>' +
      '<div class="form-text mt-2">Somente os indicadores dos processos impactados podem ser vinculados às dimensões do Valor Estratégico.</div>',
      function (d) {
        var id = +v(d, '#ip_ini'), ids = Array.prototype.map.call(d.querySelectorAll('.ip_ck:checked'), function (c) { return +c.value; });
        DB.tx(function () {
          DB.run('DELETE FROM iniciativa_processos WHERE iniciativa_id = ?', [id]);
          ids.forEach(function (pid) { DB.run('INSERT OR IGNORE INTO iniciativa_processos (iniciativa_id, processo_id) VALUES (?, ?)', [id, pid]); });
          DB.run('UPDATE iniciativas_estrategicas SET processo_id = ? WHERE id = ?', [ids[0] || null, id]);
        });
        if (mid) VOLTA_T(mid); else Nav.ir('#/estrategia-tabela');
      }, 'Salvar');
  };
  w.Mapa.procIniTroca = function (id) {
    var l = (w.__ipSel || {})[+id] || [];
    Array.prototype.forEach.call(document.querySelectorAll('#ip_lista .ip_ck'), function (c) { c.checked = l.indexOf(+c.value) >= 0; });
  };
  w.Mapa.ciclo = formCiclo; w.Mapa.metaSalvar = metaSalvar; w.Mapa.capVinc = capVinc; w.Mapa.capDesv = capDesv; w.Mapa.acaoDel = excluirAcao; w.Mapa.ini = formIni; w.Mapa.per = formPer; w.Mapa.iniDel = excluirIni;
  w.Mapa.tabelaPdf = tabelaPdf;
  w.Mapa.tabela = function (mid) { Nav.ir('#/estrategia-tabela?mapa=' + mid); };


  // ---------- Análise de cenário ----------
  var QUADS = [
    { k: 'forcas', t: 'Forças (ambiente interno)', cor: '#146c43', bg: '#e7f6ec', icon: 'bi-shield-check' },
    { k: 'fraquezas', t: 'Fraquezas (ambiente interno)', cor: '#b42318', bg: '#fdecea', icon: 'bi-shield-x' },
    { k: 'oportunidades', t: 'Oportunidades (ambiente externo)', cor: '#0a6fc2', bg: '#e8f4fc', icon: 'bi-graph-up-arrow' },
    { k: 'ameacas', t: 'Ameaças (ambiente externo)', cor: '#a15c00', bg: '#fff6e0', icon: 'bi-exclamation-triangle' }
  ];
  function cicloCenario(cid) {
    if (!cid) return { id: 0, nome: '', missao: '', visao: '', inicio: '', fim: '' };
    return DB.one('SELECT * FROM ciclos_estrategicos WHERE id = ?', [cid]) || { id: cid, nome: '', missao: '', visao: '', inicio: '', fim: '' };
  }
  function swotDoCiclo(mid, cid) {
    var rows = [];
    try {
      if (cid) rows = DB.all('SELECT * FROM me_swot WHERE mapa_id = ? AND ciclo_id = ? ORDER BY ordem, id', [mid, cid]) || [];
    } catch (e) { rows = []; }
    var by = {};
    QUADS.forEach(function (q) { by[q.k] = []; });
    rows.forEach(function (r) { if (by[r.quadrante]) by[r.quadrante].push(r); });
    return by;
  }
  function htmlCenario(q) {
    var m = mapaAtual(q);
    if (!m) return '<div class="pagina"><div class="cartao"><div class="vazio">Nenhum planejamento estratégico criado.</div></div></div>';
    var ciclos = DB.all('SELECT * FROM ciclos_estrategicos WHERE mapa_id = ? OR mapa_id = 0 ORDER BY ordem, id', [m.id]) || [];
    var cid = parseInt(q && q.ciclo, 10) || 0;
    if (!cid && ciclos.length) {
      /* mantém seleção se só houver um ciclo */
    }
    var cic = cicloCenario(cid);
    var sw = swotDoCiclo(m.id, cid);
    var temCiclo = !!cid;
    var o = '<div class="pagina cva-host">' + (window.RelCfg ? '<div class="rc-so-print">' + RelCfg.cabecalhoHtml() + '</div>' : '') +
      '<div class="d-flex flex-wrap align-items-center mb-2 no-print"><h1 class="h4 mb-0 me-auto"><i class="bi bi-binoculars"></i> Análise de cenário</h1>' +
      (temCiclo ? '<button class="btn btn-sm btn-outline-danger" style="margin-right:6px" data-on-click="Mapa.cenarioPdf(' + m.id + ',' + cid + ')"><i class="bi bi-filetype-pdf"></i> PDF</button>' : '') +
      '</div>' +
      abasPlanejamento(m.id, 'cenario') +
      '<div class="cartao mb-3"><h2><span class="me-auto"><i class="bi bi-diagram-2"></i> ' + h(m.nome) + '</span></h2><div class="corpo">' +
      '<p class="ajuda no-print">Selecione ou cadastre um <b>ciclo estratégico</b>. Missão, visão e SWOT ficam vinculadas ao ciclo escolhido. Ao criar um ciclo novo, os campos começam vazios; ao voltar a um ciclo anterior, os dados dele reaparecem.</p>' +
      '<div class="row g-3 align-items-end">' +
      '<div class="col-md-6"><label class="form-label">Ciclo estratégico</label><select class="form-select" id="cen_ciclo" data-on-change="Mapa.cenarioCiclo(' + m.id + ',this.value)">' +
      '<option value="0"' + (!cid ? ' selected' : '') + '>— selecione ou cadastre um ciclo —</option>' + ciclos.map(function (c) {
        var di = c.inicio || c.data_inicio || '', df = c.fim || c.data_fim || '';
        return '<option value="' + h(c.id) + '"' + (+c.id === cid ? ' selected' : '') + '>' + h(c.nome || ('Ciclo ' + c.id)) + (di || df ? ' (' + h(di + (di && df ? ' a ' : '') + df) + ')' : '') + '</option>';
      }).join('') + '</select></div>' +
      '<div class="col-md-6"><button type="button" class="btn btn-sm btn-outline-success" data-on-click="Mapa.cicloCenarioNovo(' + m.id + ')"><i class="bi bi-plus-lg"></i> Novo ciclo</button>' +
      (temCiclo ? ' <button type="button" class="btn btn-sm btn-outline-secondary" data-on-click="Mapa.cicloCenarioEditar(' + m.id + ',' + cid + ')"><i class="bi bi-pencil"></i> Editar ciclo</button>' : '') +
      '</div></div>';
    if (!temCiclo) {
      o += '<div class="alert alert-light border mt-3 mb-0">Selecione um ciclo estratégico acima (ou cadastre um novo) para preencher missão, visão e a análise SWOT.</div>';
    } else {
      o += '<div class="row g-3 mt-1">' +
        '<div class="col-md-6"><label class="form-label">Missão</label><textarea class="form-control" id="cen_missao" rows="4" placeholder="Razão de ser da organização neste ciclo…">' + h(cic.missao || '') + '</textarea></div>' +
        '<div class="col-md-6"><label class="form-label">Visão</label><textarea class="form-control" id="cen_visao" rows="4" placeholder="Onde a organização quer chegar neste ciclo…">' + h(cic.visao || '') + '</textarea></div>' +
        '</div><div class="mt-3 no-print"><button type="button" class="btn btn-primary" data-on-click="Mapa.cenarioSalvar(' + m.id + ',' + cid + ')"><i class="bi bi-check-lg"></i> Salvar missão e visão</button></div>';
    }
    o += '</div></div>';
    if (temCiclo) {
      o += '<div class="cartao"><h2><span class="me-auto"><i class="bi bi-grid-3x3-gap"></i> Análise SWOT — ' + h(cic.nome || ('Ciclo ' + cid)) + '</span></h2><div class="corpo">' +
        '<p class="ajuda no-print">Registre forças e fraquezas (internas) e oportunidades e ameaças (externas) deste ciclo. Use o “+” em cada quadrante.</p><div class="row g-3">';
      QUADS.forEach(function (qd) {
        var itens = sw[qd.k] || [];
        o += '<div class="col-md-6"><div class="border rounded p-3 h-100" style="border-color:' + qd.cor + '!important;background:' + qd.bg + '">' +
          '<div class="d-flex align-items-center mb-2"><i class="bi ' + qd.icon + ' me-2" style="color:' + qd.cor + '"></i><strong style="color:' + qd.cor + '">' + h(qd.t) + '</strong>' +
          '<button type="button" class="btn btn-sm btn-outline-secondary ms-auto no-print" data-on-click="Mapa.swotItem(' + m.id + ',' + cid + ',\'' + qd.k + '\',0)" title="Adicionar"><i class="bi bi-plus-lg"></i></button></div>';
        if (!itens.length) o += '<p class="met-vazio mb-0">Nenhum item cadastrado neste ciclo.</p>';
        else itens.forEach(function (it) {
          o += '<div class="d-flex align-items-start mb-2 p-2 bg-white rounded border"><div class="me-auto small">' + h(it.texto) + '</div>' +
            '<button type="button" class="btn btn-sm btn-outline-primary no-print" data-on-click="Mapa.swotItem(' + m.id + ',' + cid + ',\'' + qd.k + '\',' + it.id + ')"><i class="bi bi-pencil"></i></button></div>';
        });
        o += '</div></div>';
      });
      o += '</div></div></div>';
    }
    o += '</div>';
    return o;
  }
  w.Mapa.cenario = function (mid) { Nav.ir('#/estrategia-cenario?mapa=' + (mid || '')); };
  w.Mapa.cenarioCiclo = function (mid, cid) {
    cid = parseInt(cid, 10) || 0;
    Nav.ir('#/estrategia-cenario?mapa=' + mid + (cid ? '&ciclo=' + cid : ''));
  };
  w.Mapa.cicloCenarioEditar = function (mid, cid) {
    w.__cenarioVolta = mid;
    formCiclo(mid, cid);
  };
  w.Mapa.cicloCenarioNovo = function (mid) {
    /* após salvar o ciclo, o formCiclo volta para a tabela; interceptamos com VOLTA custom */
    var prev = w.__cenarioVolta;
    w.__cenarioVolta = mid;
    formCiclo(mid, 0);
  };
  w.Mapa.cenarioSalvar = function (mid, cid) {
    cid = parseInt(cid, 10) || 0;
    if (!cid) return alert('Selecione um ciclo estratégico.');
    var miss = (document.getElementById('cen_missao') || {}).value || '';
    var vis = (document.getElementById('cen_visao') || {}).value || '';
    DB.tx(function () {
      try {
        var cols = DB.all('PRAGMA table_info(ciclos_estrategicos)').map(function (c) { return c.name; });
        if (cols.indexOf('missao') < 0) DB.db.run("ALTER TABLE ciclos_estrategicos ADD COLUMN missao TEXT DEFAULT ''");
        if (cols.indexOf('visao') < 0) DB.db.run("ALTER TABLE ciclos_estrategicos ADD COLUMN visao TEXT DEFAULT ''");
      } catch (e) {}
      DB.run('UPDATE ciclos_estrategicos SET missao=?, visao=? WHERE id=?', [miss.trim(), vis.trim(), cid]);
    });
    DB.persistir();
    alert('Missão e visão do ciclo salvas.');
  };
  w.Mapa.swotItem = function (mid, cid, quad, id) {
    cid = parseInt(cid, 10) || 0;
    if (!cid) return alert('Selecione um ciclo estratégico antes de cadastrar itens da SWOT.');
    var it = id ? DB.one('SELECT * FROM me_swot WHERE id=?', [id]) : { texto: '' };
    var tit = (QUADS.filter(function (q) { return q.k === quad; })[0] || {}).t || quad;
    var dlg = Mdl(id ? 'Editar item — ' + tit : 'Novo item — ' + tit,
      '<label class="form-label">Descrição *</label><textarea class="form-control" id="sw_txt" rows="4" placeholder="Descreva o fator…">' + h(it.texto || '') + '</textarea>',
      function (d) {
        var t = v(d, '#sw_txt').trim(); if (!t) throw new Error('Informe a descrição.');
        DB.tx(function () {
          if (id) DB.run('UPDATE me_swot SET texto=? WHERE id=?', [t, id]);
          else DB.run('INSERT INTO me_swot (mapa_id,ciclo_id,quadrante,texto,ordem) VALUES (?,?,?,?,(SELECT COALESCE(MAX(ordem),0)+1 FROM me_swot WHERE mapa_id=? AND ciclo_id=? AND quadrante=?))', [mid, cid, quad, t, mid, cid, quad]);
        });
        Nav.ir('#/estrategia-cenario?mapa=' + mid + '&ciclo=' + cid);
      }, id ? 'Salvar' : 'Adicionar');
    if (id) {
      extra(dlg, '<button type="button" class="btn btn-sm btn-outline-danger ms-auto" data-x><i class="bi bi-trash"></i> Excluir</button>', {
        '[data-x]': function () {
          if (!confirm('Excluir este item?')) return;
          fecha(dlg); DB.tx(function () { DB.run('DELETE FROM me_swot WHERE id=?', [id]); });
          Nav.ir('#/estrategia-cenario?mapa=' + mid + '&ciclo=' + cid);
        }
      });
    }
  };
  w.Mapa.cenarioPdf = function (mid, cid) {
    if (!w.jspdf || !w.jspdf.jsPDF) return alert('Biblioteca PDF não disponível. Recarregue o aplicativo.');
    cid = parseInt(cid, 10) || 0;
    var m = DB.one('SELECT * FROM me_mapas WHERE id=?', [mid]) || { nome: '' };
    var cic = cicloCenario(cid);
    if (!cid) return alert('Selecione um ciclo estratégico.');
    var sw = swotDoCiclo(mid, cid);
    var doc = new w.jspdf.jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait' });
    var M = 40, PW = doc.internal.pageSize.getWidth(), y = M, LH = 14;
    var T = function (s) { return String(s || '').replace(/[^\x20-\x7E\u00C0-\u024F]/g, ''); };
    function f(est, tam, c) { doc.setFont('helvetica', est); doc.setFontSize(tam); c = c || [30, 41, 59]; doc.setTextColor(c[0], c[1], c[2]); }
    function quebra(txt, maxW) { return doc.splitTextToSize(T(txt || '—'), maxW); }
    if (w.RelCfg && w.RelCfg.pdfCabLivre) y = w.RelCfg.pdfCabLivre(doc, y, M, PW - M, 'helvetica', T);
    f('bold', 16, [11, 36, 71]); doc.text(T('Análise de cenário'), M, y); y += 20;
    f('normal', 10, [100, 116, 139]); doc.text(T(m.nome + '  ·  ' + (cic.nome || ('Ciclo ' + cid))), M, y); y += 14;
    var di = cic.inicio || cic.data_inicio || '', df = cic.fim || cic.data_fim || '';
    if (di || df) { doc.text(T('Período: ' + di + (di && df ? ' a ' : '') + df), M, y); y += 14; }
    doc.text(T('Emitido em ' + (E.dataBr ? E.dataBr(E.hoje()) : new Date().toLocaleDateString('pt-BR'))), M, y); y += 22;
    function bloco(titulo, texto) {
      f('bold', 12, [11, 36, 71]); doc.text(T(titulo), M, y); y += 16;
      f('normal', 10, [30, 41, 59]);
      var lines = quebra(texto || '—', PW - 2 * M);
      lines.forEach(function (ln) {
        if (y > doc.internal.pageSize.getHeight() - 50) { doc.addPage(); y = M; }
        doc.text(ln, M, y); y += LH;
      });
      y += 10;
    }
    bloco('Missão', cic.missao);
    bloco('Visão', cic.visao);
    QUADS.forEach(function (qd) {
      var itens = (sw[qd.k] || []).map(function (it) { return '• ' + (it.texto || ''); }).join('\n');
      bloco(qd.t, itens || '—');
    });
    doc.save('analise-cenario-' + (cic.nome || cid).toString().replace(/\s+/g, '-').toLowerCase() + '.pdf');
  };

  function abasPlanejamento(mid, abaAtiva) {
    mid = mid || '';
    var q = mid ? ('?mapa=' + mid) : '';
    return '<ul class="nav nav-tabs no-print mb-3" id="peMainTabs">' +
      '<li class="nav-item"><a class="nav-link' + (abaAtiva === 'cenario' ? ' active' : '') + '" href="#/estrategia-cenario' + q + '"><i class="bi bi-binoculars"></i> Análise de cenário</a></li>' +
      '<li class="nav-item"><a class="nav-link' + (abaAtiva === 'mapa' ? ' active' : '') + '" href="#/estrategia' + q + '"><i class="bi bi-image"></i> Mapa estratégico</a></li>' +
      '<li class="nav-item"><a class="nav-link' + (abaAtiva === 'desdob' ? ' active' : '') + '" href="#/estrategia-tabela' + q + '"><i class="bi bi-table"></i> Desdobramento estratégico</a></li>' +
      '</ul>';
  }

  // ---------- tela ----------
  function html(q) {
    limpar();
    var m = mapaAtual(q), todos = mapas();
    if (!m) return '<div class="pagina"><h1 class="h4"><i class="bi bi-diagram-2"></i> Planejamento Estratégico (BSC)</h1><div class="cartao"><div class="vazio">Nenhum planejamento estratégico criado. O planejamento organiza os <b>objetivos estratégicos</b> em perspectivas (padrão Balanced Scorecard) e alimenta a lista de objetivos do módulo Valor Estratégico.<br><br><button class="btn btn-success" data-on-click="Mapa.novo()"><i class="bi bi-plus-lg"></i> Criar planejamento estratégico</button></div></div></div>';
    var o = '<div class="pagina cva-host">' + (window.RelCfg ? '<div class="rc-so-print">' + RelCfg.cabecalhoHtml() + '</div>' : '') + '<div class="d-flex flex-wrap align-items-center mb-2"><h1 class="h4 mb-0 me-auto"><i class="bi bi-diagram-2"></i> Planejamento Estratégico (BSC)</h1>' +
      '<select class="form-select form-select-sm" style="width:260px;margin-right:6px" data-on-change="Nav.ir(\'#/estrategia?mapa=\'+this.value)">' + todos.map(function (x) { return '<option value="' + h(x.id) + '"' + (x.id === m.id ? ' selected' : '') + '>' + h(x.nome) + '</option>'; }).join('') + '</select>' +
      '<button class="btn btn-outline-secondary btn-sm" style="margin-right:6px" data-on-click="Mapa.dados(' + m.id + ')"><i class="bi bi-pencil"></i> Mapa</button><button class="btn btn-success btn-sm" data-on-click="Mapa.novo()"><i class="bi bi-plus-lg"></i> Novo mapa</button></div>';
    o += abasPlanejamento(m.id, 'mapa');
    o += '<div class="cartao"><h2><span class="me-auto"><i class="bi bi-image"></i> Planejamento estratégico — edite direto na imagem</span><span class="no-print"><button class="btn btn-sm btn-outline-secondary" data-on-click="Mapa.svg(' + m.id + ',\'png\')"><i class="bi bi-filetype-png"></i> PNG</button> <button class="btn btn-sm btn-outline-secondary" data-on-click="Mapa.svg(' + m.id + ',\'svg\')"><i class="bi bi-filetype-svg"></i> SVG</button> <button class="btn btn-sm btn-outline-secondary" data-on-click="Mapa.imprimir()"><i class="bi bi-printer"></i> Imprimir</button></span></h2><div class="corpo cva-img mapa-img"><div class="ajuda no-print" style="margin-bottom:6px">Use <b>+</b> para incluir objetivos, o ícone tracejado para criar um <b>tema</b> (agrupador) e o <b>lápis</b> para renomear, mover ou excluir perspectivas, temas, objetivos. Os ícones não saem na imagem exportada.</div>' + svgMapa(m, true) + '</div></div>';
    var fora = DB.all("SELECT * FROM objetivos_estrategicos WHERE status = 'ativo' AND id NOT IN (SELECT oe_id FROM me_objetivos) ORDER BY codigo"), ps = persps(m.id);
    if (fora.length && ps.length) o += '<div class="cartao"><h2><i class="bi bi-bullseye"></i> Objetivos do Valor Estratégico ainda fora do mapa</h2><div class="corpo">' + fora.map(function (x) { return '<div class="cva-item"><div class="me-auto"><b>' + h(x.codigo) + '</b> — ' + h(x.nome) + '</div><button class="btn btn-sm btn-outline-success" data-on-click="Mapa.obj(' + m.id + ',' + ps[0].id + ',0,0,' + x.id + ')"><i class="bi bi-plus-lg"></i> Incluir no mapa</button></div>'; }).join('') + '</div></div>';
    return o + '</div>';
  }
  Modulos.registrar('/estrategia', { ativo: 'mapa', titulo: 'Planejamento Estratégico', html: html });
  Modulos.registrar('/estrategia-tabela', { ativo: 'mapa', titulo: 'Desdobramento estratégico', html: htmlTabela });
  Modulos.registrar('/estrategia-cenario', { ativo: 'mapa', titulo: 'Análise de cenário', html: htmlCenario });
})(window);
