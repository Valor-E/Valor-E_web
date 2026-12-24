/* Mensagens de erro seguras (Fortify: System Information Leak).
   Erros internos (do motor JavaScript, do SQLite, do navegador) nunca são mostrados ao usuário:
   o detalhe vai para o console e para a trilha de auditoria; a tela recebe um texto genérico com código.
   Só passa adiante a mensagem de erros escritos pelo próprio aplicativo (Error simples, em português). */
(function (w) {
  'use strict';
  var seq = 0;
  var GENERICO = 'Não foi possível concluir a operação. Tente novamente; se persistir, consulte a trilha de auditoria.';
  var INTERNO = /(TypeError|ReferenceError|RangeError|SyntaxError|EvalError|URIError|DOMException|Cannot read|is not (a function|defined|iterable|an object)|\bundefined\b|\bnull\b|\bNaN\b|SQLITE|SqliteError|no such (table|column)|constraint failed|near "|\.js\b|\bat [\w.<>]+ \(|stack|QuotaExceeded|NetworkError|Failed to (execute|fetch|construct)|Unexpected (token|end)|Invalid (array|string|typed)|out of memory|memory access)/i;
  function bruto(e) { return e && e.message != null ? String(e.message) : (typeof e === 'string' ? e : ''); }
  function registrar(e, cod) {
    try { if (w.console && console.error) console.error('[' + cod + ']', e); } catch (x) { /* sem console */ }
    try { if (w.SEC && SEC.audit) SEC.audit('erro_interno', cod + ' ' + bruto(e).slice(0, 160)); } catch (y) { /* auditoria indisponível */ }
  }
  function texto(e, padrao) {
    var m = bruto(e);
    var proprio = (typeof e === 'string') || (e instanceof Error && (e.name === 'Error'));
    if (proprio && m && m.length <= 240 && m.indexOf('\n') < 0 && !INTERNO.test(m)) return m;
    var cod = 'ERR-' + ('000' + (++seq)).slice(-4);
    registrar(e, cod);
    return (padrao || GENERICO) + ' (' + cod + ')';
  }
  w.MsgErro = { texto: texto, GENERICO: GENERICO };
})(window);
