/// <reference types="google.maps" />
// ====================================================================================================
//                               MEDIÇÃO A: ABRIR O MAPA DO GOOGLE MAPS
// ====================================================================================================
// Mesma biblioteca e mesmo jeito de criar o mapa e os marcadores do Map.web.tsx do site. A página mede
// o tempo entre o começo da navegação da aba e o primeiro "tilesloaded", e manda o resultado para o
// servidor local, que grava no arquivo de registros.
import { useEffect, useRef, useState } from 'react';                     // estado da tela e código que roda depois de montar
import { Text, View } from 'react-native';                                // componentes do React Native, que viram HTML pelo React Native Web
import { Status, Wrapper } from '@googlemaps/react-wrapper';              // biblioteca que o site usa para carregar o Google Maps

import sample from '../amostra.json';                                     // as 30 obras sorteadas com a semente 42

const googleMapsKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY ?? '';      // vem do .env na geração da página, nunca aparece na tela
const mapCenter = { lat: -22.910972, lng: -43.17156 };                    // mesmo centro do mapa do site
const mapZoom = 12;                                                       // mesmo zoom do mapa do site
const demoMapId = 'DEMO_MAP_ID';                                          // Map ID do exemplo oficial da Demo Key, porque o do site é privado
const timeLimitInMs = 30000;                                              // sem aviso de fim em 30 s, conta como falha
const pinColor = '#c2185b';                                               // magenta, parecido com o do site

type ChosenHeritage = { id: number; titulo: string } | null;              // obra clicada, para conferir que o marcador responde
type RecordSender = (result: string, reason: string, timeInMs: number | null) => void;   // grava uma abertura

// ----------------------------------------------------------------------------------------------------
//                          REGISTRO DA ABERTURA, IGUAL AO DA PÁGINA DO LEAFLET
// ----------------------------------------------------------------------------------------------------
function createRecordSender(mapElement: () => HTMLElement | null, onSaved: (message: string) => void) {
  let finished = false;                                                   // garante um registro só por abertura
  let wentToBackground = document.visibilityState !== 'visible';          // aba escondida muda o tempo, então descarta
  const device = new URLSearchParams(window.location.search).get('aparelho') ?? 'computador';   // vem do botão da página de início
  document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') wentToBackground = true; });

  const sendRecord: RecordSender = async (result, reason, timeInMs) => {
    if (finished) return;                                                 // o segundo aviso não conta
    finished = true;
    const finalResult = result === 'valida' && wentToBackground ? 'descartada' : result;   // válida só se a aba ficou na frente
    const finalReason = finalResult === 'descartada' ? 'aba em segundo plano' : reason;
    const connection = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection;   // nem todo navegador informa
    const record = {
      servico: 'google',
      aparelho: device,
      tempo_ms: timeInMs === null ? '' : timeInMs.toFixed(1),             // uma casa decimal basta
      resultado: finalResult,
      motivo: finalReason,
      blocos_com_erro: '',                                                // o Google não avisa bloco por bloco
      foi_para_segundo_plano: wentToBackground,
      mapa_largura: mapElement()?.clientWidth ?? '',
      mapa_altura: mapElement()?.clientHeight ?? '',
      janela_largura: window.innerWidth,
      janela_altura: window.innerHeight,
      densidade_pixels: window.devicePixelRatio,
      conexao: connection?.effectiveType ?? '',
      navegador: navigator.userAgent,
    };
    const response = await fetch('/registro', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(record) });   // o servidor local grava no arquivo de registros
    const saved = await response.json();                                  // número da abertura que o servidor deu
    const shownTime = timeInMs === null ? 'sem tempo' : `${timeInMs.toFixed(0)} ms`;   // texto curto para a tela
    onSaved(`registrado: abertura ${saved.numero} (${saved.inicial ? 'inicial' : 'normal'}) no ${device}, ${finalResult}, ${shownTime}. Pode fechar esta aba.`);
  };
  return sendRecord;
}

