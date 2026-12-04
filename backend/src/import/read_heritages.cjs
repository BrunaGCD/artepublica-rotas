// ====================================================================================================
//                         LEITURA DAS OBRAS DE ASSETS/DATA, SEM MUDAR NADA
// ====================================================================================================
// Mesma leitura usada na contagem das obras: roda o heritages.ts do site de verdade, na memória.
// Fica em .cjs porque precisa ensinar o require a ler .ts e a achar o apelido "@domain" do site.
const fs = require("node:fs");                                            // lê os .ts do site
const path = require("node:path");                                        // monta os caminhos das pastas
const Module = require("node:module");                                    // permite ensinar o Node a achar o "@domain"
const typescript = require("typescript");                                 // tira os tipos do código do site

function readHeritages(siteFolder) {
  const compilerOptions = { module: typescript.ModuleKind.CommonJS, target: typescript.ScriptTarget.ES2022, esModuleInterop: true };   // formato que o require entende
  const originalResolve = Module._resolveFilename;                        // jeito padrão de achar um arquivo
  const originalTypescriptLoader = require.extensions[".ts"];             // devolvido no fim, para não mexer no resto do processo

  Module._resolveFilename = function (request, ...otherArguments) {
    const isDomain = request === "@domain";                               // apelido definido no tsconfig.json do site
    const realRequest = isDomain ? path.join(siteFolder, "src", "domain", "index.ts") : request;   // troca o apelido pela pasta real
    return originalResolve.call(this, realRequest, ...otherArguments);    // o resto segue o jeito padrão
  };

  require.extensions[".ts"] = function (loadedModule, fileName) {
    const typescriptCode = fs.readFileSync(fileName, "utf8");             // só lê, o arquivo não muda
    const javascriptCode = typescript.transpileModule(typescriptCode, { compilerOptions, fileName }).outputText;   // tira os tipos
    loadedModule._compile(javascriptCode, fileName);                      // roda o código na memória
  };

  try {
    return require(path.join(siteFolder, "assets", "data", "heritages.ts")).default;   // lista de obras que o site usa
  } finally {
    Module._resolveFilename = originalResolve;                            // volta ao jeito padrão
    require.extensions[".ts"] = originalTypescriptLoader;                 // idem para os .ts
  }
}

module.exports = { readHeritages };
