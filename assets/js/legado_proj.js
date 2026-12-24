/* legado_proj.js — Apenas o esquema de dados do antigo módulo Projetos / Planos de ação.
 * O módulo foi substituído pelos indicadores das iniciativas estratégicas; as tabelas permanecem vazias para
 * manter a compatibilidade com cópias e pacotes de dados anteriores. Sem telas. */
(function (w) {
  'use strict';
  DB.migracao('projetos-001-tabelas', function () {
    DB.db.run("CREATE TABLE IF NOT EXISTS projetos (id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT NOT NULL, codigo TEXT DEFAULT '', descricao TEXT DEFAULT '', cadeia TEXT DEFAULT '', mapa_id INTEGER, inicio TEXT, fim TEXT, status TEXT DEFAULT 'Em andamento', responsavel TEXT DEFAULT '', progresso REAL DEFAULT 0, orcado REAL DEFAULT 0, criado_em TEXT DEFAULT CURRENT_TIMESTAMP, atualizado_em TEXT DEFAULT CURRENT_TIMESTAMP)");
    DB.db.run("CREATE TABLE IF NOT EXISTS proj_tarefas (id INTEGER PRIMARY KEY AUTOINCREMENT, projeto_id INTEGER NOT NULL, parent_id INTEGER, nome TEXT NOT NULL, inicio TEXT, fim TEXT, duracao INTEGER DEFAULT 1, progresso REAL DEFAULT 0, ordem INTEGER DEFAULT 0, responsavel TEXT DEFAULT '', recurso_id INTEGER, custo REAL DEFAULT 0, notas TEXT DEFAULT '', criado_em TEXT DEFAULT CURRENT_TIMESTAMP)");
    DB.db.run("CREATE TABLE IF NOT EXISTS proj_deps (id INTEGER PRIMARY KEY AUTOINCREMENT, pred_id INTEGER NOT NULL, succ_id INTEGER NOT NULL, tipo TEXT DEFAULT 'FS', lag INTEGER DEFAULT 0, UNIQUE(pred_id, succ_id))");
    DB.db.run("CREATE TABLE IF NOT EXISTS proj_recursos (id INTEGER PRIMARY KEY AUTOINCREMENT, projeto_id INTEGER NOT NULL, nome TEXT NOT NULL, tipo TEXT DEFAULT 'Pessoa', custo_hora REAL DEFAULT 0, capacidade REAL DEFAULT 1, calendario TEXT DEFAULT 'padrão', notas TEXT DEFAULT '')");
    DB.db.run("CREATE TABLE IF NOT EXISTS proj_baseline (id INTEGER PRIMARY KEY AUTOINCREMENT, projeto_id INTEGER NOT NULL, nome TEXT DEFAULT 'Linha de base', salvo_em TEXT DEFAULT CURRENT_TIMESTAMP, dados_json TEXT NOT NULL)");
    try {
      var colsP = DB.all('PRAGMA table_info(projetos)').map(function (c) { return c.name; });
      if (colsP.indexOf('orcado') < 0) DB.db.run('ALTER TABLE projetos ADD COLUMN orcado REAL DEFAULT 0');
      if (colsP.indexOf('macro_id') < 0) DB.db.run('ALTER TABLE projetos ADD COLUMN macro_id INTEGER');
      if (colsP.indexOf('objetivo_id') < 0) DB.db.run('ALTER TABLE projetos ADD COLUMN objetivo_id INTEGER');
      if (colsP.indexOf('mapa_id') < 0) DB.db.run('ALTER TABLE projetos ADD COLUMN mapa_id INTEGER');
      if (colsP.indexOf('acao_id') < 0) DB.db.run('ALTER TABLE projetos ADD COLUMN acao_id INTEGER');
      if (colsP.indexOf('iniciativa_id') < 0) DB.db.run('ALTER TABLE projetos ADD COLUMN iniciativa_id INTEGER');
      if (colsP.indexOf('peso_ahp') < 0) DB.db.run('ALTER TABLE projetos ADD COLUMN peso_ahp REAL');
      var colsT = DB.all('PRAGMA table_info(proj_tarefas)').map(function (c) { return c.name; });
      if (colsT.indexOf('recurso_id') < 0) DB.db.run('ALTER TABLE proj_tarefas ADD COLUMN recurso_id INTEGER');
      if (colsT.indexOf('custo') < 0) DB.db.run('ALTER TABLE proj_tarefas ADD COLUMN custo REAL DEFAULT 0');
      var colsR = DB.all('PRAGMA table_info(proj_recursos)').map(function (c) { return c.name; });
      if (colsR.indexOf('capacidade') < 0) DB.db.run('ALTER TABLE proj_recursos ADD COLUMN capacidade REAL DEFAULT 1');
    } catch (e) {}
    DB.db.run("CREATE INDEX IF NOT EXISTS idx_proj_tar_proj ON proj_tarefas(projeto_id)");
    DB.db.run("CREATE INDEX IF NOT EXISTS idx_proj_tar_parent ON proj_tarefas(parent_id)");
    DB.db.run("CREATE INDEX IF NOT EXISTS idx_proj_rec_proj ON proj_recursos(projeto_id)");
  });
  DB.migracao('plano-acao-001-tabelas', function () {
    DB.db.run("CREATE TABLE IF NOT EXISTS planos_acao (id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT NOT NULL, codigo TEXT DEFAULT '', descricao TEXT DEFAULT '', mapa_id INTEGER, objetivo_id INTEGER, acao_id INTEGER, iniciativa_id INTEGER, inicio TEXT, fim TEXT, responsavel TEXT DEFAULT '', status TEXT DEFAULT 'Planejado', progresso REAL DEFAULT 0, criado_em TEXT DEFAULT CURRENT_TIMESTAMP, atualizado_em TEXT DEFAULT CURRENT_TIMESTAMP)");
    DB.db.run("CREATE TABLE IF NOT EXISTS plano_acao_itens (id INTEGER PRIMARY KEY AUTOINCREMENT, plano_acao_id INTEGER NOT NULL, ordem INTEGER DEFAULT 0, acao_html TEXT, responsavel TEXT, prazo TEXT, como_html TEXT, custo REAL DEFAULT 0, progresso REAL DEFAULT 0, status TEXT DEFAULT 'Planejada')");
    DB.db.run('CREATE INDEX IF NOT EXISTS idx_pa_itens ON plano_acao_itens(plano_acao_id)');
  });
  DB.migracao('valor-027-analise-ini', function () {
    DB.db.run("CREATE TABLE IF NOT EXISTS ini_analises (id INTEGER PRIMARY KEY AUTOINCREMENT, tipo TEXT NOT NULL, ini_id INTEGER NOT NULL, data TEXT, situacao TEXT DEFAULT '', acoes TEXT DEFAULT '', autor TEXT DEFAULT '', criado_em TEXT)");
    DB.db.run('CREATE INDEX IF NOT EXISTS idx_ini_analises ON ini_analises(tipo, ini_id)');
  });
  DB.migracao('valor-029-ini-analises-vinculo', function () {
    try { DB.db.run('ALTER TABLE ini_analises ADD COLUMN projeto_id INTEGER'); } catch (e) { /* já existe */ }
    try { DB.db.run('ALTER TABLE ini_analises ADD COLUMN plano_acao_id INTEGER'); } catch (e) { /* já existe */ }
    DB.db.run("UPDATE ini_analises SET projeto_id = ini_id WHERE tipo <> 'plano' AND projeto_id IS NULL");
    DB.db.run("UPDATE ini_analises SET plano_acao_id = ini_id WHERE tipo = 'plano' AND plano_acao_id IS NULL");
  });
})(window);
