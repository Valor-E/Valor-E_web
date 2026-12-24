/* delegado.js — tratamento de eventos sem JavaScript embutido no HTML (compatível com CSP sem 'unsafe-inline' / 'unsafe-eval').
   O HTML não carrega mais código: os atributos data-on-click, data-on-change, data-on-input, data-on-keyup, data-on-keydown e data-on-dblclick
   guardam apenas uma CHAMADA de função (ex.: Cva.macro(3,'Apoio')). Este módulo lê esse texto com um analisador próprio, sem eval nem
   new Function, aceita apenas literais, this/event e cadeias de propriedades, e bloqueia constructor, prototype, __proto__, eval e Function. */
(function (w) {
  'use strict';
  var EVT = ['click', 'change', 'input', 'keyup', 'keydown', 'dblclick', 'toggle'];
  var PROIBIDO = { constructor: 1, prototype: 1, __proto__: 1, eval: 1, Function: 1, __defineGetter__: 1, __defineSetter__: 1, __lookupGetter__: 1, __lookupSetter__: 1 };
  var falhas = [];

  function erro(msg, txt) { falhas.push(msg + ' :: ' + txt); try { console.error('[delegado] ' + msg + ': ' + txt); } catch (e) { } }

  /* Divide por um separador no nível zero (fora de aspas e parênteses). */
  function dividir(s, sep) {
    var out = [], d = 0, q = '', ini = 0, i, c;
    for (i = 0; i < s.length; i++) {
      c = s.charAt(i);
      if (q) { if (c === '\\') { i++; } else if (c === q) q = ''; continue; }
      if (c === '"' || c === "'") { q = c; continue; }
      if (c === '(' || c === '[' || c === '{') d++; else if (c === ')' || c === ']' || c === '}') d--;
      else if (d === 0 && s.substr(i, sep.length) === sep) { out.push(s.slice(ini, i)); i += sep.length - 1; ini = i + 1; }
    }
    out.push(s.slice(ini)); return out;
  }
  function textoLit(s) { /* 'abc' ou "abc" com escapes simples */
    var q = s.charAt(0), r = '', i, c;
    for (i = 1; i < s.length - 1; i++) {
      c = s.charAt(i);
      if (c === '\\') { i++; c = s.charAt(i); r += c === 'n' ? '\n' : c === 't' ? '\t' : c === 'u' ? String.fromCharCode(parseInt(s.substr(i + 1, 4), 16)) + (i += 4, '') : c; } else r += c;
    }
    return r;
  }
  function ehLiteralTexto(s) {
    var q = s.charAt(0); if (q !== '"' && q !== "'" || s.charAt(s.length - 1) !== q || s.length < 2) return false;
    for (var i = 1; i < s.length - 1; i++) { if (s.charAt(i) === '\\') { i++; continue; } if (s.charAt(i) === q) return false; }
    return true;
  }
  function nomeOk(n) { return /^[A-Za-z_$][\w$]*$/.test(n) && !PROIBIDO[n]; }

  /* Avalia uma expressão: literal, this, event, ou cadeia (a.b.c, a.b(x).c, a(...)). */
  function avaliar(txt, ctx) {
    var s = txt.trim(), m;
    if (s === '') return undefined;
    if (s === 'true') return true; if (s === 'false') return false; if (s === 'null') return null; if (s === 'undefined') return undefined;
    /* eslint-disable-next-line security/detect-unsafe-regex -- padrão sem quantificadores aninhados ambíguos, aplicado a texto curto ou local; custo linear */
    if (/^-?\d+(\.\d+)?$/.test(s)) return parseFloat(s);
    if (ehLiteralTexto(s)) return textoLit(s);
    if (s.charAt(0) === '+' && /^\+\s*\(?.+/.test(s) && !/^\+\+/.test(s)) { var v1 = avaliar(s.slice(1).replace(/^\((.*)\)$/, '$1'), ctx); return +v1; }
    if (s.charAt(0) === '!') return !avaliar(s.slice(1), ctx);
    if (s.charAt(0) === '{' || s.charAt(0) === '[') { try { return JSON.parse(s); } catch (e) { throw new Error('literal inválido'); } }
    var ts = dividir(s, '+'); if (ts.length > 1) { return ts.map(function (t) { return avaliar(t, ctx); }).reduce(function (a, b) { return a + b; }); }
    return cadeia(s, ctx);
  }
  function cadeia(s, ctx) {
    var i = 0, obj, thisObj = null, primeiro = true, n = s.length, m;
    function ident() { var r = /^[A-Za-z_$][\w$]*/.exec(s.slice(i)); if (!r) throw new Error('identificador esperado'); i += r[0].length; return r[0]; }
    var nome = ident();
    if (nome === 'this') obj = ctx.el; else if (nome === 'event') obj = ctx.ev; else if (nome === 'document') obj = w.document; else if (nome === 'window') obj = w;
    else { if (!nomeOk(nome)) throw new Error('nome proibido'); if (!(nome in w)) throw new Error('indefinido: ' + nome); obj = w[nome]; }
    while (i < n) {
      var c = s.charAt(i);
      if (c === '.') { i++; var p = ident(); if (!nomeOk(p)) throw new Error('nome proibido: ' + p); if (ctx.seco && obj == null) { continue; } thisObj = obj; if (obj == null) throw new Error('nulo antes de .' + p); obj = obj[p]; }
      else if (c === '(') {
        var d = 0, q = '', j = i;
        for (; j < n; j++) { var cc = s.charAt(j); if (q) { if (cc === '\\') j++; else if (cc === q) q = ''; continue; } if (cc === '"' || cc === "'") { q = cc; continue; } if (cc === '(') d++; else if (cc === ')') { d--; if (d === 0) break; } }
        if (d !== 0) throw new Error('parênteses');
        var inner = s.slice(i + 1, j), args = inner.trim() === '' ? [] : dividir(inner, ',').map(function (a) { return avaliar(a, ctx); });
        if (ctx.seco && obj === undefined) { i = j + 1; continue; }
        if (typeof obj !== 'function') throw new Error('não é função');
        if (obj === w.eval || obj === Function || obj === w.setTimeout || obj === w.setInterval) throw new Error('função proibida');
        if (ctx.seco) { obj = undefined; thisObj = null; i = j + 1; continue; }
        obj = obj.apply(thisObj, args); thisObj = null; i = j + 1;
      } else if (c === '[') { throw new Error('índice não suportado'); }
      else throw new Error('sintaxe: ' + c);
    }
    return obj;
  }
  function executar(codigo, el, ev, seco) {
    var ctx = { el: el, ev: ev, seco: !!seco };
    dividir(codigo, ';').forEach(function (inst) {
      inst = inst.trim(); if (!inst) return;
      if (inst === 'return false') { if (!seco) ev.preventDefault(); return; }
      var e2 = dividir(inst, '&&');
      if (e2.length > 1) { for (var k = 0; k < e2.length; k++) { if (!avaliar(e2[k], ctx)) break; } return; }
      avaliar(inst, ctx);
    });
  }
  function tratar(tipo, ev) {
    var attr = 'data-on-' + tipo, el = ev.target && ev.target.nodeType === 1 ? ev.target : (ev.target && ev.target.parentElement);
    var parado = false, orig = ev.stopPropagation;
    ev.stopPropagation = function () { parado = true; return orig.apply(ev, arguments); };
    while (el && el !== w.document) {
      if (el.hasAttribute && el.hasAttribute(attr)) {
        var cod = el.getAttribute(attr);
        try { executar(cod, el, ev); } catch (e) { erro(MsgErro.texto(e), cod); }
        if (parado) break;
      }
      el = el.parentElement;
    }
    ev.stopPropagation = orig;
  }
  EVT.forEach(function (t) { w.document.addEventListener(t, function (ev) { tratar(t, ev); }, t === 'toggle'); });

  /* Auxiliares para trechos que antes usavam atribuição inline. */
  w.Delegado = {
    falhas: falhas,
    ir: function (hash) { w.location.hash = String(hash); },
    irCom: function (prefixo, valor) { w.location.hash = String(prefixo) + encodeURIComponent(valor == null ? '' : valor); },
    /* Verifica, sem executar nada, se todos os atributos data-on-* de um elemento raiz são compreendidos. Retorna a lista de problemas. */
    validar: function (raiz) {
      var ruins = [];
      [].forEach.call((raiz || w.document).querySelectorAll('*'), function (el) {
        [].forEach.call(el.attributes, function (a) {
          if (a.name.indexOf('data-on-') !== 0) return;
          try { executar(a.value, el, { preventDefault: function () { }, stopPropagation: function () { } }, true); } catch (e) { ruins.push(a.name + '=' + a.value + ' → ' + MsgErro.texto(e)); }
        });
      });
      return ruins;
    },
    fechaAviso: function (el) { if (el && el.parentNode) el.parentNode.removeChild(el); }
  };
})(window);
