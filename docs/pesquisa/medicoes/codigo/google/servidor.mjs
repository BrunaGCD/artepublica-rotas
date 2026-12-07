// ====================================================================================================
//               SERVIDOR LOCAL: ENTREGA A PÁGINA DO MAPA E GRAVA OS TEMPOS DA MEDIÇÃO A
// ====================================================================================================
// Uso: node servidor.mjs            -> só este computador abre (127.0.0.1)
//      node servidor.mjs --rede 192.168.x.y   -> também o celular, só no endereço do Wi-Fi de casa
import http from 'node:http';                                            // servidor HTTP simples, sem biblioteca
import fs from 'node:fs';                                                 // lê os arquivos e grava os registros
import path from 'node:path';                                             // monta e confere os caminhos

const serviceName = 'google';                                             // vai em cada registro
const port = 8101;                                                        // o Leaflet usa outra porta, para nunca rodarem juntos sem querer
const projectFolder = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');   // pasta deste arquivo, também no Windows
const builtSiteFolder = path.join(projectFolder, 'web-build');            // versão web gerada pelo Expo
const extraFolders = {};                                                  // o Google não precisa de arquivos extras
const recordsFile = path.join(projectFolder, 'dados', 'abertura_mapa.jsonl');   // um arquivo por serviço, um JSON por linha
const plannedOpenings = { computador: 11, celular: 6 };                   // 1 inicial e 10 normais no computador, 1 e 5 no celular
const pauseAfter = { computador: 6 };                                     // no computador, para depois de 6 e o Leaflet entra no meio
const contentTypes = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.svg': 'image/svg+xml', '.ttf': 'font/ttf' };

// ----------------------------------------------------------------------------------------------------
//                                    ARQUIVO DOS REGISTROS
// ----------------------------------------------------------------------------------------------------
function readRecords() {
  if (!fs.existsSync(recordsFile)) return [];                             // nenhuma abertura ainda
  const lines = fs.readFileSync(recordsFile, 'utf8').split('\n');         // uma abertura por linha
  return lines.filter((line) => line.trim() !== '').map((line) => JSON.parse(line));
}

function appendRecord(record) {
  fs.appendFileSync(recordsFile, JSON.stringify(record) + '\n', 'utf8');  // só acrescenta, nunca reescreve
}

function countByDevice(records) {
  const totals = { computador: 0, celular: 0 };                           // aberturas feitas em cada aparelho
  for (const record of records) totals[record.aparelho] = (totals[record.aparelho] ?? 0) + 1;
  return totals;
}

// ----------------------------------------------------------------------------------------------------
//                                      RESPOSTA A CADA PEDIDO
// ----------------------------------------------------------------------------------------------------
function sendFile(response, filePath) {
  const extension = path.extname(filePath);                               // define o tipo do arquivo
  response.writeHead(200, { 'Content-Type': contentTypes[extension] ?? 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(response);
}

function insideFolder(folder, requestedPath) {
  const fullPath = path.join(folder, requestedPath);                      // caminho pedido dentro da pasta
  return fullPath.startsWith(folder) ? fullPath : null;                   // impede sair da pasta com "../"
}

function handleRequest(request, response) {
  const address = new URL(request.url, 'http://localhost');               // separa o caminho da consulta
  const urlPath = decodeURIComponent(address.pathname);                   // caminho sem a parte depois do "?"

  if (request.method === 'POST' && urlPath === '/registro') {
    let body = '';                                                        // o JSON mandado pela página
    request.on('data', (piece) => { body += piece; });
    request.on('end', () => {
      const pageRecord = JSON.parse(body);                                // tempo e condições medidos na página
      const records = readRecords();                                      // para saber o número desta abertura
      const number = (countByDevice(records)[pageRecord.aparelho] ?? 0) + 1;   // conta por aparelho
      const saved = { ...pageRecord, servico: serviceName, numero: number, inicial: number === 1, data_hora: new Date().toISOString() };   // a primeira de cada aparelho é a inicial
      appendRecord(saved);
      console.log(`registro ${serviceName} ${saved.aparelho} n${number}: ${saved.resultado} ${saved.tempo_ms} ms ${saved.motivo}`);
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ numero: number, inicial: number === 1 }));
    });
    return;
  }

  if (urlPath === '/estado') {
    const records = readRecords();                                        // a página de início mostra o andamento
    const lastRecordTime = records.length > 0 ? records[records.length - 1].data_hora : null;   // hora do último registro, para os 30 s
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify({ servico: serviceName, feitas: countByDevice(records), planejadas: plannedOpenings, pausa: pauseAfter, ultimo_registro: lastRecordTime }));
    return;
  }

  if (urlPath === '/inicio') return sendFile(response, path.join(projectFolder, 'inicio.html'));

  for (const [prefix, folder] of Object.entries(extraFolders)) {
    if (urlPath.startsWith(prefix)) {
      const filePath = insideFolder(folder, urlPath.slice(prefix.length));   // arquivo dentro da pasta extra
      if (filePath && fs.existsSync(filePath)) return sendFile(response, filePath);
    }
  }

  const candidates = [urlPath, urlPath + '.html', path.join(urlPath, 'index.html')];   // jeitos que o Expo grava as páginas
  for (const candidate of candidates) {
    const filePath = insideFolder(builtSiteFolder, candidate);            // arquivo dentro da versão web
    if (filePath && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) return sendFile(response, filePath);
  }

  response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  response.end('não encontrado');
}

// ====================================================================================================
//                                           LIGAR
// ====================================================================================================
fs.mkdirSync(path.dirname(recordsFile), { recursive: true });             // a pasta de dados precisa existir

http.createServer(handleRequest).listen(port, '127.0.0.1', () => console.log(`${serviceName}: abra http://127.0.0.1:${port}/inicio neste computador`));

if (process.argv.includes('--rede')) {
  const homeAddress = process.argv[process.argv.indexOf('--rede') + 1];   // só o endereço do Wi-Fi de casa, nunca VPN nem rede virtual
  if (!/^192\.168\.\d+\.\d+$/.test(homeAddress ?? '')) throw new Error('Use --rede com o endereço do computador no Wi-Fi de casa, por exemplo --rede 192.168.0.10');
  http.createServer(handleRequest).listen(port, homeAddress, () => console.log(`${serviceName}: no celular, abra http://${homeAddress}:${port}/inicio`));
}
