/* pacote.js — exportar / importar TUDO (todas as tabelas, todos os módulos) em JSON ou XML, com remapeamento de vínculos (modo "mesclar") ou restauração integral (modo "substituir"). */
(function (w) {
  'use strict';
  var h = E.esc, FORMATO = 'axia-pacote', VERSAO = '4.0';
  // vínculos lógicos (além das FKs declaradas): tabela.coluna -> tabela pai
  var LOGICAS = {
    '*.processo_id': 'processos', '*.flag_id': 'flags', '*.macro_id': 'macroprocessos', '*.risco_id': 'riscos', '*.objetivo_id': 'objetivos_estrategicos',
    '*.componente_id': 'indicadores', '*.capacidade_id': 'capacidades', '*.acao_id': 'acoes_estrategicas', '*.estrategia_id': 'estrategias_oe', '*.iniciativa_id': 'iniciativas_estrategicas', 'projetos.mapa_id': 'me_mapas', 'planos_acao.mapa_id': 'me_mapas', '*.projeto_id': 'projetos', '*.plano_acao_id': 'planos_acao', 'proj_deps.pred_id': 'proj_tarefas', 'pg_org_nos.parent_id': 'pg_org_nos', 'proj_deps.succ_id': 'proj_tarefas', 'proj_tarefas.parent_id': 'proj_tarefas', 'proj_tarefas.recurso_id': 'proj_recursos', 'projetos.mapa_id': 'me_mapas', '*.indicador_id': 'indicadores', '*.item_id': 'indicador_itens', '*.validado_ciclo_id': 'cva_ciclos',
    'controles.fator_id': 'fatores', 'indicador_fatores.fator_id': 'fatores_determinantes', 'fatores_determinantes.capacidade_id': 'capacidades',
    'me_perspectivas.mapa_id': 'me_mapas', 'me_temas.perspectiva_id': 'me_perspectivas', 'me_objetivos.perspectiva_id': 'me_perspectivas', 'me_objetivos.tema_id': 'me_temas', 'me_objetivos.oe_id': 'objetivos_estrategicos',
    'macroprocessos.ciclo_id': 'cva_ciclos', 'cva_validacoes.ciclo_id': 'cva_ciclos', 'planos.controle_id': 'controles', 'monitoramentos.controle_desc': 'controles'
  };
  // chave natural de cada tabela: se já existe um registro com os mesmos valores (após refazer os vínculos), ele é ATUALIZADO; senão é criado
  var CHAVES = {
    projetos: ['codigo', 'nome'], planos_acao: ['codigo', 'nome'], plano_acao_itens: ['plano_acao_id', 'ordem', 'acao_html'], proj_tarefas: ['projeto_id', 'parent_id', 'nome', 'inicio', 'fim', 'ordem'], proj_recursos: ['projeto_id', 'nome'], proj_baseline: ['projeto_id', 'nome', 'salvo_em'], proj_deps: ['pred_id', 'succ_id'], pg_plano: ['org_nome', 'ciclo'], pg_partes: ['parte'], pg_valores: ['nome'], pg_swot: ['quadrante', 'texto'], pg_org_nos: ['parent_id', 'nome'],
    cva_ciclos: ['cadeia', 'nome'], macroprocessos: ['ciclo_id', 'tipo', 'nome'], processos: ['nome', 'macro_id'], flags: ['processo_id', 'elemento'],
    riscos: ['nome', 'processo_id', 'projeto_id', 'plano_acao_id', 'ambiente'], ini_analises: ['tipo', 'projeto_id', 'plano_acao_id', 'data', 'situacao'], fatores: ['risco_id', 'nome'], controles: ['fator_id', 'descricao'], planos: ['risco_id', 'descricao'],
    revisoes: ['risco_id', 'data'], monitoramentos: ['risco_id', 'data', 'acao'],
    ind_acoes: ['indicador_id', 'acao_html'], ind_processos: ['indicador_id', 'processo_id'], indicador_comp: ['indicador_id', 'componente_id'], indicadores: ['codigo', 'nome', 'processo_id', 'projeto_id', 'plano_acao_id', 'macro_id'], indicador_itens: ['indicador_id', 'nome'], ind_ciclos: ['indicador_id', 'data_inicio', 'data_fim'],
    ciclos_meta_indicador: ['indicador_id', 'data_inicio', 'data_fim'], lanc_ind: ['indicador_id', 'mes_ano'], lanc_itm: ['item_id', 'mes_ano'],
    lancamentos_indicador: ['indicador_id', 'ciclo_id', 'mes_ano'], lancamentos_item: ['item_id', 'ciclo_id', 'mes_ano'], metas_indicador_ciclo: ['indicador_id', 'ciclo_id'],
    series_historicas: ['indicador_id', 'data_observacao'], indicador_capacidades: ['indicador_id', 'capacidade_id'], indicador_fatores: ['indicador_id', 'fator_id'],
    capacidades: ['nome'], fatores_determinantes: ['capacidade_id', 'nome'], objetivos_estrategicos: ['nome'], objetivo_capacidades: ['objetivo_id', 'capacidade_id'],
    ciclos_estrategicos: ['nome'], periodos_ciclo: ['ciclo_id', 'codigo'], metas_objetivo_ciclo: ['objetivo_id', 'ciclo_id'],
    iniciativa_processos: ['iniciativa_id', 'processo_id'], me_mapas: ['nome'], va_planos: ['objetivo_id', 'titulo', 'ciclo_id'], acoes_estrategicas: ['objetivo_id', 'nome'], estrategias_oe: ['objetivo_id', 'nome'], iniciativas_estrategicas: ['acao_id', 'nome'], me_perspectivas: ['mapa_id', 'nome'], me_temas: ['perspectiva_id', 'nome'], me_objetivos: ['perspectiva_id', 'oe_id'],
    planos_intervencao: ['tipo_alvo', 'alvo_id', 'titulo'], cva_validacoes: ['ciclo_id', 'alvo', 'ref_id', 'em'], cva_documentos: ['ciclo_id', 'titulo']
  };
  /** Unidade que gera o pacote (configurada em Mais ▸ Exportar / importar). */
  function origem() { var a = w.Org && w.Org.ativa(); return { sigla: a ? a.codigo : '', nome: a ? a.nome : '' }; }   // a unidade de origem do pacote é a organização ativa
  DB.migracao('pacote-001-importacoes', function () {
    DB.db.run("CREATE TABLE IF NOT EXISTS importacoes (id INTEGER PRIMARY KEY AUTOINCREMENT, em TEXT DEFAULT (datetime('now','localtime')), unidade TEXT DEFAULT '', unidade_nome TEXT DEFAULT '', arquivo TEXT DEFAULT '', modo TEXT DEFAULT '', gerado_em TEXT DEFAULT '', resumo TEXT DEFAULT '')");
  });
  var GENERICOS_CICLO = { 'ciclo_id': 'ciclos_estrategicos' };
  /** Tabelas só deste computador: controle de versões do esquema, registro de importações e trilha de auditoria. Nunca entram em pacotes. */
  var LOCAIS = ['schema_versoes', 'importacoes', 'sec_auditoria', 'sec_usuarios', 'sec_acesso', 'sec_retomada', 'organizacoes', 'org_arquivo', 'vig_selecao'];
  var OBSOLETA = /^exc_/;   // módulo de avaliação de excelência, retirado: tabelas de bancos antigos não são importadas
  function tabelas() { return DB.all("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").map(function (t) { return t.name; }); }
  function colunas(t) { return DB.all('PRAGMA table_info(' + DB.ident(t) + ')').map(function (c) { return c.name; }); }
  function pai(t, c) {
    if (LOGICAS[t + '.' + c]) return LOGICAS[t + '.' + c];
    var fk = DB.all('PRAGMA foreign_key_list(' + DB.ident(t) + ')').filter(function (f) { return f.from === c; })[0];
    if (fk) return fk.table;
    if (LOGICAS['*.' + c]) return LOGICAS['*.' + c];
    if (GENERICOS_CICLO[c]) return GENERICOS_CICLO[c];
    return null;
  }
  function ordenar(ts) {
    var dep = {}, out = [], vis = {};
    ts.forEach(function (t) { dep[t] = colunas(t).map(function (c) { return pai(t, c); }).filter(function (p) { return p && p !== t && ts.indexOf(p) >= 0; }); });
    function v(t) { if (vis[t]) return; vis[t] = 1; dep[t].forEach(v); out.push(t); }
    ts.forEach(v); return out;
  }

  function coletar(ignorar) {
    var o = { formato: FORMATO, versao: VERSAO, aplicativo: 'Valor-E ' + (w.APP_VERSAO || ''), gerado_em: new Date().toISOString(), unidade: origem().sigla, unidade_nome: origem().nome, tabelas: {}, seguranca: { integridade: 'sha256' } };
    tabelas().forEach(function (t) {
      if (LOCAIS.indexOf(t) >= 0 || OBSOLETA.test(t) || (ignorar && ignorar.indexOf(t) >= 0)) return;
      if (!/^[a-z0-9_]+$/i.test(t)) return; // só nomes de tabela seguros
      var cs = colunas(t).filter(function (c) { return /^[a-z0-9_]+$/i.test(c); });
      o.tabelas[t] = { colunas: cs, linhas: DB.all('SELECT * FROM ' + DB.ident(t)).map(function (r) { return cs.map(function (c) { return r[c]; }); }) };
    });
    return o;
  }

  /* ===== Exportação segmentada: Processos | Projetos | Riscos | Indicadores (os vínculos acompanham) ===== */
  var ESCOPOS = { itens: 'Itens selecionados', cadeia: 'Cadeia de Valor Agregado', mapa: 'Planejamento Estratégico (inclui Valor Estratégico)' };
  var FILHAS_RISCO = [['fatores', 'risco_id'], ['planos', 'risco_id'], ['monitoramentos', 'risco_id'], ['revisoes', 'risco_id']];
  var FILHAS_IND = [['indicador_itens', 'indicador_id'], ['indicador_comp', 'indicador_id'], ['ind_ciclos', 'indicador_id'], ['lanc_ind', 'indicador_id'], ['lanc_itm', 'indicador_id'], ['ciclos_meta_indicador', 'indicador_id'], ['series_historicas', 'indicador_id'], ['lancamentos_indicador', 'indicador_id'], ['lancamentos_item', 'indicador_id'], ['metas_indicador_ciclo', 'indicador_id'], ['ind_acoes', 'indicador_id'], ['ind_processos', 'indicador_id']];
  function inList(ids) { return '(' + ids.map(function (i) { return parseInt(i, 10) || 0; }).join(',') + ')'; }
  function existe(t) { return tabelas().indexOf(t) >= 0; }
  /** Lista os registros de cada escopo para a tela de seleção. */
  function listarCadeias() {
    try { return DB.all("SELECT DISTINCT COALESCE(cadeia,'Principal') AS nome FROM cva_ciclos ORDER BY nome").map(function (r) { return r.nome; }); }
    catch (e) { return ['Principal']; }
  }
  function listarMapas() {
    try { return DB.all('SELECT id, nome FROM me_mapas ORDER BY nome, id'); } catch (e) { return []; }
  }
  function listar(esc) { return []; }
  function coletarSeg(esc, ids) {
    if (!ESCOPOS[esc]) throw new Error('Módulo desconhecido.');
    var sel = {}; // tabela -> {id: true}
    function pegar(t, where, par) {
      if (!existe(t)) return [];
      /* sql-seguro: where recebe só fragmentos literais e listas inteiras (inList) dos chamadores deste arquivo; valores vão em par */
      var rs = DB.all('SELECT * FROM ' + DB.ident(t) + (where ? ' WHERE ' + where : ''), par || []); sel[t] = sel[t] || {};
      rs.forEach(function (r) { if (r.id !== undefined) sel[t][r.id] = true; else sel[t]['#' + Object.keys(sel[t]).length] = r; });
      return rs;
    }
    function idsDe(rs) { return rs.map(function (r) { return r.id; }); }
    function riscosCom(rs) {
      if (!rs.length) return;
      FILHAS_RISCO.forEach(function (f) { var fr = pegar(f[0], f[1] + ' IN ' + inList(idsDe(rs))); if (f[0] === 'fatores' && fr.length) pegar('controles', 'fator_id IN ' + inList(idsDe(fr))); });
    }
    function indicadoresCom(rs) { if (!rs.length) return; FILHAS_IND.forEach(function (f) { pegar(f[0], f[1] + ' IN ' + inList(idsDe(rs))); }); }
    function ancestraisProcessos(ps) {
      var ms = ps.filter(function (p) { return p.macro_id; }).map(function (p) { return p.macro_id; });
      if (!ms.length) return;
      var mm = pegar('macroprocessos', 'id IN ' + inList(ms));
      var cs = mm.filter(function (m) { return m.ciclo_id; }).map(function (m) { return m.ciclo_id; });
      if (cs.length) pegar('cva_ciclos', 'id IN ' + inList(cs));
    }
    var todos = !ids || !ids.length, vis = {}, EXCL = { config: 1, usuarios: 1, organizacoes: 1, historico: 1, ahp_registros: 1, sec_usuarios: 1, sec_auditoria: 1, sec_acesso: 1, sec_retomada: 1 }, TT = tabelas();
    function numCol(t, c) { var r = DB.all('PRAGMA table_info(' + DB.ident(t) + ')').filter(function (x) { return x.name === c; })[0]; return !!r && numerico(r.type); }
    /** Desce pelos vínculos: tudo que depende (por FK ou vínculo lógico) dos registros já coletados acompanha. */
    function descer(t, rs) {
      vis[t] = vis[t] || {}; rs = rs.filter(function (r) { if (r.id === undefined || vis[t][r.id]) return false; vis[t][r.id] = 1; return true; });
      if (!rs.length) return;
      var lst = inList(idsDe(rs));
      TT.forEach(function (c) {
        if (EXCL[c] || !/^[a-z0-9_]+$/i.test(c)) return;
        colunas(c).forEach(function (col) {
          if (col === 'id' || pai(c, col) !== t || !numCol(c, col)) return;
          if (c === t && col !== 'parent_id') return;
          var fr = pegar(c, col + ' IN ' + lst); if (fr.length) descer(c, fr);
        });
      });
      if (t === 'proj_tarefas') pegar('proj_deps', 'pred_id IN ' + lst + ' OR succ_id IN ' + lst);
    }
    /** Sobe pelos vínculos: os "pais" dos registros coletados (macroprocesso, ciclo, processo, projeto, mapa...) acompanham, sem arrastar os irmãos. */
    function subir() {
      var mudou = true, guarda = 0;
      while (mudou && guarda++ < 12) {
        mudou = false;
        Object.keys(sel).forEach(function (t) {
          colunas(t).forEach(function (col) {
            if (col === 'id' || !numCol(t, col)) return;
            var p = pai(t, col); if (!p || p === t || !existe(p) || EXCL[p]) return;
            var v = []; Object.keys(sel[t]).forEach(function (k) { if (k.charAt(0) === '#') return; var r = DB.one('SELECT ' + DB.ident(col) + ' AS v FROM ' + DB.ident(t) + ' WHERE id = ?', [k]); if (r && r.v) v.push(r.v); });
            v = v.filter(function (x) { return !(sel[p] && sel[p][x]); }); if (!v.length) return;
            var n0 = Object.keys(sel[p] || {}).length; pegar(p, 'id IN ' + inList(v)); if (Object.keys(sel[p] || {}).length > n0) mudou = true;
          });
        });
      }
    }
    if (esc === 'cadeia') {
      var nomeCad = (ids && ids[0] != null && ids[0] !== '') ? String(ids[0]) : '';
      if (!nomeCad) throw new Error('Selecione a cadeia de valor a exportar.');
      var ciclos = pegar('cva_ciclos', "COALESCE(cadeia,'Principal') = ?", [nomeCad]);
      if (!ciclos.length) throw new Error('Nenhum ciclo encontrado para a cadeia "' + nomeCad + '".');
      var idCiclos = idsDe(ciclos);
      var macros = pegar('macroprocessos', 'ciclo_id IN ' + inList(idCiclos));
      var idMacros = idsDe(macros);
      var processos = idMacros.length ? pegar('processos', 'macro_id IN ' + inList(idMacros)) : [];
      var idProcs = idsDe(processos);
      if (idProcs.length) {
        try { pegar('flags', 'processo_id IN ' + inList(idProcs)); } catch (e) {}
        descer('processos', processos);
        var riscos = pegar('riscos', 'processo_id IN ' + inList(idProcs));
        riscosCom(riscos); descer('riscos', riscos);
        var inds = pegar('indicadores', 'processo_id IN ' + inList(idProcs) + (idMacros.length ? ' OR macro_id IN ' + inList(idMacros) : '') + ' OR id IN (SELECT indicador_id FROM ind_processos WHERE processo_id IN ' + inList(idProcs) + ')');
        indicadoresCom(inds); descer('indicadores', inds);
      }
      if (idCiclos.length) {
        try { pegar('cva_validacoes', 'ciclo_id IN ' + inList(idCiclos)); } catch (e) {}
        try { pegar('cva_documentos', 'ciclo_id IN ' + inList(idCiclos)); } catch (e) {}
      }
    } else if (esc === 'mapa') {
      var mid = parseInt(ids && ids[0], 10);
      if (!mid) throw new Error('Selecione o planejamento estratégico a exportar.');
      var mapasR = pegar('me_mapas', 'id = ?', [mid]);
      if (!mapasR.length) throw new Error('Mapa estratégico não encontrado.');
      var pers = pegar('me_perspectivas', 'mapa_id = ?', [mid]);
      var idPers = idsDe(pers);
      if (idPers.length) {
        try { pegar('me_temas', 'perspectiva_id IN ' + inList(idPers)); } catch (e) {}
        pegar('me_objetivos', 'perspectiva_id IN ' + inList(idPers));
      }
      var oeIds = [];
      try {
        oeIds = DB.all('SELECT oe_id FROM me_objetivos WHERE perspectiva_id IN (SELECT id FROM me_perspectivas WHERE mapa_id = ?)', [mid])
          .map(function (r) { return r.oe_id; }).filter(Boolean);
      } catch (e) { oeIds = []; }
      if (oeIds.length) {
        pegar('objetivos_estrategicos', 'id IN ' + inList(oeIds));
        try { pegar('estrategias_oe', 'objetivo_id IN ' + inList(oeIds)); } catch (e) {}
        try { pegar('acoes_estrategicas', 'objetivo_id IN ' + inList(oeIds)); } catch (e) {}
        try { pegar('iniciativa_processos', 'iniciativa_id IN (SELECT i.id FROM iniciativas_estrategicas i JOIN acoes_estrategicas a ON a.id = i.acao_id WHERE a.objetivo_id IN ' + inList(oeIds) + ')'); } catch (e) {}
        try {
          var ocs = pegar('objetivo_capacidades', 'objetivo_id IN ' + inList(oeIds));
          var capIds = ocs.map(function (r) { return r.capacidade_id; }).filter(Boolean);
          if (capIds.length) {
            pegar('capacidades', 'id IN ' + inList(capIds));
            var dims = pegar('fatores_determinantes', 'capacidade_id IN ' + inList(capIds));
            var dimIds = idsDe(dims);
            if (dimIds.length) {
              var ifs = pegar('indicador_fatores', 'fator_id IN ' + inList(dimIds));
              var indIds = ifs.map(function (r) { return r.indicador_id; }).filter(Boolean);
              if (indIds.length) {
                var indsV = pegar('indicadores', 'id IN ' + inList(indIds));
                indicadoresCom(indsV); descer('indicadores', indsV);
              }
            }
          }
        } catch (e) {}
      }
      var projetos = [];
      try {
        projetos = oeIds.length
          ? pegar('projetos', 'mapa_id = ? OR objetivo_id IN ' + inList(oeIds), [mid])
          : pegar('projetos', 'mapa_id = ?', [mid]);
      } catch (e) {
        try { projetos = pegar('projetos', 'mapa_id = ?', [mid]); } catch (e2) { projetos = []; }
      }
      if (projetos.length) {
        descer('projetos', projetos);
        var idProjs = idsDe(projetos);
        try {
          var riscosP = pegar('riscos', 'projeto_id IN ' + inList(idProjs));
          riscosCom(riscosP); descer('riscos', riscosP);
        } catch (e) {}
        var cods = idProjs.map(function (i) { return "'PRJ-PROG-" + (parseInt(i, 10) || 0) + "'"; }).join(',');
        var pg = pegar('indicadores', (cods ? 'codigo IN (' + cods + ') OR ' : '') + 'projeto_id IN ' + inList(idProjs));
        indicadoresCom(pg); descer('indicadores', pg);
      }
      var planosA = [];
      try { planosA = oeIds.length ? pegar('planos_acao', 'mapa_id = ? OR objetivo_id IN ' + inList(oeIds), [mid]) : pegar('planos_acao', 'mapa_id = ?', [mid]); } catch (e) { planosA = []; }
      if (planosA.length) {
        descer('planos_acao', planosA);
        var idPlA = idsDe(planosA), codsA = idPlA.map(function (i) { return "'PA-PROG-" + (parseInt(i, 10) || 0) + "'"; }).join(',');
        try { var riscosA = pegar('riscos', 'plano_acao_id IN ' + inList(idPlA)); riscosCom(riscosA); descer('riscos', riscosA); } catch (e) {}
        try { var indA = pegar('indicadores', 'codigo IN (' + codsA + ') OR plano_acao_id IN ' + inList(idPlA)); indicadoresCom(indA); descer('indicadores', indA); } catch (e) {}
      }
    } else {
      throw new Error('Tipo de exportação não suportado: ' + esc);
    }
    subir();
    var o = { formato: FORMATO, versao: VERSAO, escopo: esc, aplicativo: 'Valor-E ' + (w.APP_VERSAO || ''), gerado_em: new Date().toISOString(), unidade: origem().sigla, unidade_nome: origem().nome, tabelas: {}, seguranca: { integridade: 'sha256' } };
    Object.keys(sel).forEach(function (t) {
      if (!/^[a-z0-9_]+$/i.test(t)) return;
      var cs = colunas(t).filter(function (c) { return /^[a-z0-9_]+$/i.test(c); }), idsT = Object.keys(sel[t]).filter(function (k) { return k.charAt(0) !== '#'; });
      var rows = idsT.length ? DB.all('SELECT * FROM ' + DB.ident(t) + ' WHERE id IN ' + inList(idsT) + ' ORDER BY id') : Object.keys(sel[t]).map(function (k) { return sel[t][k]; });
      if (rows.length) o.tabelas[t] = { colunas: cs, linhas: rows.map(function (r) { return cs.map(function (c) { return r[c]; }); }) };
    });
    return o;
  }

  /* ===== Exportar / importar por itens (fragmentado) ===== */
  var SELEC = { cva_ciclos: 1, macroprocessos: 1, processos: 1, riscos: 1, indicadores: 1, projetos: 1, planos_acao: 1, me_objetivos: 1, objetivos_estrategicos: 1, acoes_estrategicas: 1, estrategias_oe: 1, iniciativas_estrategicas: 1, capacidades: 1 };
  var LIGACOES = { indicador_capacidades: 1, indicador_fatores: 1, objetivo_capacidades: 1 };
  var EXCLUIDAS = { config: 1, usuarios: 1, organizacoes: 1, historico: 1, ahp_registros: 1, sec_usuarios: 1, sec_auditoria: 1, sec_acesso: 1, sec_retomada: 1 };
  function linhasDe(o, t) {
    var X = o.tabelas[t]; if (!X) return [];
    return X.linhas.map(function (l) { var r = {}; X.colunas.forEach(function (c, i) { r[c] = l[i]; }); return r; });
  }
  function igual(a, b) { return a !== null && a !== undefined && a !== '' && String(a) === String(b); }
  /** Árvore de itens selecionáveis a partir de um pacote (o do banco atual ou o de um arquivo). */
  function arvoreItens(o) {
    var L = function (t) { return linhasDe(o, t); };
    function rot(x) { return (x.codigo ? x.codigo + ' — ' : '') + (x.nome || x.titulo || ('#' + x.id)); }
    function no(t, x, f, r) { return { t: t, id: x.id, r: r || rot(x), f: f || [] }; }
    function filtro(rs, col, v) { return rs.filter(function (x) { return igual(x[col], v); }); }
    var G = [];
    // 1. Cadeia de valor: cadeia → ciclo → macroprocesso → processo
    var ciclos = L('cva_ciclos'), macros = L('macroprocessos'), procs = L('processos'), cad = {};
    ciclos.forEach(function (c) { var k = c.cadeia || 'Principal'; (cad[k] = cad[k] || []).push(c); });
    var fc = Object.keys(cad).sort().map(function (k) {
      return { r: 'Cadeia: ' + k, f: cad[k].map(function (c) {
        return no('cva_ciclos', c, filtro(macros, 'ciclo_id', c.id).map(function (m) {
          return no('macroprocessos', m, filtro(procs, 'macro_id', m.id).map(function (p) { return no('processos', p); }), (m.tipo ? m.tipo + ' · ' : '') + m.nome);
        }), c.nome || ('Ciclo ' + c.id));
      }) };
    });
    var semMacro = procs.filter(function (p) { return !p.macro_id; });
    if (semMacro.length) fc.push({ r: 'Processos sem macroprocesso', f: semMacro.map(function (p) { return no('processos', p); }) });
    G.push({ r: 'Cadeia de Valor e Processos', f: fc });
    // 2. Mapa estratégico: mapa → objetivo → ação → iniciativa
    var mapas = L('me_mapas'), pers = L('me_perspectivas'), mobj = L('me_objetivos'), oes = L('objetivos_estrategicos'), acs = L('acoes_estrategicas'), inis = L('iniciativas_estrategicas'), usados = {};
    function nodeObj(oe) {
      return no('objetivos_estrategicos', oe, filtro(acs, 'objetivo_id', oe.id).map(function (a) {
        return no('acoes_estrategicas', a, filtro(inis, 'acao_id', a.id).map(function (i) { return no('iniciativas_estrategicas', i); }));
      }));
    }
    var fm = mapas.map(function (m) {
      var filhos = [];
      filtro(pers, 'mapa_id', m.id).forEach(function (p) { filtro(mobj, 'perspectiva_id', p.id).forEach(function (mo) { var oe = oes.filter(function (x) { return igual(x.id, mo.oe_id) && !usados[m.id + ':' + x.id]; })[0]; if (oe) { usados[m.id + ':' + oe.id] = 1; usados['*' + oe.id] = 1; filhos.push(nodeObj(oe)); } }); });
      return no('me_mapas', m, filhos, 'Mapa: ' + m.nome);
    });
    var soltos = oes.filter(function (x) { return !usados['*' + x.id]; });
    if (soltos.length) fm.push({ r: 'Objetivos fora de mapas', f: soltos.map(nodeObj) });
    G.push({ r: 'Planejamento Estratégico (objetivos, ações e iniciativas)', f: fm });
    // 3-6. listas planas
    function lista(titulo, t, extra) { var rs = L(t); if (extra) rs = rs.filter(extra); G.push({ r: titulo, f: rs.map(function (x) { return no(t, x); }) }); }
    lista('Riscos', 'riscos'); lista('Indicadores', 'indicadores', function (x) { return !/^(PRJ|PA)-PROG-/.test(String(x.codigo || '')); }); lista('Capacidades (Valor Estratégico)', 'capacidades');
    return G;
  }
  function contaFolhas(n) { return n.t ? 1 : 0 + (n.f || []).reduce(function (s, x) { return s + contaFolhas(x); }, 0); }
  function htmlNo(n) {
    var inp = n.t ? '<input type="checkbox" class="xi-ck" data-t="' + E.esc(n.t) + '" data-i="' + E.esc(String(n.id)) + '"> ' : '<input type="checkbox" class="xi-ck xi-grp"> ';
    if (!n.f || !n.f.length) return '<div class="xi-leaf"><label>' + inp + E.esc(n.r) + '</label></div>';
    return '<details class="xi-no"><summary><label data-on-click="event.stopPropagation()">' + inp + '<b>' + E.esc(n.r) + '</b></label></summary><div class="xi-fil">' + n.f.map(htmlNo).join('') + '</div></details>';
  }
  function itensUI(id, o) {
    var box = document.getElementById(id); if (!box) return;
    var G = arvoreItens(o), vazio = true;
    box.innerHTML = G.map(function (g) { if (g.f.length) vazio = false; return g.f.length ? htmlNo(g) : ''; }).join('') || '<p class="text-muted small mb-0">Nada para listar.</p>';
    box.onchange = function (e) {
      var el = e.target; if (!el || !el.classList || !el.classList.contains('xi-ck')) return;
      var cont = el.closest('details'); if (cont) Array.prototype.forEach.call(cont.querySelectorAll('.xi-fil .xi-ck'), function (c) { c.checked = el.checked; });
      // marca/desmarca o "pai" conforme os filhos
      var d = cont ? cont.parentNode.closest('details') : el.closest('details');
      while (d) { var sm = d.querySelector('summary .xi-ck'), fl = d.querySelectorAll('.xi-fil .xi-ck'), todos = true, algum = false; Array.prototype.forEach.call(fl, function (c) { if (c.checked) algum = true; else todos = false; }); if (sm) { sm.checked = todos && fl.length > 0; sm.indeterminate = algum && !todos; } d = d.parentNode.closest('details'); }
    };
  }
  function itensMarcados(id) {
    return Array.prototype.map.call(document.querySelectorAll('#' + id + ' .xi-ck[data-t]:checked'), function (c) { return { t: c.getAttribute('data-t'), id: c.getAttribute('data-i') }; });
  }
  /** Recorta um pacote: os itens marcados + seus dados próprios (descendentes não selecionáveis) + os "pais" necessários (sem irmãos). */
  function filtrarPacote(o, seeds) {
    var T = {}, sel = {}, fila = [], ancs = [], ix = {};
    Object.keys(o.tabelas).forEach(function (t) { if (!/^[a-z0-9_]+$/i.test(t) || EXCLUIDAS[t]) return; T[t] = linhasDe(o, t); });
    function chave(t, r) { return (r.id !== undefined && r.id !== null) ? 'i' + r.id : 'p' + T[t].indexOf(r); }
    function add(t, r) { sel[t] = sel[t] || {}; var k = chave(t, r); if (sel[t][k]) return false; sel[t][k] = r; return true; }
    function indice(t, col) { var k = t + '.' + col; if (!ix[k]) { var m = {}; T[t].forEach(function (r) { var v = r[col]; if (v !== null && v !== undefined && v !== '') (m[v] = m[v] || []).push(r); }); ix[k] = m; } return ix[k]; }
    function porId(t, v) { var m = indice(t, 'id'); return (m[v] || [])[0]; }
    function semente(t, r) { if (add(t, r)) fila.push([t, r]); }
    seeds.forEach(function (s) { if (T[s.t]) { var r = porId(s.t, s.id); if (r) semente(s.t, r); } });
    // indicador de progresso de cada projeto escolhido
    if (T.indicadores && T.projetos) Object.keys(sel.projetos || {}).forEach(function (k) { var pid = sel.projetos[k].id; (T.indicadores).forEach(function (r) { if (String(r.codigo) === 'PRJ-PROG-' + pid) semente('indicadores', r); }); });
    if (T.indicadores && T.planos_acao) Object.keys(sel.planos_acao || {}).forEach(function (k) { var pid = sel.planos_acao[k].id; (T.indicadores).forEach(function (r) { if (String(r.codigo) === 'PA-PROG-' + pid) semente('indicadores', r); }); });
    // indicadores e riscos vinculados a processo, projeto, plano de ação ou macroprocesso acompanham o item selecionado
    [['processos', 'processo_id'], ['projetos', 'projeto_id'], ['planos_acao', 'plano_acao_id'], ['macroprocessos', 'macro_id']].forEach(function (v) {
      if (!T[v[0]]) return;
      Object.keys(sel[v[0]] || {}).forEach(function (k) {
        var id0 = sel[v[0]][k].id;
        ['indicadores', 'riscos'].forEach(function (tt) { if (T[tt]) (indice(tt, v[1])[id0] || []).forEach(function (r) { semente(tt, r); }); });
        if (v[0] === 'processos' && T.ind_processos && T.indicadores) (indice('ind_processos', 'processo_id')[id0] || []).forEach(function (lg) { var ir = porId('indicadores', lg.indicador_id); if (ir) semente('indicadores', ir); });
      });
    });
    // objetivo escolhido leva a sua posição no mapa (perspectiva/tema/mapa sobem como "pais")
    if (T.me_objetivos) Object.keys(sel.objetivos_estrategicos || {}).forEach(function (k) { var oid = sel.objetivos_estrategicos[k].id; T.me_objetivos.forEach(function (r) { if (igual(r.oe_id, oid) && add('me_objetivos', r)) ancs.push(['me_objetivos', r]); }); });
    // descer: dados próprios (tabelas que não são itens selecionáveis)
    while (fila.length) {
      var it = fila.shift(), t = it[0], r = it[1];
      Object.keys(T).forEach(function (c) {
        if (SELEC[c] || LIGACOES[c]) return;
        Object.keys(T[c][0] || {}).forEach(function (col) {
          if (col === 'id' || pai(c, col) !== t) return;
          if (c === t && col !== 'parent_id') return;
          (indice(c, col)[r.id] || []).forEach(function (f) { semente(c, f); });
        });
      });
      if (t === 'proj_tarefas' && T.proj_deps) T.proj_deps.forEach(function (d) { if (igual(d.pred_id, r.id) || igual(d.succ_id, r.id)) semente('proj_deps', d); });
    }
    Object.keys(sel).forEach(function (t) { Object.keys(sel[t]).forEach(function (k) { ancs.push([t, sel[t][k]]); }); });
    // subir: pais de tudo que foi coletado (macroprocesso, ciclo, mapa, ação, projeto...), sem arrastar os irmãos
    while (ancs.length) {
      var a = ancs.shift(), ta = a[0], ra = a[1];
      Object.keys(ra).forEach(function (col) {
        if (col === 'id' || ra[col] === null || ra[col] === '' || ra[col] === undefined) return;
        var p = pai(ta, col); if (!p || !T[p] || EXCLUIDAS[p] || (p === ta && col !== 'parent_id')) return;
        var pr = porId(p, ra[col]); if (pr && add(p, pr)) ancs.push([p, pr]);
      });
    }
    // tabelas de ligação (indicador↔capacidade, indicador↔dimensão, objetivo↔capacidade): só se os dois lados foram escolhidos
    Object.keys(LIGACOES).forEach(function (c) {
      if (!T[c]) return;
      T[c].forEach(function (r) {
        var ok = true, tem = false;
        Object.keys(r).forEach(function (col) { var p = col === 'id' ? null : pai(c, col); if (p && T[p] && r[col] !== null && r[col] !== '') { tem = true; var k = 'i' + r[col]; if (!(sel[p] && sel[p][k])) ok = false; } });
        if (ok && tem) add(c, r);
      });
    });
    var out = { formato: FORMATO, versao: VERSAO, escopo: 'itens', aplicativo: o.aplicativo || ('Valor-E ' + (w.APP_VERSAO || '')), gerado_em: o.gerado_em || '', unidade: o.unidade || '', unidade_nome: o.unidade_nome || '', tabelas: {}, seguranca: { integridade: 'sha256' } };
    Object.keys(sel).forEach(function (t) {
      var X = o.tabelas[t], ks = sel[t], linhas = [];
      T[t].forEach(function (r, i) { if (ks[chave(t, r)]) linhas.push(X.linhas[i]); });
      if (linhas.length) out.tabelas[t] = { colunas: X.colunas, linhas: linhas };
    });
    return out;
  }
  function parsePacote(txt) {
    if (w.SEC) SEC.validateImportText(txt);
    var o = null;
    if (txt.trim().charAt(0) === '<') o = deXml(txt); else { try { o = JSON.parse(txt); } catch (e) { throw new Error('Arquivo inválido.'); } }
    if (!o || (o.formato !== FORMATO && o.formato !== 'nomika-pacote') || !o.tabelas) throw new Error('Arquivo não reconhecido como pacote do Valor-E.');
    if (w.SEC && SEC.sanitizarObjeto) o = SEC.sanitizarObjeto(o);
    if (w.SEC && SEC.validarPacote) SEC.validarPacote(o);
    Object.keys(o.tabelas).forEach(function (t) { if (!/^[a-z0-9_]+$/i.test(t) || /^(__proto__|constructor|prototype|sec_.*)$/i.test(t)) throw new Error('Pacote rejeitado: nome de tabela inválido (' + t + ').'); });
    return o;
  }
  var PKG_LIDO = null;
  function bytesParaB64(u) { var s = '', n = 0x8000; for (var i = 0; i < u.length; i += n) s += String.fromCharCode.apply(null, u.subarray(i, i + n)); return btoa(s); }
  function jsonStr(o) { return JSON.stringify(o, function (k, v) { return (v instanceof Uint8Array) ? { __b64: bytesParaB64(v) } : v; }); }
  function xesc(s) { return String(s).replace(/[&<>"\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, function (c) { return c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '"' ? '&quot;' : ''; }); }
  function xml(o) {
    var s = '<?xml version="1.0" encoding="UTF-8"?>\n<axia-pacote formato="' + FORMATO + '" versao="' + VERSAO + '"' + (o.escopo ? ' escopo="' + o.escopo + '"' : '') + ' gerado_em="' + o.gerado_em + '"' + (o.unidade ? ' unidade="' + xesc(o.unidade) + '"' : '') + (o.unidade_nome ? ' unidade_nome="' + xesc(o.unidade_nome) + '"' : '') + (o.aplicativo ? ' aplicativo="' + xesc(o.aplicativo) + '"' : '') + '>\n';
    Object.keys(o.tabelas).forEach(function (t) {
      var T = o.tabelas[t]; s += '  <tabela nome="' + t + '" colunas="' + xesc(T.colunas.join(',')) + '">\n';
      T.linhas.forEach(function (l) { s += '    <linha>' + l.map(function (v) { return v === null || v === undefined ? '<c n="1"/>' : (v instanceof Uint8Array ? '<c b="1">' + bytesParaB64(v) + '</c>' : '<c>' + xesc(v) + '</c>'); }).join('') + '</linha>\n'; });
      s += '  </tabela>\n';
    });
    return s + '</axia-pacote>\n';
  }
  function deXml(txt) {
    var d = new DOMParser().parseFromString(txt, 'application/xml');
    if (d.getElementsByTagName('parsererror').length) throw new Error('O arquivo não é um XML válido.');
    var r = d.documentElement; if (r.nodeName !== 'axia-pacote' && r.nodeName !== 'nomika-pacote') return null;
    var o = { formato: FORMATO, versao: r.getAttribute('versao'), escopo: r.getAttribute('escopo') || null, gerado_em: r.getAttribute('gerado_em') || '', unidade: r.getAttribute('unidade') || '', unidade_nome: r.getAttribute('unidade_nome') || '', aplicativo: r.getAttribute('aplicativo') || '', tabelas: {} };
    Array.prototype.forEach.call(r.getElementsByTagName('tabela'), function (t) {
      var cs = (t.getAttribute('colunas') || '').split(',');
      o.tabelas[t.getAttribute('nome')] = { colunas: cs, linhas: Array.prototype.map.call(t.getElementsByTagName('linha'), function (l) {
        return Array.prototype.map.call(l.getElementsByTagName('c'), function (c) { if (c.getAttribute('n')) return null; if (c.getAttribute('b')) return { __b64: c.textContent }; return c.textContent; });
      }) };
    });
    return o;
  }
  function numerico(def) { return /INT|REAL|NUM|FLOA|DOUB/i.test(def || ''); }
  var ROTULOS = ['nome', 'titulo', 'descricao', 'tarefa', 'elemento', 'parecer', 'acao', 'codigo', 'mes_ano', 'data', 'chave'];
  function rotuloLinha(reg) {
    var cod = reg.codigo ? String(reg.codigo) : '', txt = '';
    for (var i = 0; i < ROTULOS.length; i++) { var v = reg[ROTULOS[i]]; if (v !== null && v !== undefined && String(v).trim() !== '' && ROTULOS[i] !== 'codigo') { txt = String(v).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(); break; } }
    if (txt.length > 70) txt = txt.slice(0, 70) + '…';
    return (cod && txt ? cod + ' — ' + txt : (cod || txt || ('#' + (reg.id !== undefined ? reg.id : '?'))));
  }
  function norm(v) { if (v === null || v === undefined) return ''; if (v instanceof Uint8Array) return 'blob:' + v.length; return String(v); }
  /** opc.simular: executa tudo dentro de uma transação e DESFAZ no fim (prévia fiel, sem alterar o banco).
   *  opc.decisoes: { 'tabela#idNoArquivo': 'manter' } — itens que existem nos dois lados e o usuário quer manter como estão. */
  var RICO_P = { indicadores: ['plano_html', 'analise_html'], ind_acoes: ['acao_html', 'como_html'], plano_acao_itens: ['acao_html', 'como_html'], planos_acao: ['descricao'], va_planos: ['o_que', 'como'], pg_plano: ['perfil_texto'], pg_partes: ['necessidades', 'valor'], pg_valores: ['descricao'], pg_swot: ['texto'] }, TXT_P = { va_planos: ['titulo', 'por_que', 'onde', 'quem', 'resultado', 'observacao', 'quanto'], ind_acoes: ['responsavel'], pg_plano: ['missao', 'visao', 'org_nome', 'ciclo', 'unidade', 'versao', 'aprovacao', 'ano_inst', 'setor', 'produtos', 'abrangencia'], pg_partes: ['parte'], pg_valores: ['nome'], pg_org_nos: ['nome'] };
  /** Ações importadas chegam com <p> … </p>: remove essas marcas dos campos de ação. */
  function LIMPA_P(t, reg) {
    if (!w.SisrelHtml) return;
    var OQUE = { plano_html: 1, acao_html: 1, o_que: 1 };
    (RICO_P[t] || []).forEach(function (c) { if (typeof reg[c] === 'string') reg[c] = w.SisrelHtml.limparPlano(reg[c], true, !!OQUE[c]); });
    (TXT_P[t] || []).forEach(function (c) { if (typeof reg[c] === 'string') reg[c] = w.SisrelHtml.limparPlano(reg[c], false, false); });
  }
  function aplicar(o, modo, opc) {
    opc = opc || {}; var decisoes = opc.decisoes || {};
    var res = { tabelas: {}, atualizados: {}, iguais: {}, mantidos: {}, difere: [], amostraNovos: {}, avisos: [] };
    if (!o || (o.formato !== FORMATO && o.formato !== 'nomika-pacote') || !o.tabelas) throw new Error('Arquivo não reconhecido como pacote do Valor-E.');
    if (o.escopo && modo === 'substituir') throw new Error('Pacote parcial (' + (ESCOPOS[o.escopo] || o.escopo) + ') só pode ser importado no modo Mesclar.');
    var existentes = tabelas().filter(function (t) { return LOCAIS.indexOf(t) < 0 && !OBSOLETA.test(t) && !(opc.ignorar && opc.ignorar.indexOf(t) >= 0); }), nomes = ordenar(Object.keys(o.tabelas).filter(function (t) { return existentes.indexOf(t) >= 0; }));
    Object.keys(o.tabelas).forEach(function (t) { if (existentes.indexOf(t) < 0 && LOCAIS.indexOf(t) < 0 && !OBSOLETA.test(t)) res.avisos.push('Tabela desconhecida ignorada: ' + t); });
    var mapa = {}; DB.db.run('PRAGMA foreign_keys = OFF');
    try {
      DB.db.run('BEGIN');
      if (modo === 'substituir') existentes.forEach(function (t) { DB.db.run('DELETE FROM ' + DB.ident(t)); });
      nomes.forEach(function (t) {
        var T = o.tabelas[t], cols = colunas(t), tipos = {}; DB.all('PRAGMA table_info(' + DB.ident(t) + ')').forEach(function (c) { tipos[c.name] = c.type; });
        var temId = cols.indexOf('id') >= 0, n = 0, at = 0, pais = {}; cols.forEach(function (c) { pais[c] = pai(t, c); });
        mapa[t] = mapa[t] || {};
        T.linhas.forEach(function (l) {
          var reg = {}; T.colunas.forEach(function (c, i) { if (cols.indexOf(c) >= 0) { var v = l[i]; reg[c] = (v && typeof v === 'object' && v.__b64 !== undefined) ? (function (b) { var s = atob(b), u = new Uint8Array(s.length); for (var k = 0; k < s.length; k++) u[k] = s.charCodeAt(k); return u; })(v.__b64) : v; } });
          LIMPA_P(t, reg);
          var antigo = reg.id;
          if (modo === 'mesclar') {
            cols.forEach(function (c) {
              if (c === 'id' || !pais[c] || reg[c] === null || reg[c] === undefined || reg[c] === '') return;
              if (o.escopo && !o.tabelas[pais[c]] && tipos[c] !== undefined && numerico(tipos[c])) { reg[c] = null; return; } // pai fora do pacote parcial
              var m = mapa[pais[c]]; if (!m) return;
              var novo = m[reg[c]]; reg[c] = novo !== undefined ? (numerico(tipos[c]) ? novo : String(novo)) : (numerico(tipos[c]) ? null : reg[c]);
            });
            if (t === 'cva_ciclos' && !reg.cadeia) reg.cadeia = 'Principal';
            if (t === 'config') { if (DB.one('SELECT 1 AS x FROM config WHERE chave = ?', [reg.chave])) return; }
            if (t === 'organizacoes' || t === 'usuarios') return;
            if (t === 'ahp_registros' || t === 'historico') return;
            // já existe? então atualiza (chave natural — evita duplicar)
            var ch = CHAVES[t], ex = null;
            if (temId) {
              // Indicadores: prioriza código (único); senão nome + processo
              if (t === 'indicadores') {
                if (reg.codigo) {
                  ex = DB.one('SELECT id FROM indicadores WHERE codigo IS ? COLLATE NOCASE', [String(reg.codigo)]);
                }
                if (!ex && reg.nome) {
                  if (reg.processo_id != null && reg.processo_id !== '') {
                    ex = DB.one('SELECT id FROM indicadores WHERE nome IS ? COLLATE NOCASE AND processo_id IS ?', [String(reg.nome), reg.processo_id]);
                  } else {
                    ex = DB.one("SELECT id FROM indicadores WHERE nome IS ? COLLATE NOCASE AND (processo_id IS NULL OR processo_id = 0 OR processo_id = '')", [String(reg.nome)]);
                  }
                }
              } else if (t === 'riscos') {
                if (reg.codigo) {
                  ex = DB.one('SELECT id FROM riscos WHERE codigo IS ? COLLATE NOCASE', [String(reg.codigo)]);
                }
                if (!ex && reg.nome) {
                  ex = DB.one('SELECT id FROM riscos WHERE nome IS ? COLLATE NOCASE', [String(reg.nome)]);
                }
              } else if (t === 'capacidades' && reg.codigo) {
                ex = DB.one('SELECT id FROM capacidades WHERE codigo IS ? COLLATE NOCASE', [String(reg.codigo)]);
              } else if (t === 'objetivos_estrategicos' && reg.codigo) {
                ex = DB.one('SELECT id FROM objetivos_estrategicos WHERE codigo IS ? COLLATE NOCASE', [String(reg.codigo)]);
              } else if (ch) {
                var kk = ch.filter(function (c) { return cols.indexOf(c) >= 0; });
                if (kk.length && kk.some(function (c) { return reg[c] !== null && reg[c] !== undefined && reg[c] !== ''; })) {
                  ex = DB.one('SELECT id FROM ' + DB.ident(t) + ' WHERE ' + kk.map(function (c) { return DB.ident(c) + ' IS ? COLLATE NOCASE'; }).join(' AND '), kk.map(function (c) { return reg[c] === undefined ? null : reg[c]; }));
                }
              }
            }
            if (ex) {
              var up = Object.keys(reg).filter(function (c) { return c !== 'id' && c !== 'criado_em' && !(t === 'riscos' && c === 'codigo'); });
              var atual = DB.one('SELECT * FROM ' + DB.ident(t) + ' WHERE id = ?', [ex.id]) || {}, dif = [];
              up.forEach(function (c) { if (norm(atual[c]) !== norm(reg[c])) dif.push({ c: c, local: atual[c], arquivo: reg[c] }); });
              mapa[t][antigo] = ex.id;
              if (!dif.length) { res.iguais[t] = (res.iguais[t] || 0) + 1; return; }
              if (res.difere.length < 3000) res.difere.push({ t: t, id: antigo, rotulo: rotuloLinha(atual.id !== undefined ? atual : reg), n: dif.length, campos: dif.slice(0, 4).map(function (d) { return { c: d.c, local: norm(d.local), arquivo: norm(d.arquivo) }; }) });
              if (decisoes[t + '#' + antigo] === 'manter') { res.mantidos[t] = (res.mantidos[t] || 0) + 1; return; }
              try {
                if (up.length) DB.db.run('UPDATE ' + DB.ident(t) + ' SET ' + up.map(function (c) { return DB.ident(c) + ' = ?'; }).join(', ') + ' WHERE id = ?', up.map(function (c) { return reg[c]; }).concat([ex.id]));
                mapa[t][antigo] = ex.id; at++;
              } catch (e) { if (res.avisos.length < 12) res.avisos.push(t + ': ' + MsgErro.texto(e)); }
              return;
            }
            if (t === 'riscos' && reg.codigo && !E.codigoRiscoLivre(reg.codigo)) reg.codigo = E.proximoCodigoRisco();
            if (temId) delete reg.id;
          }
          var ks = Object.keys(reg);
          try {
            DB.db.run('INSERT INTO ' + DB.ident(t) + ' (' + ks.map(DB.ident).join(',') + ') VALUES (' + ks.map(function () { return '?'; }).join(',') + ')', ks.map(function (c) { return reg[c]; }));
            if (temId) mapa[t][antigo] = modo === 'mesclar' ? DB.one('SELECT last_insert_rowid() AS i').i : antigo;
            n++;
            if (opc.simular) { var am = res.amostraNovos[t] = res.amostraNovos[t] || []; if (am.length < 6) am.push(rotuloLinha(reg)); }
          } catch (e) { if (res.avisos.length < 12) res.avisos.push(t + ': ' + MsgErro.texto(e)); }
        });
        res.tabelas[t] = n; res.atualizados[t] = at;
      });
      // indicadores de progresso de projetos: o código acompanha o novo id do projeto
      if (modo === 'mesclar' && (mapa.projetos || mapa.planos_acao) && mapa.indicadores && o.tabelas.indicadores) {
        var ic = o.tabelas.indicadores.colunas, ii = ic.indexOf('id'), ik = ic.indexOf('codigo'), mv = [];
        o.tabelas.indicadores.linhas.forEach(function (l) { var mm = /^(PRJ-PROG|PA-PROG)-(\d+)$/.exec(String(l[ik] || '')), mt = mm && (mm[1] === 'PA-PROG' ? mapa.planos_acao : mapa.projetos); if (mm && mt && mt[mm[2]] !== undefined && mapa.indicadores[l[ii]] !== undefined) mv.push([mapa.indicadores[l[ii]], mm[1] + '-' + mt[mm[2]]]); });
        mv.forEach(function (p, k) { DB.db.run('UPDATE indicadores SET codigo = ? WHERE id = ?', ['~tmp' + k, p[0]]); });
        mv.forEach(function (p, k) { var outro = DB.one('SELECT id FROM indicadores WHERE codigo = ? AND id != ?', [p[1], p[0]]); if (outro) DB.db.run('DELETE FROM indicadores WHERE id = ?', [outro.id]); DB.db.run('UPDATE indicadores SET codigo = ? WHERE id = ?', [p[1], p[0]]); });
      }
      try { DB.db.run('INSERT OR IGNORE INTO ind_processos (indicador_id, processo_id) SELECT id, processo_id FROM indicadores WHERE processo_id IS NOT NULL'); } catch (eIp) { /* tabela ausente em base antiga */ }
      // vínculos que apontam para tabelas importadas depois (ex.: processos.validado_ciclo_id) já foram resolvidos pela ordem topológica
      DB.db.run(opc.simular ? 'ROLLBACK' : 'COMMIT');
    } catch (e) { try { DB.db.run('ROLLBACK'); } catch (x) {} DB.db.run('PRAGMA foreign_keys = ON'); throw e; }
    DB.db.run('PRAGMA foreign_keys = ON'); if (!opc.simular) DB.sujo();
    return res;
  }

  /* ===== Prévia da importação: mostra o que será criado, o que já é igual e o que difere, e deixa escolher ===== */
  var NOMES_TAB = { riscos: 'Riscos', fatores: 'Fatores de risco', controles: 'Controles', planos: 'Planos de tratamento', monitoramentos: 'Monitoramentos', revisoes: 'Revisões de risco', processos: 'Processos', flags: 'Bandeiras do diagrama', macroprocessos: 'Macroprocessos', cva_ciclos: 'Ciclos da Cadeia de Valor', projetos: 'Projetos', proj_tarefas: 'Tarefas de projeto', proj_deps: 'Dependências', proj_recursos: 'Recursos de projeto', proj_baseline: 'Linhas de base', indicadores: 'Indicadores', ind_ciclos: 'Metas dos indicadores', lanc_ind: 'Lançamentos de indicador', lanc_itm: 'Lançamentos de itens', indicador_itens: 'Itens de indicador', capacidades: 'Capacidades', fatores_determinantes: 'Dimensões', objetivos_estrategicos: 'Objetivos estratégicos', acoes_estrategicas: 'Ações estratégicas', iniciativas_estrategicas: 'Iniciativas estratégicas', me_mapas: 'Mapas estratégicos', me_perspectivas: 'Perspectivas', me_temas: 'Temas', me_objetivos: 'Objetivos no mapa', ciclos_estrategicos: 'Ciclos estratégicos', periodos_ciclo: 'Períodos', metas_objetivo_ciclo: 'Metas dos objetivos', metas_indicador_ciclo: 'Metas por ciclo', va_planos: 'Planos 5W2H', planos_intervencao: 'Planos de intervenção', cva_validacoes: 'Validações', cva_documentos: 'Documentos', ciclos_meta_indicador: 'Metas por período', indicador_capacidades: 'Indicador × capacidade', indicador_fatores: 'Indicador × dimensão', lancamentos_indicador: 'Lançamentos por ciclo', lancamentos_item: 'Lançamentos de itens por ciclo', objetivo_capacidades: 'Objetivo × capacidade', series_historicas: 'Séries históricas' };
  var PREV = null;
  function nomeTab(t) { return NOMES_TAB[t] || t; }
  function dataBr(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
  function curto(v) { v = String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' '); return v.length > 38 ? v.slice(0, 38) + '…' : (v === '' ? '(vazio)' : v); }
  function lerPacote(txt) {   // devolve o pacote já validado, ou null se o arquivo é de um formato anterior
    if (w.SEC) SEC.validateImportText(txt);
    var xmlTxt = txt.trim().charAt(0) === '<', o = null;
    if (xmlTxt) o = deXml(txt); else { try { o = JSON.parse(txt); } catch (e) { throw new Error('Arquivo inválido.'); } }
    if (!o || (o.formato !== FORMATO && o.formato !== 'nomika-pacote') || !o.tabelas) return null;
    if (w.SEC && SEC.sanitizarObjeto) o = SEC.sanitizarObjeto(o);
    if (w.SEC && SEC.validarPacote) SEC.validarPacote(o);
    Object.keys(o.tabelas).forEach(function (t) { if (!/^[a-z0-9_]+$/i.test(t) || /^(__proto__|constructor|prototype|sec_.*)$/i.test(t)) throw new Error('Pacote rejeitado: nome de tabela inválido (' + t + ').'); });
    return o;
  }
  function historicoImp() {
    var ls = []; try { ls = DB.all('SELECT * FROM importacoes ORDER BY id DESC LIMIT 8'); } catch (e) {}
    if (!ls.length) return '';
    return '<h6 class="mt-3">Pacotes recebidos (últimos)</h6><div class="table-responsive"><table class="table table-sm small mb-0"><thead><tr><th>Quando</th><th>Origem</th><th>Arquivo</th><th>Resultado</th></tr></thead><tbody>' +
      ls.map(function (r) { return '<tr><td>' + h(r.em) + '</td><td>' + h((r.unidade || '—') + (r.unidade_nome ? ' — ' + r.unidade_nome : '')) + '</td><td>' + h(r.arquivo || '') + '</td><td>' + h(r.resumo || '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function resumoCurto(r) {
    var n = 0, a = 0, i = 0, m = 0; Object.keys(r.tabelas).forEach(function (t) { n += r.tabelas[t] || 0; a += (r.atualizados && r.atualizados[t]) || 0; i += (r.iguais && r.iguais[t]) || 0; m += (r.mantidos && r.mantidos[t]) || 0; });
    return n + ' novo(s), ' + a + ' atualizado(s), ' + i + ' igual(is)' + (m ? ', ' + m + ' mantido(s)' : '');
  }
  function previaMostrar(o, ctx) {
    var box = document.getElementById('pPrevia'); if (!box) return;
    var sim = aplicar(o, 'mesclar', { simular: true }), tabs = Object.keys(o.tabelas).filter(function (t) { return sim.tabelas[t] !== undefined; });
    var linhas = tabs.map(function (t) {
      var novos = sim.tabelas[t] || 0, iguais = sim.iguais[t] || 0, dif = sim.difere.filter(function (d) { return d.t === t; }).length;
      return { t: t, novos: novos, iguais: iguais, dif: dif };
    });
    var semMudanca = linhas.filter(function (l) { return !l.novos && !l.dif; }).length; linhas = linhas.filter(function (l) { return l.novos || l.dif; });
    var tot = linhas.reduce(function (s, l) { s.n += l.novos; s.i += l.iguais; s.d += l.dif; return s; }, { n: 0, i: 0, d: 0 });
    PREV = { o: o, ctx: ctx || {} };
    var cab = '<b>Prévia da importação</b> — nada foi alterado ainda.<div class="small text-muted mb-2">' +
      (o.unidade || o.unidade_nome ? 'Origem: <b>' + h(o.unidade || '') + '</b>' + (o.unidade_nome ? ' — ' + h(o.unidade_nome) : '') + ' · ' : 'Origem não informada no arquivo · ') +
      (o.gerado_em ? 'gerado em ' + h(dataBr(o.gerado_em)) + ' · ' : '') + (ctx && ctx.arquivo ? 'arquivo ' + h(ctx.arquivo) : '') + '</div>';
    var h2 = '<div class="mb-2"><span class="badge text-bg-success">' + tot.n + ' novo(s)</span> <span class="badge text-bg-secondary">' + tot.i + ' já igual(is)</span> <span class="badge ' + (tot.d ? 'text-bg-warning' : 'text-bg-secondary') + '">' + tot.d + ' diferente(s)</span></div>';
    var rodape = semMudanca ? '<div class="small text-muted mb-2">' + semMudanca + ' tipo(s) de conteúdo sem nenhuma mudança (já iguais) não aparecem na lista.</div>' : '';
    var tabela = linhas.length ? '<div class="table-responsive"><table class="table table-sm small mb-2"><thead><tr><th>Conteúdo</th><th class="text-end">Novos</th><th class="text-end">Já iguais</th><th class="text-end">Diferentes</th><th>Exemplos de novos</th></tr></thead><tbody>' +
      linhas.map(function (l) { return '<tr><td>' + h(nomeTab(l.t)) + '</td><td class="text-end">' + l.novos + '</td><td class="text-end">' + l.iguais + '</td><td class="text-end">' + l.dif + '</td><td class="text-muted">' + h((sim.amostraNovos[l.t] || []).slice(0, 3).join(' · ')) + '</td></tr>'; }).join('') + '</tbody></table></div>' + rodape : '<div class="alert alert-info py-2">O arquivo não traz nada que já não esteja neste banco.</div>';
    var dif = '';
    if (sim.difere.length) {
      dif = '<div class="mt-2"><b>Itens que existem nos dois lados e têm valores diferentes</b><div class="small text-muted">Escolha qual vale. Por padrão vale o do arquivo (a importação atualiza o item). Para manter o seu, mude para “Manter o meu”.</div>' +
        '<div class="my-1"><button class="btn btn-sm btn-outline-secondary" data-on-click="Pacote.previaTodos(\'arquivo\')">Usar todos do arquivo</button> <button class="btn btn-sm btn-outline-secondary" data-on-click="Pacote.previaTodos(\'manter\')">Manter todos os meus</button></div>' +
        '<div class="xi-box" style="max-height:320px;overflow:auto"><table class="table table-sm small mb-0"><thead><tr><th>Item</th><th>O que difere (meu → arquivo)</th><th style="width:190px">Vale</th></tr></thead><tbody>' +
        sim.difere.map(function (d) {
          return '<tr><td><span class="text-muted">' + h(nomeTab(d.t)) + '</span><br>' + h(d.rotulo) + '</td><td>' + d.campos.map(function (c) { return '<div><code>' + h(c.c) + '</code>: ' + h(curto(c.local)) + ' → <b>' + h(curto(c.arquivo)) + '</b></div>'; }).join('') + (d.n > d.campos.length ? '<div class="text-muted">e mais ' + (d.n - d.campos.length) + ' campo(s)</div>' : '') + '</td>' +
            '<td><select class="form-select form-select-sm pv-esc" style="min-width:170px" data-k="' + h(d.t + '#' + d.id) + '"><option value="arquivo">Usar o do arquivo</option><option value="manter">Manter o meu</option></select></td></tr>';
        }).join('') + '</tbody></table></div>' + (sim.difere.length >= 3000 ? '<div class="small text-muted">Lista limitada às primeiras 3000 diferenças; as demais seguem a regra “usar o do arquivo”.</div>' : '') + '</div>';
    }
    var av = sim.avisos.length ? '<div class="alert alert-warning py-2 small mt-2">' + sim.avisos.map(h).join('<br>') + '</div>' : '';
    var bot = '<div class="mt-3"><button class="btn btn-warning" data-on-click="Pacote.previaConfirmar()"' + (tot.n || tot.d ? '' : ' disabled') + '><i class="bi bi-check2-circle"></i> Confirmar importação</button> <button class="btn btn-outline-secondary" data-on-click="Pacote.previaCancelar()">Cancelar</button>' +
      '<div class="small text-muted mt-1">Antes de aplicar, o aplicativo guarda um ponto de restauração; se algo sair errado, é possível voltar.</div></div>';
    /* html-seguro: contagens numéricas calculadas na prévia; textos escapados por h() */
    box.innerHTML = '<div class="xi-quadro">' + cab + h2 + tabela + dif + av + bot + '</div>';
    box.scrollIntoView && box.scrollIntoView({ block: 'nearest' });
  }
  /** Saída de dados: seladas com hash e oferecidas COM proteção (padrão) ou, só ao Administrador, em claro. */
  function saida(nome, texto, tipo) {
    if (!(w.SEC && SEC.exportarDados)) { Mapris.baixar(nome, texto, tipo); return Promise.resolve(true); }
    var t = tipo === 'application/json' ? SEC.selarJson(texto) : (tipo === 'application/xml' ? SEC.selarXml(texto) : texto);
    return SEC.exportarDados(nome, t, tipo);
  }
  w.PacoteLimpaP = LIMPA_P;
  var Pacote = w.Pacote = {
    filtrar: filtrarPacote, coletar: coletar, aplicar: aplicar, jsonStr: jsonStr, serializarXml: xml, saida: saida, ler: lerPacote,
    exportarJson: function () {
      var o = coletar(), body = jsonStr(o);
      if (w.SEC && !SEC.tentar('editor')) return;
      if (w.Pontos) Pontos.copiaExterna();
      saida('valore-' + E.hoje() + '.json', body, 'application/json').then(function (ok) { if (ok && w.SEC) SEC.audit('exportar', 'json'); });
    },
    itensUI: itensUI, filtrarPacote: filtrarPacote, arvoreItens: arvoreItens,
    itensMarcar: function (id, v) { Array.prototype.forEach.call(document.querySelectorAll('#' + id + ' .xi-ck'), function (c) { c.checked = v; c.indeterminate = false; }); },
    itensExportar: function (fmt) {
      var res = document.getElementById('segRes');
      try {
        var seeds = itensMarcados('itLista'); if (!seeds.length) throw new Error('Marque ao menos um item.');
        var o = filtrarPacote(coletar(), seeds);
        saida('valore-itens-' + E.hoje() + (fmt === 'json' ? '.json' : '.xml'), fmt === 'json' ? jsonStr(o) : xml(o), fmt === 'json' ? 'application/json' : 'application/xml');
        if (w.SEC) SEC.audit('exportar', 'itens ' + (fmt || 'xml'));
        res.textContent = 'Exportado: ' + seeds.length + ' item(ns) marcado(s) + vínculos necessários.\n' + Object.keys(o.tabelas).map(function (tb) { return tb + ': ' + o.tabelas[tb].linhas.length; }).join('\n');
      } catch (e) { res.textContent = 'Erro: ' + MsgErro.texto(e); }
    },
    itensLer: function (fArg) {
      var f = fArg || document.getElementById('pArq').files[0], box = document.getElementById('itImp'); if (!f) return alert('Escolha um arquivo.');
      if (w.SEC && SEC.ehProtegido(f)) { SEC.desproteger(f).then(function (f2) { Pacote.itensLer(f2); }, function (e) { if (e && e.message !== 'cancelado') alert(MsgErro.texto(e)); }); return; }
      if (w.SEC && !SEC.tentar('editor')) return;
      if (/\.(sqlite|db)$/i.test(f.name)) return alert('Arquivos .sqlite restauram o banco inteiro. Para escolher itens, use um arquivo .json ou .xml exportado pelo Valor-E.');
      var fr = new FileReader(); fr.onload = function () {
        try {
          PKG_LIDO = parsePacote(String(fr.result));
          box.innerHTML = '<div class="xi-quadro"><b>Conteúdo do arquivo</b> — marque o que deseja importar (os itens “acima” e os dados próprios acompanham; o que já existe é atualizado, sem duplicar).' +
            '<div class="my-2"><button class="btn btn-sm btn-outline-secondary" data-on-click="Pacote.itensMarcar(\'itImpLista\',true)">Marcar tudo</button> <button class="btn btn-sm btn-outline-secondary" data-on-click="Pacote.itensMarcar(\'itImpLista\',false)">Limpar</button></div>' +
            '<div id="itImpLista" class="xi-box"></div><div class="mt-2"><button class="btn btn-warning" data-on-click="Pacote.itensImportar()"><i class="bi bi-upload"></i> Importar itens marcados</button></div></div>';
          itensUI('itImpLista', PKG_LIDO);
        } catch (e) { document.getElementById('pRes').textContent = 'Erro: ' + MsgErro.texto(e); }
      }; fr.readAsText(f);
    },
    itensImportar: function () {
      try {
        var seeds = itensMarcados('itImpLista'); if (!seeds.length) throw new Error('Marque ao menos um item.');
        var f = document.getElementById('pArq').files[0];
        var pk = filtrarPacote(PKG_LIDO, seeds); if (w.Org && !Org.rotear(pk)) return;
        previaMostrar(pk, { arquivo: f ? f.name : '', itens: seeds.length });
      } catch (e) { document.getElementById('pRes').textContent = 'Erro: ' + MsgErro.texto(e); }
    },
    previaTodos: function (v) { Array.prototype.forEach.call(document.querySelectorAll('#pPrevia .pv-esc'), function (s) { s.value = v; }); },
    previaCancelar: function () { PREV = null; var b = document.getElementById('pPrevia'); if (b) b.innerHTML = ''; },
    previaConfirmar: function () {
      if (!PREV) return; var o = PREV.o, ctx = PREV.ctx, dec = {};
      Array.prototype.forEach.call(document.querySelectorAll('#pPrevia .pv-esc'), function (s) { if (s.value === 'manter') dec[s.getAttribute('data-k')] = 'manter'; });
      try {
        if (w.Pontos) Pontos.criar('Antes de importar ' + (ctx.arquivo || 'um pacote') + (o.unidade ? ' (' + o.unidade + ')' : ''), 'antes');
        if (w.SEC) SEC.audit('importar', 'mesclar' + (o.unidade ? ' de ' + o.unidade : ''));
        var r = aplicar(o, 'mesclar', { decisoes: dec });
        try { DB.run('INSERT INTO importacoes (unidade, unidade_nome, arquivo, modo, gerado_em, resumo) VALUES (?,?,?,?,?,?)', [o.unidade || '', o.unidade_nome || '', ctx.arquivo || '', 'mesclar', o.gerado_em || '', resumoCurto(r)]); DB.sujo(); } catch (e) {}
        Pacote.previaCancelar();
        document.getElementById('pRes').textContent = 'Importação concluída (modo mesclar' + (ctx.itens ? ', ' + ctx.itens + ' item(ns) marcado(s)' : '') + ').\n' + Pacote.resumo(r);
      } catch (e) { document.getElementById('pRes').textContent = 'Erro: ' + MsgErro.texto(e); }
    },
    escopos: ESCOPOS, listar: listar, listarCadeias: listarCadeias, listarMapas: listarMapas, coletarSeg: coletarSeg,
    exportarSeg: function (esc, ids, fmt) {
      var o = coletarSeg(esc, ids), ref = (ids && ids[0] != null) ? String(ids[0]).replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 40) : 'item', nome = 'valore-' + esc + '-' + ref + '-' + E.hoje();
      if (fmt === 'json') { saida(nome + '.json', jsonStr(o), 'application/json'); } else saida(nome + '.xml', xml(o), 'application/xml');
      if (w.SEC) SEC.audit('exportar', esc + ' ' + (fmt || 'xml'));
      return o;
    },
    segUI: function () {
      var esc = (document.getElementById('segEsc') || {}).value || 'cadeia';
      var box = document.getElementById('segLista');
      var dica = document.getElementById('segDica');
      if (!box) return;
      if (esc === 'cadeia') {
        if (dica) dica.textContent = 'Exporta a cadeia selecionada com ciclos, macroprocessos, processos, indicadores e riscos vinculados.';
        var cads = listarCadeias();
        if (!cads.length) { box.innerHTML = '<p class="text-muted small mb-0">Nenhuma cadeia de valor cadastrada.</p>'; return; }
        box.innerHTML = cads.map(function (n) {
          return '<label class="d-block mb-1"><input type="radio" name="segItem" value="' + E.esc(n) + '"> <b>' + E.esc(n) + '</b></label>';
        }).join('');
        var first = box.querySelector('input[name=segItem]'); if (first) first.checked = true;
      } else {
        if (dica) dica.textContent = 'Exporta o mapa com objetivos, ações, iniciativas, indicadores e riscos vinculados, e o Valor Estratégico (capacidades e dimensões) dos objetivos deste mapa.';
        var mapas = listarMapas();
        if (!mapas.length) { box.innerHTML = '<p class="text-muted small mb-0">Nenhum planejamento estratégico cadastrado.</p>'; return; }
        box.innerHTML = mapas.map(function (m) {
          return '<label class="d-block mb-1"><input type="radio" name="segItem" value="' + E.esc(m.id) + '"> <b>' + E.esc(m.nome) + '</b></label>';
        }).join('');
        var first = box.querySelector('input[name=segItem]'); if (first) first.checked = true;
      }
    },
    segExportar: function (fmt) {
      try {
        var esc = (document.getElementById('segEsc') || {}).value || 'cadeia';
        var sel = document.querySelector('input[name=segItem]:checked');
        if (!sel) throw new Error('Selecione um item para exportar.');
        var o = Pacote.exportarSeg(esc, [sel.value], fmt);
        document.getElementById('segRes').textContent = 'Exportado (' + (ESCOPOS[esc] || esc) + ').\n' + Object.keys(o.tabelas).map(function (tb) { return tb + ': ' + o.tabelas[tb].linhas.length; }).join('\n');
      } catch (e) { document.getElementById('segRes').textContent = 'Erro: ' + MsgErro.texto(e); }
    },
    exportarXml: function () { if (w.SEC && !SEC.tentar('editor')) return; if (w.Pontos) Pontos.copiaExterna(); saida('valore-' + E.hoje() + '.xml', xml(coletar()), 'application/xml').then(function (ok) { if (ok && w.SEC) SEC.audit('exportar', 'xml'); }); },
    /** Lê o texto do arquivo, detecta o formato e importa. Retorna {res, legado}. */
    importarTexto: function (txt, modo) {
      if (w.SEC) { SEC.exigir(modo === 'substituir' ? 'admin' : 'editor'); SEC.validateImportText(txt); }
      var xmlTxt = txt.trim().charAt(0) === '<', o = null;
      if (xmlTxt) o = deXml(txt); else { try { o = JSON.parse(txt); } catch (e) { throw new Error('Arquivo inválido.'); } }
      if (!o || (o.formato !== FORMATO && o.formato !== 'nomika-pacote')) return null;
      if (w.SEC && SEC.sanitizarObjeto) o = SEC.sanitizarObjeto(o);
      if (w.SEC && SEC.validarPacote) SEC.validarPacote(o);
      // rejeita tabelas com nomes suspeitos
      if (o.tabelas) {
        Object.keys(o.tabelas).forEach(function (t) {
          if (!/^[a-z0-9_]+$/i.test(t) || /^(__proto__|constructor|prototype|sec_.*)$/i.test(t)) throw new Error('Pacote rejeitado: nome de tabela inválido (' + t + ').');
        });
      }
      if (w.SEC) SEC.audit('importar', (modo || 'mesclar') + ' pacote');
      return aplicar(o, modo);
    },
    resumo: function (r) { var ls = Object.keys(r.tabelas).filter(function (t) { return r.tabelas[t] || (r.atualizados && r.atualizados[t]) || (r.mantidos && r.mantidos[t]); }).map(function (t) { return t + ': ' + r.tabelas[t] + ' novo(s), ' + ((r.atualizados && r.atualizados[t]) || 0) + ' atualizado(s)' + ((r.iguais && r.iguais[t]) ? ', ' + r.iguais[t] + ' igual(is)' : '') + ((r.mantidos && r.mantidos[t]) ? ', ' + r.mantidos[t] + ' mantido(s) como estava' : ''); }); return ls.join('\n') + (r.avisos.length ? '\n\nAvisos:\n' + r.avisos.join('\n') : ''); },
    cartaoSeg: function () { return (w.SEC && SEC.cartaoUI) ? SEC.cartaoUI(h) : ''; },
    /** Cartão da tela de configurações. */
    cartao: function () {
      setTimeout(function () { if (document.getElementById('itLista')) Pacote.itensUI('itLista', coletar()); }, 30);
      var n = tabelas().reduce(function (s, t) { return s + DB.one('SELECT COUNT(*) AS n FROM ' + DB.ident(t)).n; }, 0);
      var sec = '';
      var orgNome = h(w.Org ? Org.rotulo() : '');
      return '<div class="dx-aviso"><i class="bi bi-building"></i> Os arquivos levam os dados da organização ativa: <b>' + orgNome + '</b> <span class="text-muted">· ' + n + ' registro(s)</span></div>' +
        '<div class="cartao mb-3 dx-bloco"><h2><i class="bi bi-box-arrow-up"></i> Exportar — salvar seus dados em um arquivo</h2><div class="corpo">' +
        '<div class="dx-passo"><span class="dx-num">1</span><div class="dx-cont"><h3>Cópia completa <span class="dx-tag">recomendado</span></h3>' +
        '<p class="ajuda">Leva tudo: cadeia de valor, processos, indicadores, riscos e valor estratégico. Use para fazer <b>backup</b>, trocar de computador ou enviar a outra pessoa.</p>' +
        '<div class="d-flex flex-wrap gap-2 align-items-center"><button class="btn btn-success" data-on-click="Pacote.exportarJson()"><i class="bi bi-download"></i> Exportar tudo</button>' +
        '<span class="small text-muted">Outros formatos:</span> <button class="btn btn-sm btn-outline-success" data-on-click="Pacote.exportarXml()" title="Formato XML, para intercâmbio com outros sistemas (ex.: MADE)">XML</button> <button class="btn btn-sm btn-outline-secondary" data-on-click="Acoes.expBanco()" title="Cópia exata do banco de dados">Banco (.sqlite)</button></div></div></div>' +
        '<div class="dx-passo"><span class="dx-num">2</span><div class="dx-cont"><h3>Só uma parte dos dados <span class="dx-tag dx-tag2">opcional</span></h3>' +
        '<details class="dx-det"><summary>Escolher o que levar (processos, riscos, indicadores…)</summary>' +
        '<p class="ajuda mt-2 mb-2">Marque os itens desejados. Ao marcar um item, o que está “acima” dele (ex.: o macroprocesso de um processo) e os seus dados próprios (ex.: os registros de um indicador) acompanham o arquivo.</p>' +
        '<div class="mb-2"><button class="btn btn-sm btn-outline-secondary" data-on-click="Pacote.itensMarcar(\'itLista\',true)">Marcar tudo</button> <button class="btn btn-sm btn-outline-secondary" data-on-click="Pacote.itensMarcar(\'itLista\',false)">Limpar</button></div><div id="itLista" class="xi-box"></div>' +
        '<div class="mt-2"><button class="btn btn-success" data-on-click="Pacote.itensExportar(\'json\')"><i class="bi bi-download"></i> Exportar itens marcados</button> <button class="btn btn-sm btn-outline-success" data-on-click="Pacote.itensExportar(\'xml\')">XML</button></div><pre id="segRes" class="small" style="white-space:pre-wrap"></pre></details></div></div>' +
        '</div></div>' +
        '<div class="cartao mb-3 dx-bloco"><h2><i class="bi bi-box-arrow-in-down"></i> Importar — trazer dados de um arquivo</h2><div class="corpo">' +
        '<div class="dx-passo"><span class="dx-num">1</span><div class="dx-cont"><h3>Escolha o arquivo</h3><p class="ajuda mb-2">Aceita arquivos exportados pelo Valor-E (.json, .xml, .vbak) e cópias de banco (.sqlite).</p><input type="file" class="form-control" id="pArq" accept=".json,.xml,.sqlite,.db,.vbak" style="max-width:460px"></div></div>' +
        '<div class="dx-passo"><span class="dx-num">2</span><div class="dx-cont"><h3>Como importar?</h3><div class="dx-opcoes">' +
        '<label class="dx-opcao"><input type="radio" name="pmodo" value="mesclar" checked><span><b>Juntar com os dados atuais</b> <span class="dx-tag">recomendado</span><br><small>O que já existe é atualizado e o que não existe é criado. Nada é apagado. Você vê uma prévia antes de aplicar.</small></span></label>' +
        '<label class="dx-opcao"><input type="radio" name="pmodo" value="substituir"><span><b>Substituir tudo</b><br><small>Apaga o conteúdo atual e restaura o arquivo (use para restaurar um backup). Um ponto de restauração é criado antes.</small></span></label></div></div></div>' +
        '<div class="dx-passo"><span class="dx-num">3</span><div class="dx-cont"><h3>Importe</h3><div class="d-flex flex-wrap gap-2"><button class="btn btn-warning" data-on-click="Pacote.importarArquivo()"><i class="bi bi-upload"></i> Importar o arquivo</button> <button class="btn btn-outline-primary" data-on-click="Pacote.itensLer()" title="Ler o arquivo e escolher quais itens importar"><i class="bi bi-list-check"></i> Escolher itens do arquivo…</button></div>' +
        '<div id="itImp" class="mt-2"></div><div id="pPrevia" class="mt-3"></div><pre id="pRes" class="small mt-2" style="white-space:pre-wrap"></pre></div></div>' + historicoImp() + '</div></div>';
    },
    importarArquivo: function (fArg, destOk) {
      var f = fArg || document.getElementById('pArq').files[0]; if (!f) return alert('Escolha um arquivo.');
      var modo = document.querySelector('input[name=pmodo]:checked').value;
      if (w.SEC && SEC.ehProtegido(f)) { SEC.desproteger(f).then(function (f2) { Pacote.importarArquivo(f2); }, function (e) { if (e && e.message !== 'cancelado') alert(MsgErro.texto(e)); }); return; }
      if (!destOk && w.Org && Org.comDestino) { Org.comDestino(function () { Pacote.importarArquivo(f, true); }); return; }
      if (w.SEC && !SEC.tentar(modo === 'substituir' || /\.(sqlite|db)$/i.test(f.name) ? 'admin' : 'editor')) return;
      if (/\.(sqlite|db)$/i.test(f.name)) {
        if (f.size > ((w.SEC && SEC.MAX_IMPORT_BYTES) || 80*1024*1024)) return alert('Arquivo acima do limite de segurança.');
        if (!confirm('Substituir TODO o banco atual por este arquivo? Esta ação não pode ser desfeita.')) return;
        var fr0 = new FileReader(); fr0.onload = function () {
          try {
            var u = new Uint8Array(fr0.result);
            // SQLite magic "SQLite format 3"
            var mag = String.fromCharCode.apply(null, u.subarray(0, 15));
            if (mag.indexOf('SQLite format 3') !== 0) throw new Error('Não é um arquivo SQLite válido.');
            if (w.Pontos) Pontos.criar('Antes de restaurar o banco de ' + f.name, 'antes');
            DB.substituir(u);
            if (w.SEC) SEC.audit('importar', 'sqlite substituir');
            alert('Banco restaurado.'); Nav.ir('#/');
          } catch (e) { alert('Arquivo inválido: ' + MsgErro.texto(e)); }
        }; fr0.readAsArrayBuffer(f); return;
      }
      if (w.FolhaImp && /\.(xml|json|bpmn)$/i.test(f.name)) {   // folha de dados (XML/JSON) ou diagrama BPMN: cria o processo, sem passar pelo pacote nem pelo modo
        var pk0 = new FileReader(); pk0.onload = function () {
          var ini = String(pk0.result);
          if (w.SisrelImp && SisrelImp.ehLancamentos(ini)) {   // lançamentos de indicadores (XML por classe/OM)
            if (f.size > ((w.SEC && SEC.MAX_IMPORT_BYTES) || 80*1024*1024)) { document.getElementById('pRes').textContent = 'Erro: arquivo acima do limite de segurança.'; return; }
            var fr2 = new FileReader(); fr2.onload = function () {
              try {
                var tt = String(fr2.result); if (w.SEC && SEC.validateImportText) SEC.validateImportText(tt);
                if (w.Pontos) Pontos.criar('Antes de importar lançamentos de ' + f.name, 'antes');
                var rr = SisrelImp.importar(tt); if (w.SEC) SEC.audit('importar', 'lancamentos indicadores');
                document.getElementById('pRes').textContent = SisrelImp.resumo(rr);
              } catch (e) { document.getElementById('pRes').textContent = 'Erro: ' + MsgErro.texto(e); }
            };
            fr2.onerror = function () { document.getElementById('pRes').textContent = 'Erro: arquivo ilegível.'; };
            fr2.readAsText(f); return;
          }
          if (!FolhaImp.ehFolha(ini)) return Pacote.importarArquivoPacote(f, modo);
          try { if (w.SEC && SEC.validateImportText) SEC.validateImportText(ini); } catch (e) { document.getElementById('pRes').textContent = 'Erro: ' + MsgErro.texto(e); return; }
          FolhaImp.importarGenerico(f).then(function (id) { if (w.SEC) SEC.audit('importar', 'folha/bpmn'); document.getElementById('pRes').textContent = 'Processo importado a partir de ' + f.name + '.'; Nav.ir('#/folha?id=' + id); }, function (e) { document.getElementById('pRes').textContent = 'Erro: ' + MsgErro.texto(e); });
        };
        pk0.onerror = function () { document.getElementById('pRes').textContent = 'Erro: arquivo ilegível.'; };
        pk0.readAsText(f.slice(0, 200000)); return;
      }
      return Pacote.importarArquivoPacote(f, modo);
    },
    importarArquivoPacote: function (f, modo) {
      if (modo === 'substituir' && !confirm('Isto APAGA o conteúdo da organização de destino e restaura o pacote. Continuar?')) return;
      var fr = new FileReader(); fr.onload = function () {
        try {
          if (modo === 'mesclar') {   // mesclar passa pela prévia: o usuário vê o que muda e escolhe antes de aplicar
            var po = lerPacote(String(fr.result));
            if (po && w.Org && !Org.rotear(po)) return;
            if (po) { document.getElementById('pRes').textContent = ''; return previaMostrar(po, { arquivo: f.name }); }
          } else {
            var ps = lerPacote(String(fr.result));
            if (ps && w.Org && !Org.rotear(ps)) return;
            if (w.Pontos) Pontos.criar('Antes de substituir tudo por ' + f.name, 'antes');
          }
          var r = Pacote.importarTexto(String(fr.result), modo);
          if (r) { document.getElementById('pRes').textContent = 'Importação concluída (' + (modo === 'substituir' ? 'substituir' : 'mesclar') + ').\n' + Pacote.resumo(r); return; }
          Acoes.importar(f);   // formatos anteriores (riscos .xml/.json, processos)
        } catch (e) { document.getElementById('pRes').textContent = 'Erro: ' + MsgErro.texto(e); }
      };
      fr.readAsText(f);
    }
  };
})(window);
