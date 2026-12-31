/* senha_dados.js — a restauração do banco exige a senha de quem está usando o sistema. Carregado por último. */
(function (w) {
  'use strict';
  function emb(o, n, motivo) {
    var f = o && o[n]; if (typeof f !== 'function' || f.__senha) return;
    o[n] = function () {
      var a = arguments, t = this; if (!w.SEC || !w.SEC.usuario || !w.SEC.confirmarSenha) return f.apply(t, a);
      w.SEC.confirmarSenha(motivo, 'importador').then(function (ok) { if (ok) f.apply(t, a); });
    };
    o[n].__senha = 1;
  }
  /* Importar e exportar não pedem mais senha: o arquivo é cifrado para as chaves das instalações. Só a restauração do banco confirma a senha. */
  emb(w.Pontos, 'restaurarUI', 'restaurar o banco');
})(window);
