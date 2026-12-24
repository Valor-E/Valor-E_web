/* vigencia.js — critério único do sistema para "o que vale agora".
 * Cadeia de valor selecionada → só os macroprocessos do seu ciclo VIGENTE. Mapa estratégico selecionado → só os objetivos desse mapa.
 * Indicadores oferecidos em dimensões/capacidades: só os ligados a esses macroprocessos (via processo) ou a esses objetivos.
 * A seleção (cadeia e mapa) é gravada na própria base da organização ativa (tabela vig_selecao); como cada organização tem o seu banco
 * (ver org.js), cadeia e mapa são sempre da MESMA organização — a escolhida no filtro de organização. */
(function (w) {
  'use strict';
  var Vig = w.Vig = w.Vig || {}, h = function (s) { return (w.E && E.esc) ? E.esc(s) : String(s); };
  function q(sql, p) { try { return DB.all(sql, p || []); } catch (e) { return []; } }
  function ini() { try { DB.db.run('CREATE TABLE IF NOT EXISTS vig_selecao (chave TEXT PRIMARY KEY, valor TEXT)'); } catch (e) { /* sem tabela: usa padrão */ } }
  function ler(k) { ini(); var r = q('SELECT valor FROM vig_selecao WHERE chave = ?', [k])[0]; return r ? r.valor : ''; }
  function gravar(k, v) { ini(); try { DB.run('INSERT INTO vig_selecao (chave, valor) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor', [k, String(v)]); DB.persistir(); } catch (e) { /* ignora */ } }
  function lista(ids) { return ids.length ? ids.map(function (x) { return parseInt(x, 10) || 0; }).join(',') : '0'; }
  function esc(s) { return String(s).replace(/'/g, "''"); }

  /** Cadeias existentes. */
  Vig.cadeias = function () { return q("SELECT COALESCE(NULLIF(cadeia,''),'Principal') AS c FROM cva_ciclos GROUP BY 1 ORDER BY MIN(id)").map(function (x) { return x.c; }); };
  /** Cadeia selecionada: a gravada (se ainda existir), senão a primeira com ciclo vigente, senão a primeira. */
  Vig.cadeiaAtiva = function () {
    var cs = Vig.cadeias(), g = ler('cadeia'); if (g && cs.indexOf(g) >= 0) return g;
    var v = q("SELECT COALESCE(NULLIF(cadeia,''),'Principal') AS c FROM cva_ciclos WHERE status = 'Vigente' ORDER BY id")[0];
    return v ? v.c : (cs[0] || '');
  };
  Vig.escolherCadeia = function (c) { gravar('cadeia', c); Vig.recarregar(); };
  /** Mapas existentes e o selecionado (gravado; senão o do ciclo estratégico vigente, se houver vínculo; senão o primeiro). */
  Vig.mapas = function () { return q('SELECT id, nome FROM me_mapas ORDER BY id'); };
  Vig.mapaAtivo = function () {
    var ms = Vig.mapas(), g = parseInt(ler('mapa'), 10); if (g && ms.some(function (m) { return m.id === g; })) return g;
    var hoje = new Date().toISOString().slice(0, 10), c = q('SELECT * FROM ciclos_estrategicos').filter(function (x) {
      var i = x.data_inicio || x.inicio || '', f = x.data_fim || x.fim || ''; return x.mapa_id && ((i && f && i <= hoje && hoje <= f) || String(x.status || '').toLowerCase() === 'vigente'); })[0];
    if (c && ms.some(function (m) { return m.id === c.mapa_id; })) return c.mapa_id;
    return ms.length ? ms[0].id : 0;
  };
  Vig.escolherMapa = function (id) { gravar('mapa', parseInt(id, 10) || 0); Vig.recarregar(); };
  Vig.definirMapa = function (id) { if (id && String(id) !== ler('mapa')) gravar('mapa', id); };
  Vig.definirCadeia = function (c) { if (c && c !== ler('cadeia')) gravar('cadeia', c); };
  Vig.recarregar = function () { try { Nav.ir(location.hash || '#/painel'); } catch (e) { /* ignora */ } if (w.SEC && SEC.recarregar) SEC.recarregar(); else location.reload(); };

  /** SQL dos ids de macroprocessos: ciclo vigente da cadeia selecionada (se ela não tiver ciclo vigente, o ciclo mais recente dela). */
  Vig.sqlMacros = function () {
    var c = Vig.cadeiaAtiva(), cic = q("SELECT id FROM cva_ciclos WHERE COALESCE(NULLIF(cadeia,''),'Principal') = ? AND status = 'Vigente' ORDER BY id", [c]);
    if (!cic.length) cic = q("SELECT id FROM cva_ciclos WHERE COALESCE(NULLIF(cadeia,''),'Principal') = ? ORDER BY id DESC LIMIT 1", [c]);
    return 'SELECT m.id FROM macroprocessos m WHERE m.ciclo_id IN (' + lista(cic.map(function (x) { return x.id; })) + ')';
  };
  Vig.condMacro = function (col) { return col + ' IN (' + Vig.sqlMacros() + ')'; };
  Vig.cicloIds = function () { return q(Vig.sqlMacros().replace('SELECT m.id', 'SELECT DISTINCT m.ciclo_id AS id')).map(function (x) { return x.id; }); };
  /** Ids dos objetivos do mapa selecionado; null = sem mapa cadastrado (não restringe). */
  Vig.objetivosIds = function () {
    var m = Vig.mapaAtivo(); if (!m) return null;
    return q('SELECT DISTINCT mo.oe_id AS id FROM me_objetivos mo JOIN me_perspectivas p ON p.id = mo.perspectiva_id WHERE p.mapa_id = ?', [m]).map(function (r) { return r.id; });
  };
  Vig.condObj = function (col) { var ids = Vig.objetivosIds(); return ids === null ? '1=1' : col + ' IN (' + lista(ids) + ')'; };
  Vig.ehObjetivoVigente = function (id) { var ids = Vig.objetivosIds(); return ids === null || ids.indexOf(+id) >= 0; };
  /** Condição para indicadores (alias a): ligados a processo de macroprocesso vigente ou a objetivo do mapa selecionado. */
  Vig.condInd = function (a) {
    var o = Vig.objetivosIds(), temC = Vig.cadeias().length > 0;
    if (!temC && o === null) return '1=1';
    var p = [];
    if (temC) p.push(a + '.id IN (SELECT ip.indicador_id FROM ind_processos ip WHERE ip.processo_id IN (SELECT pr.id FROM processos pr WHERE pr.macro_id IN (' + Vig.sqlMacros() + ')))');
    if (o !== null) p.push(a + '.objetivo_id IN (' + lista(o) + ')');
    return '(' + p.join(' OR ') + ')';
  };
  /** Subconsulta (ids) dos processos impactados pelas iniciativas estratégicas (escopo dos objetivos vigentes). */
  Vig.processosImpactados = function () {
    var o = Vig.objetivosIds();
    return 'SELECT ip.processo_id FROM iniciativa_processos ip JOIN iniciativas_estrategicas ie ON ie.id = ip.iniciativa_id JOIN acoes_estrategicas ac ON ac.id = ie.acao_id WHERE 1 = 1' + (o === null ? '' : ' AND ac.objetivo_id IN (' + lista(o) + ')');
  };
  /** Indicador vinculado a projeto/plano de ação (alias a): vínculo explícito ou indicador automático de progresso do projeto. */
  Vig.condProjeto = function (a) { return "(" + a + ".vinculo IN ('projeto','iniciativa') OR " + a + ".iniciativa_id IS NOT NULL OR " + a + ".projeto_id IS NOT NULL OR " + a + ".plano_acao_id IS NOT NULL OR " + a + ".codigo LIKE 'PRJ-PROG-%' OR " + a + ".codigo LIKE 'PA-PROG-%')"; };
  Vig.condProcesso = function (a) { return 'NOT ' + Vig.condProjeto(a); };
  /** Valor estratégico: somente indicadores de projetos (e por consequência das iniciativas) e do mapa selecionado. */
  Vig.condValor = function (a) { var o = Vig.objetivosIds(); return Vig.condProjeto(a) + (o === null ? '' : ' AND (' + a + '.objetivo_id IS NULL OR ' + a + '.objetivo_id IN (' + lista(o) + '))'); };
  /** Seletores (cadeia e mapa) para o cabeçalho das telas. */
  Vig.seletor = function () {
    var cs = Vig.cadeias(), ms = Vig.mapas(), o = '';
    if (cs.length > 1) { var c = Vig.cadeiaAtiva(); o += '<label class="small text-muted mb-0 ms-2"><i class="bi bi-diagram-3"></i> Cadeia de valor</label><select class="form-select form-select-sm" style="width:auto;max-width:220px" data-on-change="Vig.escolherCadeia(this.value)">' + cs.map(function (x) { return '<option value="' + h(x) + '"' + (x === c ? ' selected' : '') + '>' + h(x) + '</option>'; }).join('') + '</select>'; }
    if (ms.length > 1) { var m = Vig.mapaAtivo(); o += '<label class="small text-muted mb-0 ms-2"><i class="bi bi-bullseye"></i> Mapa estratégico</label><select class="form-select form-select-sm" style="width:auto;max-width:240px" data-on-change="Vig.escolherMapa(this.value)">' + ms.map(function (x) { return '<option value="' + h(x.id) + '"' + (x.id === m ? ' selected' : '') + '>' + h(x.nome) + '</option>'; }).join('') + '</select>'; }
    return o ? '<div class="d-flex align-items-center gap-1 flex-wrap me-3 vig-sel">' + o + '</div>' : '';
  };
})(window);