// ----------------------------------------------------------------------------------------------------
//                          PIN DO MARCADOR, O MESMO DESENHO DO MAP.WEB.TSX
// ----------------------------------------------------------------------------------------------------
function createPinContent(color: string): HTMLElement {
  const container = document.createElement('div');                       // o AdvancedMarkerElement aceita qualquer HTML
  container.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="44" viewBox="-12 -42 24 44">
      <path d="M 0,0 C -2,-20 -10,-22 -10,-30 A 10,10 0 1,1 10,-30 C 10,-22 2,-20 0,0 z M -2,-30 a 2,2 0 1,1 4,0 2,2 0 1,1 -4,0"
            fill="${color}" fill-opacity="1" stroke="#000" stroke-width="2" />
    </svg>
  `;
  return container;
}

// ----------------------------------------------------------------------------------------------------
//                                      MAPA E MARCADORES
// ----------------------------------------------------------------------------------------------------
function GoogleMap({ sendRecord, mapContainer, onChoose }: { sendRecord: RecordSender; mapContainer: React.RefObject<HTMLDivElement | null>; onChoose: (heritage: ChosenHeritage) => void }) {
  useEffect(() => {
    if (!mapContainer.current) return;                                    // a div ainda não existe
    const map = new window.google.maps.Map(mapContainer.current, { center: mapCenter, zoom: mapZoom, mapId: demoMapId });   // como no site, trocando só o Map ID
    google.maps.event.addListenerOnce(map, 'tilesloaded', () => sendRecord('valida', '', performance.now()));   // zero é o começo da navegação da aba

    for (const heritage of sample.amostra) {
      const marker = new google.maps.marker.AdvancedMarkerElement({ map, position: { lat: parseFloat(heritage.latitude), lng: parseFloat(heritage.longitude) }, content: createPinContent(pinColor), gmpClickable: true, title: heritage.titulo });   // o site não usa title; aqui ele entra para achar o marcador
      marker.addListener('gmp-click', () => onChoose({ id: heritage.id, titulo: heritage.titulo }));   // mostra a obra no topo, sem trocar de página
    }
  }, []);

  return null;
}

export default function GoogleMapPage() {
  const mapContainer = useRef<HTMLDivElement | null>(null);              // div onde o Google desenha o mapa
  const [status, setStatus] = useState('carregando o mapa...');           // o que aparece no topo da página
  const [chosenHeritage, setChosenHeritage] = useState<ChosenHeritage>(null);   // começa sem obra clicada
  const [sendRecord, setSendRecord] = useState<RecordSender | null>(null);   // só existe no navegador

  useEffect(() => {
    const sender = createRecordSender(() => mapContainer.current, setStatus);   // começa a vigiar a aba assim que a página monta
    (window as Window & { gm_authFailure?: () => void }).gm_authFailure = () => sender('falha', 'erro de autenticação da chave', null);   // aviso do Google quando a chave é recusada
    const timeLimitTimer = setTimeout(() => sender('falha', 'sem aviso de fim em 30 s', null), timeLimitInMs);
    setSendRecord(() => sender);
    return () => clearTimeout(timeLimitTimer);
  }, []);

  function showLibraryStatus(libraryStatus: Status) {
    if (libraryStatus === Status.FAILURE && sendRecord) sendRecord('falha', 'a biblioteca do Google não carregou', null);
    return <Text>{libraryStatus === Status.FAILURE ? 'O Google Maps não carregou.' : ''}</Text>;
  }

  return (
    <View style={{ padding: 8 }}>
      <Text>Google Maps com @googlemaps/react-wrapper 1.2.0. {status}</Text>
      <Text>{chosenHeritage ? `Obra clicada: ${chosenHeritage.id}, ${chosenHeritage.titulo}` : 'Nenhuma obra clicada.'}</Text>
      <div ref={mapContainer} style={{ width: '100%', maxWidth: 1280, height: 720, marginTop: 8 }} />
      {sendRecord && (
        <Wrapper apiKey={googleMapsKey} libraries={['marker']} render={showLibraryStatus}>
          <GoogleMap sendRecord={sendRecord} mapContainer={mapContainer} onChoose={setChosenHeritage} />
        </Wrapper>
      )}
    </View>
  );
}
