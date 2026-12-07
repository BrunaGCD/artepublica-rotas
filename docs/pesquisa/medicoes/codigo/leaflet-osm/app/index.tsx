// ====================================================================================================
//                    MEDIÇÃO A: ABRIR O MAPA DO LEAFLET COM OS BLOCOS DO OPENSTREETMAP
// ====================================================================================================
// A página mede o tempo entre o começo da navegação da aba e o primeiro "load" da camada de blocos,
// e manda o resultado para o servidor local, que grava no arquivo de registros.
import 'leaflet/dist/leaflet.css';                                        // estilo do Leaflet, só CSS, não roda o Leaflet
import { useEffect, useRef, useState } from 'react';                     // estado da tela e código que roda depois de montar
import { Text, View } from 'react-native';                                // componentes do React Native, que viram HTML pelo React Native Web

import sample from '../amostra.json';                                     // as 30 obras sorteadas com a semente 42

const mapCenter: [number, number] = [-22.910972, -43.17156];              // mesmo centro do mapa do site
const mapZoom = 12;                                                       // mesmo zoom do mapa do site
const timeLimitInMs = 30000;                                              // sem aviso de fim em 30 s, conta como falha
const tileAddress = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';     // endereço exato pedido pela política dos blocos
const osmCredit = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';   // crédito visível no canto do mapa

type ChosenHeritage = { id: number; titulo: string } | null;              // obra clicada, para conferir que o marcador responde

export default function LeafletMapPage() {
  const mapContainer = useRef<View>(null);                                // a View vira uma div no navegador, e o mapa entra nela
  const [status, setStatus] = useState('carregando o mapa...');           // o que aparece no topo da página
  const [chosenHeritage, setChosenHeritage] = useState<ChosenHeritage>(null);   // começa sem obra clicada

  useEffect(() => {
    let finished = false;                                                 // garante um registro só por abertura
    let wentToBackground = document.visibilityState !== 'visible';        // aba escondida muda o tempo, então descarta
    let tilesWithError = 0;                                               // bloco com erro faz a abertura contar como falha
    const device = new URLSearchParams(window.location.search).get('aparelho') ?? 'computador';   // vem do botão da página de início

    const markBackground = () => { if (document.visibilityState !== 'visible') wentToBackground = true; };
    document.addEventListener('visibilitychange', markBackground);        // percebe se a aba saiu da frente antes do fim

    async function sendRecord(result: string, reason: string, timeInMs: number | null) {
      if (finished) return;                                               // o segundo aviso não conta
      finished = true;
      clearTimeout(timeLimitTimer);                                       // o limite de 30 s não precisa mais disparar

      const mapElement = mapContainer.current as unknown as HTMLElement;  // a div de verdade, para ler o tamanho
      const connection = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection;   // nem todo navegador informa
      const record = {
        servico: 'leaflet-osm',
        aparelho: device,
        tempo_ms: timeInMs === null ? '' : timeInMs.toFixed(1),           // uma casa decimal basta
        resultado: result,
        motivo: reason,
        blocos_com_erro: tilesWithError,
        foi_para_segundo_plano: wentToBackground,
        mapa_largura: mapElement?.clientWidth ?? '',
        mapa_altura: mapElement?.clientHeight ?? '',
        janela_largura: window.innerWidth,
        janela_altura: window.innerHeight,
        densidade_pixels: window.devicePixelRatio,
        conexao: connection?.effectiveType ?? '',
        navegador: navigator.userAgent,
      };

      const response = await fetch('/registro', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(record) });   // o servidor local grava no arquivo de registros
      const saved = await response.json();                                // número da abertura que o servidor deu
      const shownTime = timeInMs === null ? 'sem tempo' : `${timeInMs.toFixed(0)} ms`;   // texto curto para a tela
      setStatus(`registrado: abertura ${saved.numero} (${saved.inicial ? 'inicial' : 'normal'}) no ${device}, ${result}, ${shownTime}. Pode fechar esta aba.`);
    }

    const timeLimitTimer = setTimeout(() => sendRecord('falha', 'sem aviso de fim em 30 s', null), timeLimitInMs);   // conta a partir de quando a página montou

    async function startMap() {
      const leaflet = (await import('leaflet')).default;                  // o Leaflet só carrega no navegador, porque mexe na página ao carregar
      leaflet.Icon.Default.imagePath = '/leaflet-images/';                // ícones do próprio pacote, servidos pelo servidor local

      const mapElement = mapContainer.current as unknown as HTMLElement;  // div onde o mapa é desenhado
      const map = leaflet.map(mapElement, { center: mapCenter, zoom: mapZoom });   // mesmo enquadramento do site
      const tileLayer = leaflet.tileLayer(tileAddress, { maxZoom: 19, attribution: osmCredit });   // blocos do OSM, sem mudar o cache do navegador

      tileLayer.on('tileerror', () => { tilesWithError++; });             // conta os blocos que falharam antes do fim
      tileLayer.once('load', () => {
        const timeInMs = performance.now();                               // zero é o começo da navegação da aba
        if (tilesWithError > 0) return sendRecord('falha', 'bloco com erro', timeInMs);
        if (wentToBackground) return sendRecord('descartada', 'aba em segundo plano', timeInMs);
        return sendRecord('valida', '', timeInMs);
      });
      tileLayer.addTo(map);

      for (const heritage of sample.amostra) {
        const marker = leaflet.marker([Number(heritage.latitude), Number(heritage.longitude)], { title: heritage.titulo, alt: heritage.titulo, keyboard: true });   // nome da obra para o teclado e o leitor de tela
        marker.on('click', () => setChosenHeritage({ id: heritage.id, titulo: heritage.titulo }));   // mostra a obra no topo, sem trocar de página
        marker.addTo(map);
      }
    }

    startMap().catch((error) => sendRecord('falha', `erro ao montar o mapa: ${String(error).slice(0, 200)}`, null));
    return () => document.removeEventListener('visibilitychange', markBackground);
  }, []);

  return (
    <View style={{ padding: 8 }}>
      <Text>Leaflet 1.9.4 com blocos do OpenStreetMap. {status}</Text>
      <Text>{chosenHeritage ? `Obra clicada: ${chosenHeritage.id}, ${chosenHeritage.titulo}` : 'Nenhuma obra clicada.'}</Text>
      <View ref={mapContainer} style={{ width: '100%', maxWidth: 1280, height: 720, marginTop: 8 }} />
    </View>
  );
}
