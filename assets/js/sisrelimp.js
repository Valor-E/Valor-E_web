/* Importação de lançamentos de indicadores em XML (classes, indicadores, ciclos de meta, itens, lançamentos mensais e plano de ação). */
(function (w) {
  'use strict';
  function tx(el, tag) { var n = el && el.getElementsByTagName(tag)[0]; return n ? String(n.textContent || '').trim() : ''; }
  function filho(el, tag) { var k = el.childNodes; for (var i = 0; i < k.length; i++) if (k[i].nodeType === 1 && k[i].nodeName === tag) return k[i]; return null; }
  function ft(el, tag) { var n = filho(el, tag); return n ? String(n.textContent || '').trim() : ''; }
  function num(v) { if (v == null || v === '') return null; var n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? null : n; }
  function ehMes(m) { return /^\d{4}-(0[1-9]|1[0-2])$/.test(m); }
  function ult(m) { var a = +m.slice(0, 4), b = +m.slice(5, 7), d = new Date(a, b, 0).getDate(); return m + '-' + (d < 10 ? '0' : '') + d; }
  function dataIni(m) { return m + '-01'; }

  var SI = {
    /** Reconhece o formato pelo início do arquivo. */
    ehLancamentos: function (ini) { return /<sisrel[\s>]/i.test(ini) && /<classe[\s>]/i.test(ini); },
    ler: function (texto) {
      if (/<!DOCTYPE|<!ENTITY/i.test(texto)) throw new Error('ERR-1801');
      var doc = new DOMParser().parseFromString(texto, 'application/xml');
      if (doc.getElementsByTagName('parsererror').length) throw new Error('ERR-1802');
      var raiz = doc.documentElement; if (!raiz || raiz.nodeName !== 'sisrel') throw new Error('ERR-1803');
      return raiz;
    },
    /** Importa; devolve o resumo. */
    importar: function (texto) {
      var raiz = SI.ler(texto), ind = {}, ordem = [], r = { classes: 0, indicadores: 0, novos: 0, atualizados: 0, objetivos: 0, itens: 0, lancamentos: 0, acoes: 0, ignorados: 0 };
      var cls = raiz.getElementsByTagName('classe');
      for (var c = 0; c < cls.length; c++) {
        var cl = cls[c], cid = cl.getAttribute('id') || String(c), om = ft(cl, 'om_responsavel') || cl.getAttribute('nome') || '', lan = filho(cl, 'lancamentos'); r.classes++;
        if (!lan) continue;
        var ls = lan.getElementsByTagName('lancamento');
        for (var i = 0; i < ls.length; i++) {
          var L = ls[i], key = cid + '|' + tx(L, 'id_indicador'), I = ind[key];
          if (!I) {
            I = ind[key] = { nome: tx(L, 'indicador_nome'), tipo: tx(L, 'indicador_tipo') === 'multiplo' ? 'multiplo' : 'simples', obs: tx(L, 'indicador_observacao'), om: tx(L, 'indicador_om_responsavel') || om, usr: tx(L, 'indicador_usuario_cadastro') || ft(cl, 'usuario_cadastro'), obj: tx(L, 'objetivo_codigo'), objDesc: tx(L, 'objetivo_descricao'),
              pol: tx(L, 'indicador_polaridade') === 'menor_melhor' ? 'menor_melhor' : 'maior_melhor', analise: '', plano: null, ciclos: [], itens: {}, itOrd: [], lanc: [], classe: cl.getAttribute('nome') || om };
            ordem.push(key);
          }
          var an = tx(L, 'indicador_analise_preliminar'); if (an && !I.analise) I.analise = an;
          var pl = filho(L, 'plano_acao_5w2h'); if (pl && !I.plano) { var p = {}; ['what', 'why', 'where', 'when', 'who', 'how', 'howmuch'].forEach(function (k) { p[k] = ft(pl, k); }); if (p.what || p.how || p.why) I.plano = p; }
          var cm = filho(L, 'ciclos_metas'); if (cm && !I.ciclos.length) { var cs = cm.getElementsByTagName('ciclo'); for (var k = 0; k < cs.length; k++) { var di = cs[k].getAttribute('data_inicio') || '', df = cs[k].getAttribute('data_fim') || '', mt = num(cs[k].getAttribute('meta')); if (ehMes(di) && ehMes(df)) I.ciclos.push({ ini: dataIni(di), fim: ult(df), meta: mt }); } }
          var iid = tx(L, 'id_item') || '1';
          if (!I.itens[iid]) { I.itens[iid] = { nome: tx(L, 'nome_item'), un: tx(L, 'unidade_medida'), meta: num(tx(L, 'item_meta_estabelecida')), peso: num(tx(L, 'item_peso')), obs: '' }; I.itOrd.push(iid); }
          var mes = tx(L, 'mes_referencia'), v = num(tx(L, 'valor_numerico'));
          if (!ehMes(mes) || v == null) { r.ignorados++; continue; }
          I.lanc.push({ item: iid, mes: mes, v: v, obs: tx(L, 'observacao') });
        }
      }
      var objCache = {};
      function objetivo(txt, desc) {
        txt = String(txt || '').trim(); if (!txt) return null; if (objCache[txt]) return objCache[txt];
        var m = /^(\S+\s+\d+(?:\.\d+)*)\s+([\s\S]+)$/.exec(txt), cod = m ? m[1] : txt, nome = (m ? m[2] : txt).replace(/^[-\u2013\u2014:\s]+/, '');
        var ex = DB.one('SELECT id FROM objetivos_estrategicos WHERE lower(codigo)=?', [cod.toLowerCase()]) || DB.one('SELECT id FROM objetivos_estrategicos WHERE lower(nome)=?', [nome.toLowerCase()]);
        if (ex) return (objCache[txt] = ex.id);
        DB.run("INSERT INTO objetivos_estrategicos (codigo, nome, descricao, status) VALUES (?,?,?,'ativo')", [cod, nome, desc || '']); r.objetivos++;
        return (objCache[txt] = DB.lastId());
      }
      function limpo(h) { return w.SisrelHtml ? w.SisrelHtml.seguro(w.SisrelHtml.limparPlano(h, true, false) || '') : ''; }
      DB.tx(function () {
        ordem.forEach(function (key) {
          var I = ind[key]; if (!I.nome) { r.ignorados++; return; }
          var ex = DB.one('SELECT id FROM indicadores WHERE nome=?', [I.nome]), id, uni = '', itn = '', first = I.itens[I.itOrd[0]] || {};
          if (I.tipo === 'simples') { uni = first.un || ''; itn = first.nome || ''; }
          var obj = objetivo(I.obj, I.objDesc), ana = I.analise ? limpo(I.analise) : '';
          if (ex) {
            id = ex.id; r.atualizados++;
            DB.run('UPDATE indicadores SET polaridade=?, tipo=?, unidade=?, item_nome=?, observacao=?, om_responsavel=?, usuario_cadastro=?, responsavel=?, objetivo_id=? WHERE id=?', [I.pol, I.tipo, uni, itn, I.obs, I.om, I.usr, I.om, obj, id]);
            if (ana) DB.run('UPDATE indicadores SET analise_html=? WHERE id=?', [ana, id]);
          } else {
            var cod = MET.proximoCodigoInd();
            DB.run("INSERT INTO indicadores (codigo, nome, polaridade, tipo, unidade, item_nome, observacao, om_responsavel, usuario_cadastro, responsavel, periodicidade, status, vinculo, objetivo_id, analise_html) VALUES (?,?,?,?,?,?,?,?,?,?, 'mensal', 'ativo', 'processo', ?, ?)", [cod, I.nome, I.pol, I.tipo, uni, itn, I.obs, I.om, I.usr, I.om, obj, ana]);
            id = DB.lastId(); r.novos++;
          }
          r.indicadores++;
          if (I.ciclos.length) { DB.run('DELETE FROM ind_ciclos WHERE indicador_id=?', [id]); I.ciclos.forEach(function (c) { DB.run('INSERT INTO ind_ciclos (indicador_id, data_inicio, data_fim, meta) VALUES (?,?,?,?)', [id, c.ini, c.fim, c.meta]); }); }
          var mapa = {};
          if (I.tipo === 'multiplo') {
            I.itOrd.forEach(function (k, pos) {
              var it = I.itens[k], e = DB.one('SELECT id FROM indicador_itens WHERE indicador_id=? AND nome=?', [id, it.nome]);
              if (e) { DB.run('UPDATE indicador_itens SET unidade=?, meta=?, peso=?, ordem=? WHERE id=?', [it.un, it.meta, it.peso == null ? 1 / I.itOrd.length : it.peso, pos, e.id]); mapa[k] = e.id; }
              else { DB.run('INSERT INTO indicador_itens (indicador_id, nome, unidade, observacao, meta, peso, ordem) VALUES (?,?,?,?,?,?,?)', [id, it.nome, it.un, '', it.meta, it.peso == null ? 1 / I.itOrd.length : it.peso, pos]); mapa[k] = DB.lastId(); r.itens++; }
            });
          }
          I.lanc.forEach(function (l) {
            if (I.tipo === 'multiplo') {
              var iid = mapa[l.item]; if (!iid) return;
              if (DB.one('SELECT id FROM lanc_itm WHERE item_id=? AND mes_ano=?', [iid, l.mes])) DB.run('UPDATE lanc_itm SET valor=?, observacao=? WHERE item_id=? AND mes_ano=?', [l.v, l.obs, iid, l.mes]);
              else DB.run('INSERT INTO lanc_itm (item_id, indicador_id, mes_ano, valor, observacao) VALUES (?,?,?,?,?)', [iid, id, l.mes, l.v, l.obs]);
            } else if (DB.one('SELECT id FROM lanc_ind WHERE indicador_id=? AND mes_ano=?', [id, l.mes])) DB.run('UPDATE lanc_ind SET valor=?, observacao=? WHERE indicador_id=? AND mes_ano=?', [l.v, l.obs, id, l.mes]);
            else DB.run('INSERT INTO lanc_ind (indicador_id, mes_ano, valor, observacao) VALUES (?,?,?,?)', [id, l.mes, l.v, l.obs]);
            r.lancamentos++;
          });
          if (I.plano && !DB.one('SELECT id FROM ind_acoes WHERE indicador_id=?', [id])) {
            var P = I.plano, extra = [P.why && ('Por quê: ' + P.why), P.where && ('Onde: ' + P.where), P.howmuch && ('Quanto: ' + P.howmuch)].filter(Boolean);
            var dt = /^\d{4}-\d{2}-\d{2}/.test(P.when) ? P.when.slice(0, 10) : '';
            var como = limpo(P.how) + (extra.length ? '<p>' + extra.map(function (x) { return w.SisrelHtml.seguro(w.SisrelHtml.limparPlano(x, false, false)); }).join('</p><p>') + '</p>' : '') + (P.when && !dt ? '<p>Quando: ' + w.SisrelHtml.seguro(w.SisrelHtml.limparPlano(P.when, false, false)) + '</p>' : '');
            DB.run("INSERT INTO ind_acoes (indicador_id, ordem, acao_html, responsavel, prazo, como_html, status) VALUES (?,?,?,?,?,?, 'Planejada')", [id, 0, limpo(P.what || P.why), w.SisrelHtml.limparPlano(P.who, false, false) || I.om, dt, como]); r.acoes++;
          }
        });
      });
      return r;
    },
    resumo: function (r) { return 'Importação de lançamentos concluída.\nClasses lidas: ' + r.classes + '\nIndicadores: ' + r.indicadores + ' (novos: ' + r.novos + ', atualizados: ' + r.atualizados + ')\nObjetivos estratégicos criados: ' + r.objetivos + '\nItens criados: ' + r.itens + '\nLançamentos mensais: ' + r.lancamentos + (r.ignorados ? ' (ignorados por dado inválido: ' + r.ignorados + ')' : '') + '\nAções do plano criadas: ' + r.acoes; }
  };
  w.SisrelImp = SI;
})(window);
