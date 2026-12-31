/* identidade.js — página Organização: formulário único (sigla, nome e logotipo). O cabeçalho, a tarja de restrito e as assinaturas são definidos dentro de cada relatório. */
(function (w) {
  'use strict';
  var h = E.esc, ED = {};
  function q(sql, p) { try { return DB.all(sql, p || []); } catch (e) { return []; } }
  function q1(sql, p) { return q(sql, p)[0] || null; }
  function run(sql, p) { DB.run(sql, p); DB.persistir(); }
  function inteiro(v) { var n = parseInt(v, 10); return isNaN(n) ? null : n; }
  function refresh() { var y = window.pageYOffset; Nav.ir(location.hash); setTimeout(function () { window.scrollTo(0, y); }, 40); }
  function rt(t) { return String(t || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim(); }
  function vazioHtml(x) { return !String(x || '').replace(/<[^>]*>|&nbsp;|\s/g, ''); }
  function rico(t) { return vazioHtml(t) ? '<span class="muted">—</span>' : (w.SisrelHtml ? w.SisrelHtml.seguro(t) : h(rt(t))); }

  /* ---------------- esquema ---------------- */
  DB.migracao('plano-001-tabelas', function () {
    var D = DB.db;
    ["CREATE TABLE IF NOT EXISTS pg_plano (id INTEGER PRIMARY KEY AUTOINCREMENT, org_nome TEXT DEFAULT '', ciclo TEXT DEFAULT '', unidade TEXT DEFAULT '', versao TEXT DEFAULT '', aprovacao TEXT DEFAULT '', metodologias TEXT DEFAULT '', logo TEXT DEFAULT '', ano_inst TEXT DEFAULT '', setor TEXT DEFAULT '', produtos TEXT DEFAULT '', abrangencia TEXT DEFAULT '', perfil_texto TEXT DEFAULT '', termo TEXT DEFAULT '', assin1_nome TEXT DEFAULT '', assin1_cargo TEXT DEFAULT '', assin2_nome TEXT DEFAULT '', assin2_cargo TEXT DEFAULT '', semeado INTEGER DEFAULT 0)",
      "CREATE TABLE IF NOT EXISTS pg_partes (id INTEGER PRIMARY KEY AUTOINCREMENT, parte TEXT DEFAULT '', necessidades TEXT DEFAULT '', valor TEXT DEFAULT '')",
      "CREATE TABLE IF NOT EXISTS pg_valores (id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT DEFAULT '', descricao TEXT DEFAULT '')",
      "CREATE TABLE IF NOT EXISTS pg_swot (id INTEGER PRIMARY KEY AUTOINCREMENT, quadrante TEXT NOT NULL, texto TEXT DEFAULT '')",
      "CREATE TABLE IF NOT EXISTS pg_org_nos (id INTEGER PRIMARY KEY AUTOINCREMENT, parent_id INTEGER, nome TEXT NOT NULL, titular TEXT DEFAULT '', tipo TEXT DEFAULT 'unidade', ordem INTEGER DEFAULT 0)"].forEach(function (s) { D.run(s); });
  });

  DB.migracao('plano-002-missao-visao', function () {
    var D = DB.db;
    try { D.run("ALTER TABLE pg_plano ADD COLUMN missao TEXT DEFAULT ''"); } catch (e) { /* já existe */ }
    try { D.run("ALTER TABLE pg_plano ADD COLUMN visao TEXT DEFAULT ''"); } catch (e) { /* já existe */ }
  });

  /* ---------------- dados ---------------- */
  var PLANO_VAZIO = { id: 0, ciclo: '', unidade: '', versao: '', aprovacao: '', ano_inst: '', setor: '', produtos: '', abrangencia: '', perfil_texto: '', missao: '', visao: '', logo: '' };
  /** Leitura sem efeito colateral: se ainda não há registro, devolve o modelo vazio. */
  function plano() { return q1('SELECT * FROM pg_plano ORDER BY id LIMIT 1') || PLANO_VAZIO; }
  /** Missão e visão da organização. Se ainda não foram definidas aqui, aproveita as que já estavam cadastradas no mapa ou na CVA (versões anteriores). */
  function mvAtual() {
    var p = plano(), mi = p.missao || '', vi = p.visao || '';
    if (!mi) { var c = q1("SELECT missao FROM cva_ciclos WHERE COALESCE(missao,'')<>'' ORDER BY id DESC LIMIT 1"), m = q1("SELECT missao FROM me_mapas WHERE COALESCE(missao,'')<>'' ORDER BY id LIMIT 1"); mi = (m && m.missao) || (c && c.missao) || ''; }
    if (!vi) { var m2 = q1("SELECT visao FROM me_mapas WHERE COALESCE(visao,'')<>'' ORDER BY id LIMIT 1"); vi = (m2 && m2.visao) || ''; }
    return { missao: mi, visao: vi };
  }
  /** Id do registro do plano; cria o registro (somente ao gravar) se ainda não existir. */
  function pid() { var r = q1('SELECT id FROM pg_plano ORDER BY id LIMIT 1'); if (r) return r.id; DB.run("INSERT INTO pg_plano (ciclo) VALUES ('')"); return DB.lastId(); }
  function cfg() { try { return w.RelCfg ? w.RelCfg.get() : {}; } catch (e) { return {}; } }
  function logoDe() { var l = cfg().logo; return l && /^data:image\/png;base64,[A-Za-z0-9+\/=]+$/.test(l.png || '') ? l : null; }
  function orgAtiva() { try { return w.Org && w.Org.ativa() || null; } catch (e) { return null; } }

  /* ---------------- blocos de HTML ---------------- */
  function secao(t, corpo, acoes) { return '<div class="cartao pg-sec"><h2><span class="me-auto">' + t + '</span>' + (acoes ? '<span class="no-print">' + acoes + '</span>' : '') + '</h2><div class="corpo">' + corpo + '</div></div>'; }
  function dica(t) { return '<p class="ajuda">' + t + '</p>'; }
  function vazio(t, btn) { return '<p class="vazio">' + h(t) + '</p>' + (btn ? '<div class="pg-add no-print">' + btn + '</div>' : ''); }
  function bt(rot, js, pri) { return '<button type="button" class="btn btn-sm ' + (pri === false ? 'btn-outline-primary' : 'btn-primary') + '" data-on-click="' + js + '">' + h(rot) + '</button>'; }
  function btEd(js, k, id) { return '<button type="button" class="btn btn-outline-primary btn-sm" data-on-click="' + js + '">Editar</button> <button type="button" class="btn btn-outline-primary btn-sm" data-on-click="PG.excluir(\'' + k + '\',' + id + ')">Excluir</button>'; }

  function cabecalho(p) {
    var o = orgAtiva(), lg = logoDe();
    return '<div class="pg-cab">' + (lg ? '<img class="pg-logo" src="' + lg.png + '" alt="Logo da organização">' : '<div class="pg-logo pg-logo-vazio"><i class="bi bi-buildings"></i></div>') +
      '<div class="pg-cab-txt"><div class="pg-sel">ORGANIZAÇÃO</div><div class="pg-org">' + (o && o.nome && !(o.codigo === 'ORG' && o.nome === 'Organização') ? h(o.nome) + (o.codigo ? ' <small class="pg-sigla">(' + h(o.codigo) + ')</small>' : '') : '<span class="muted">Cadastre a organização: sigla, nome e logo</span>') + '</div>' +
      '</div>' +
      '<div class="pg-cab-bt no-print"><button type="button" class="btn btn-sm btn-primary" data-on-click="PG.cabecalho()">Editar organização</button></div></div>';
  }

  function html() {
    var p = plano();
    return '<div class="pagina plano-host"><div class="d-flex align-items-center mb-2"><h1 class="h4 mb-0 me-auto"><i class="bi bi-buildings"></i> Organização</h1>' + (w.Org ? Org.seletor() : '') + '<button type="button" class="btn btn-sm btn-outline-primary no-print" data-on-click="PG.novaOrg()">+ Nova organização</button></div>' + cabecalho(p) +
      (window.OrgSub ? window.OrgSub.bloco() : '') + '</div>';
  }
  Modulos.registrar('/identidade', { ativo: 'identidade', titulo: 'Organização', html: html });

  /* ---------------- diálogos ---------------- */
  function dlg(titulo, corpo, ok, rotulo, grande) {
    var d = w.Mdl(titulo, corpo, ok, rotulo || 'Salvar');
    try { d.querySelector('.modal-dialog').classList.add(grande ? 'modal-xl' : 'modal-lg'); } catch (e) { /* tamanho padrão */ }
    return d;
  }
  function v(d, s) { return d.querySelector(s).value; }
  function editor(d, id, ph, dados, alt) {
    var el = d.querySelector('#' + id); if (!el) return;
    if (!w.SisrelEditor) { el.innerHTML = '<textarea id="' + h(id) + '_ta" class="form-control" rows="4">' + h(rt(dados)) + '</textarea>'; return; }
    w.SisrelEditor.criar(el, { placeholder: ph, dados: dados ? w.SisrelHtml.seguro(dados) : '', minAltura: alt || 110 }).then(function (ed) { ED[id] = ed; if (dados && ed.setData) ed.setData(w.SisrelHtml.seguro(dados)); }).catch(function () { el.innerHTML = '<textarea id="' + h(id) + '_ta" class="form-control" rows="4">' + h(rt(dados)) + '</textarea>'; });
  }
  function lerEd(d, id) { var ed = ED[id]; if (ed) return w.SisrelHtml.seguro(ed.getData() || ''); var t = d.querySelector('#' + id + '_ta'); return t ? h(t.value) : ''; }
  function setEd(d, id, html) { var ed = ED[id]; if (ed && ed.setData) ed.setData(html); else { var t = d.querySelector('#' + id + '_ta'); if (t) t.value = rt(html); } }
  function opts(l, atual) { return l.map(function (o) { return '<option value="' + h(o[0]) + '"' + (String(o[0]) === String(atual == null ? '' : atual) ? ' selected' : '') + '>' + h(o[1]) + '</option>'; }).join(''); }
  function fecha(d) { try { var m = bootstrap.Modal.getInstance(d.closest ? d.closest('.modal') : d); if (m) m.hide(); } catch (e) { /* fechado */ } }
  function fimOk() { DB.persistir(); setTimeout(refresh, 250); }

  var PG = w.PG = {
    textoMV: mvAtual,
    cabecalho: function () {
      var p = plano(), o = orgAtiva() || { id: 0, codigo: '', nome: '' }, logo = logoDe(), novo = { v: undefined };
      var d = dlg('Organização',
        '<div class="row g-2"><div class="col-md-4"><label class="form-label">Sigla *</label><input class="form-control" id="pc_cod" maxlength="20" value="' + h(o.codigo === 'ORG' && o.nome === 'Organização' ? '' : o.codigo) + '" placeholder="Ex.: COLOG"></div>' +
        '<div class="col-md-8"><label class="form-label">Nome da organização *</label><input class="form-control" id="pc_org" maxlength="120" value="' + h(o.codigo === 'ORG' && o.nome === 'Organização' ? '' : o.nome) + '"></div>' +
        '<div class="col-12"><label class="form-label">Logo da organização</label><div class="d-flex align-items-center gap-3"><div id="pc_prev" class="pg-logo-prev">' + (logo ? '<img src="' + logo.png + '" alt="logo">' : '<span class="muted">sem logo</span>') + '</div><div><input type="file" class="form-control form-control-sm" id="pc_arq" accept="image/png,image/jpeg,image/svg+xml,image/webp"><button type="button" class="btn btn-sm btn-outline-primary mt-2" id="pc_sem">Remover logo</button></div></div><div class="form-text">A organização cadastrada aqui é a dona da CVA, do Planejamento Estratégico, dos Processos, Indicadores e Riscos. Nome e logo saem na capa de todos os relatórios.</div></div></div>',
        function (dd) {
          var cod = v(dd, '#pc_cod').trim(), nome = v(dd, '#pc_org').trim(); if (!cod) throw new Error('Informe a sigla da organização.'); if (!nome) throw new Error('Informe o nome da organização.');
          if (!o.id) throw new Error('Não foi possível gravar.');
          w.Org.salvar(o.id, cod, nome);
          if (novo.v !== undefined) DB.run('UPDATE pg_plano SET logo=? WHERE id=?', [novo.v ? JSON.stringify(novo.v) : '', pid()]);
          DB.persistir(); setTimeout(function () { try { w.Org.atualizarSelos(); } catch (e) { /* sem selo */ } refresh(); }, 250);
        });
      d.querySelector('#pc_sem').onclick = function () { novo.v = null; d.querySelector('#pc_prev').innerHTML = '<span class="muted">sem logo</span>'; };
      d.querySelector('#pc_arq').onchange = function () {
        var f = this.files && this.files[0]; if (!f) return; var rd = new FileReader();
        rd.onload = function () {
          var im = new Image(); im.onload = function () {
            var k = Math.min(1, 600 / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(im.width * k)); cv.height = Math.max(1, Math.round(im.height * k));
            /* html-seguro: data URL gerada por canvas.toDataURL (image/png) no próprio aplicativo */
            cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); novo.v = { png: cv.toDataURL('image/png'), w: cv.width, h: cv.height }; d.querySelector('#pc_prev').innerHTML = '<img src="' + novo.v.png + '" alt="logo">';
          }; im.onerror = function () { alert('Não foi possível ler a imagem.'); }; im.src = rd.result;
        }; rd.readAsDataURL(f);
      };
    },
    /** Nova organização: cadastro feito na Identidade (sigla e nome); ela passa a ser a organização ativa, vazia. */
    novaOrg: function () {
      dlg('Nova organização', '<p class="ajuda">A nova organização começa vazia e passa a ser a ativa. Depois, complete os dados dela. Todos os módulos (CVA, Planejamento Estratégico, Processos, Indicadores e Riscos) ficam vinculados a ela.</p><div class="row g-2"><div class="col-md-4"><label class="form-label">Sigla *</label><input class="form-control" id="no_cod" maxlength="20"></div><div class="col-md-8"><label class="form-label">Nome *</label><input class="form-control" id="no_nome" maxlength="120"></div></div>',
        function (dd) {
          var cod = v(dd, '#no_cod').trim(), nome = v(dd, '#no_nome').trim(); if (!cod || !nome) throw new Error('Informe a sigla e o nome da organização.');
          var id = w.Org.criar(cod, nome); w.Org.ativar(id); location.hash = '#/identidade'; SEC.recarregar();
        }, 'Criar e abrir');
    }
  };
})(window);
