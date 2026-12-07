# Projeto do backend de rotas

O documento detalha como o backend de rotas funciona, para orientar a programação. A decisão e os motivos estão
no [ADR 002](adr/ADR-002-calculo-de-rotas-e-api.md), e o arquivo dos roteiros e as regras de quais obras podem entrar
neles, no [ADR 003](adr/ADR-003-roteiros-em-arquivo-e-obras-elegiveis.md). Aqui, "roteiro" é sempre o que fica guardado (as obras e, quando houver, a
ordem de visita), e "traçado" é sempre o caminho pelas ruas que o Google devolve a cada pedido.

## 1. O que o backend faz

O backend é um servidor em Hono, no Node.js, usado só pelo site. Todo pedido segue o mesmo caminho: o site pede
ao backend, e o backend chama a Routes API do Google, lê e guarda os roteiros num arquivo JSON (ADR 003) e devolve
a resposta ao site.

O site envia o roteiro, o modo e, no uso, a posição da pessoa, e recebe a ordem, o traçado, a distância e o tempo.
O site cuida da espera pela resposta e dos erros de rede.

A ligação com o Google fica num módulo em TypeScript, uma parte separada do código dentro do backend, que não
depende do servidor, da tela nem dos roteiros guardados. Em volta dele, o backend confere o pedido, chama o módulo,
lê ou grava os roteiros e responde.

Quando liga, o backend lê as 504 obras dos dados que o site já usa (a pasta `assets/data`) e aplica as regras de
bloqueio do ADR 003, que deixam 448 delas entrar em roteiros. Os roteiros ficam num arquivo JSON do backend
(`backend/data/routes.json`): o roteiro manual guarda as obras na ordem de visita, e o sem ordem guarda só o grupo
de obras. Toda leitura e gravação passa por uma parte só do código (`backend/src/database/database.ts`), com seis
operações: listar as obras que podem entrar em roteiros, buscar obras pelo ID, listar os roteiros, abrir um
roteiro, criar um roteiro e mudar um roteiro. O banco de dados do sistema é desenvolvido em outro projeto do grupo,
e, para trocar o arquivo por ele, basta outra função com as mesmas seis operações, sem mudar nenhuma outra parte do
backend.

Se o backend estiver em outro endereço (outro protocolo, domínio ou porta), o navegador só deixa o site ler as
respostas dele se o backend autorizar o site, e essa autorização é o CORS (MDN, 2026). O Hono já traz uma parte
pronta para configurar o CORS (Hono, 2026d).

O backend pede dois pacotes, o `hono` e o `@hono/node-server` (Hono, 2026a). Para publicá-lo, eu também preciso
de uma hospedagem que rode um servidor, e ela ainda não foi definida. Como o site e o backend são publicados
separados, o site só pede rotas se o backend estiver no ar.

O Node.js executa TypeScript, mas não confere os tipos e não aceita os atalhos de importação do `tsconfig.json`
(Node.js, 2026b), que o site tem. Por isso, o backend usa caminhos relativos entre os arquivos e valida os dados
recebidos, já que um erro de tipo não impede o código de rodar. Os tipos são conferidos à parte, pelo
`npm run typecheck`, e o backend roda direto no Node.js, com o `npm start`.

Durante o desenvolvimento, o backend usa a Demo Key do Google. Ela serve só para avaliação e teste, e o uso em
produção é proibido (Google, 2026e), então a chave de produção, com faturamento, fica para a integração com a
plataforma.

## 2. Os dois roteiros e a ordem otimizada

O sistema trabalha com três formas de ordenar as obras, separadas por quem decide:

- Com intenção, montados pela equipe responsável pela plataforma e guardados pelo backend:
  - Roteiro manual: quem monta escolhe as obras e a ordem, que conta uma história, como ir da obra mais antiga
    para a mais recente. Essa ordem depende de uma pessoa, e não da distância nem do tempo, então não precisa ser
    a mais rápida.
  - Roteiro sem ordem: quem monta escolhe só as obras, e a intenção está nessa escolha. A ordem de visita é a
    ordem otimizada, calculada pelo Google no uso.
- Sem intenção, calculada automaticamente e nunca guardada:
  - Ordem otimizada: a ordem em que o Google coloca as obras pelo tempo de viagem.

Comparar a ordem com intenção do roteiro manual com uma ordem calculada só pelo tempo de viagem, com as mesmas
obras, atende ao objetivo 4 do Projeto, que compara as rotas automáticas com a curadoria manual.

A montagem acontece antes de existir um usuário, então nenhum roteiro tem posição inicial. No uso, a pessoa
escolhe um roteiro guardado e o modo, e o backend pede ao Google o traçado daquele dia, a partir da posição dela.
Esse traçado não é guardado.

| Roteiro | Quem decide a ordem | O que é guardado | Prévia ao montar | No uso |
|---|---|---|---|---|
| Manual | quem monta | a ordem | o traçado do Google entre as obras, no modo escolhido, com a ordem otimizada ao lado, nos três modos | da posição da pessoa até a 1ª obra, depois na ordem guardada |
| Sem ordem | o Google, pela ordem otimizada | o grupo de obras, sem ordem | a ordem otimizada entre as próprias obras, com um aviso | a ordem otimizada a partir da posição da pessoa |

### A ordem otimizada

A ordem otimizada é a ordem em que o Google coloca as obras pelo tempo de viagem, achada com um pedido só, por uma
volta da qual o backend corta um trecho (seção 4). O backend usa a mesma conta em dois momentos:

1. **Na montagem, sem posição inicial:** a volta parte de uma das obras, e o corte é no trecho mais demorado. Ela
   é a prévia do roteiro sem ordem, no modo escolhido por quem monta. Ela também aparece ao lado do roteiro
   manual, a pé, de bicicleta e de carro, com o tempo e a distância, para a pessoa comparar as duas ordens com as
   mesmas obras, mesmo que a ordem otimizada desfaça a intenção. O tempo é o que mais importa, e a distância vem
   junto.
2. **No uso, a partir da posição da pessoa:** a volta parte da posição dela, e o corte é o trecho que volta até
   ela. Ela é a ordem do roteiro sem ordem naquele dia.

Nada da ordem otimizada é guardado, em nenhum dos dois momentos. Como não está claro se a ordem devolvida pelo
Google pode ser guardada (ADR 002), ela é pedida de novo sempre que for preciso. Para usar a ordem otimizada das
obras de um roteiro manual, quem monta guarda as mesmas obras como um roteiro sem ordem.

### Roteiro manual

- **Montagem:** quem monta escolhe as obras e a ordem.
- **Prévia:** enquanto a pessoa monta, o backend pede ao Google o traçado entre as obras, na ordem escolhida, sem
  posição inicial e no modo escolhido por ela, e devolve ao site o traçado, a distância e o tempo. Assim, ela nota
  trechos muito longos ou ruins (uma contramão para carro, por exemplo). Ao lado, aparece a ordem otimizada das
  mesmas obras em cada modo, para ela comparar e repensar a ordem.
- **O que é guardado:** só a ordem, que é escolhida por quem monta (ADR 003).
- **Uso:** a pessoa escolhe o modo, e o backend pede o traçado que vai da posição dela até a primeira obra e depois
  segue a ordem guardada até a última.

### Roteiro sem ordem

- **Montagem:** quem monta só escolhe as obras (do mesmo tipo, por exemplo), e a intenção está nessa escolha.
- **Prévia:** a ordem otimizada entre as próprias obras, na montagem, no modo escolhido por quem monta, como na
  prévia do roteiro manual. Junto dela aparece um aviso de que a prévia só mostra se o conjunto de obras é
  realista, ou seja, se nenhuma ficou longe demais sem querer, e de que o traçado vai mudar muito no uso, porque
  parte da posição da pessoa.
- **O que é guardado:** só o grupo de obras (ADR 003). A ordem da prévia e a ordem calculada no uso não são
  guardadas.
- **Uso:** a pessoa escolhe o modo, e o Google calcula a ordem otimizada a partir da posição dela naquele dia.

O arquivo dos roteiros nunca guarda o traçado, a distância nem o tempo devolvidos pelo Google, em nenhum dos dois
roteiros (ADR 002).

## 3. Os modos

O pedido ao Google tem o campo `travelMode`, que define o modo de viagem (Google, 2026b), e eu uso três valores
dele: `WALK` (a pé), `BICYCLE` (bicicleta) e `DRIVE` (carro) (Google, 2026g). A página de cobertura marca o
caminho a pé, de bicicleta e de carro no Brasil com boa qualidade de dados (Google, 2026c).

Nos testes, pelo servidor e com a Demo Key, os três modos aceitaram paradas no meio e a
reordenação, e devolveram a ordem, a distância, a duração e o traçado (David, 2026b).

Cada modo entra num lugar diferente:

1. Na prévia do roteiro manual e na do roteiro sem ordem, vale o modo escolhido por quem monta.
2. A ordem otimizada ao lado do roteiro manual é pedida nos três modos, um pedido por modo, cada vez que aparece.
3. No uso, a pessoa escolhe o modo, e o traçado do dia é pedido nele.

A ordem otimizada pode mudar de um modo para outro. No teste, com as mesmas obras, o carro trocou a ordem das
paradas, e a pé e de bicicleta mantiveram a ordem enviada (David, 2026b).

## 4. A volta passo a passo e o corte

O pedido ao Google tem um início, as paradas do meio e um destino obrigatório, e a reordenação
(`optimizeWaypointOrder`) só mexe nas paradas do meio (Google, 2026b). Para o Google ordenar todas as obras num
pedido só, sem que eu precise fixar a primeira e a última, o backend segue três passos:

1. O backend pede uma volta: o início e o destino ficam no mesmo ponto, todas as obras ficam como paradas do
   meio, e a reordenação fica ligada.
2. O backend lê a duração e a distância de cada trecho da volta (o campo `legs` da resposta), que vêm na ordem da
   viagem (Google, 2026b). No teste, os trechos vieram na ordem já reordenada pelo Google (David, 2026b).
3. O backend corta um trecho da volta. O que sobra é a ordem otimizada, que começa na obra logo depois do trecho
   cortado e termina na obra logo antes dele.

Qual trecho é cortado depende do momento da ordem otimizada (seção 2):

1. **Na montagem** (ao lado do roteiro manual e na prévia do roteiro sem ordem): a volta parte de qualquer uma das
   obras (a primeira do roteiro manual, por exemplo), e o backend corta o trecho mais demorado. O corte olha o
   tempo, e não a distância, porque a reordenação do Google otimiza principalmente o tempo de viagem (Google,
   2026a).
2. **No uso do roteiro sem ordem:** a volta parte da posição da pessoa, e o corte é sempre o último trecho, que
   volta até ela. Assim, o roteiro começa na posição da pessoa, e o traçado do dia sai dos outros trechos da mesma
   resposta, porque cada trecho traz o próprio traçado (Google, 2026b).

O resultado da volta é uma aproximação, e nenhuma ordem é chamada de "a melhor". No teste, com 4
obras a pé, a volta cortada no trecho mais demorado ficou 43 s (1,57%) mais demorada que o melhor dos 12 pares de
início e fim, porque o tempo entre duas das obras mudou com o sentido do trecho, e usou 1 pedido em vez de 12
(David, 2026b). Esse resultado vale para um caso só, com 4 obras perto umas das outras, e a diferença pode ser
maior com mais obras, em outro modo ou em outra região.

No uso do roteiro sem ordem, o Google ordena a volta inteira, inclusive o trecho que volta até a pessoa, então a
ordem pode favorecer terminar perto de onde ela começou, mesmo que ela não precise voltar.

Como a ordem otimizada é pedida de novo a cada vez, o resultado pode variar entre um pedido e outro. No teste,
pedidos iguais variaram alguns segundos (David, 2026b).

## 5. Os limites de obras

O Google aceita até 25 paradas no meio de um pedido (Google, 2026b). O caso mais apertado é o uso do roteiro sem
ordem: a volta começa e termina na posição da pessoa, e todas as obras ficam no meio, então cabem 25 obras. Os
outros pedidos têm uma obra no início ou no destino e aceitariam 26.

Para a regra ser uma só, **os dois roteiros têm no máximo 25 obras**. Assim, um roteiro manual sempre pode ser
comparado com a ordem otimizada e transformado num roteiro sem ordem com as mesmas obras.

O backend recusa um roteiro com mais de 25 obras.

## 6. A localização

A posição da pessoa só entra no pedido daquele dia e não é guardada. Os termos gerais do Google Maps Platform
exigem avisar a pessoa antes e ter o consentimento dela para obter ou guardar a localização (Google, 2026h, seção
4.4(c)(iii)). Por isso, antes de pedir a posição, o site mostra um aviso e só pede a posição depois que a pessoa
aceitar.

Se a pessoa não aceitar, o roteiro continua sem a posição dela:

1. **Roteiro manual:** o traçado começa na primeira obra e segue a ordem guardada, como na prévia.
2. **Roteiro sem ordem:** o backend usa a mesma volta da prévia, entre as próprias obras, cortada no trecho mais
   demorado.

Nos dois casos, o site avisa que o traçado não parte de onde a pessoa está.

## 7. Os avisos na tela

O site mostra estes avisos:

1. **Beta, a pé e de bicicleta:** as rotas do Google a pé e de bicicleta estão em teste (beta) e podem não mostrar
   calçadas ou ciclovias com clareza. O Google exige mostrar esse aviso em todo traçado a pé ou de bicicleta
   exibido (Google, 2026g).
2. **Ordem otimizada:** a ordem pode mudar de um modo para outro (seção 3).
3. **Comparação:** a comparação entre o roteiro manual e a ordem otimizada mostra o tempo e a distância de cada
   um, e a distância é pelas ruas.
4. **Prévia do roteiro sem ordem:** a prévia só mostra se o conjunto de obras é realista, ou seja, se nenhuma ficou
   longe demais sem querer, e o traçado vai mudar muito no uso, porque parte da posição da pessoa (seção 2).
5. **Localização:** o aviso antes de pedir a posição (seção 6).
6. **Erro:** a mensagem quando o Google falha (seção 9).

## 8. A senha de administrador

A equipe responsável pela plataforma é a única que monta roteiros, e usar um roteiro é aberto, sem login.

No protótipo, a montagem é protegida por uma senha de administrador guardada no backend, numa variável de
ambiente, sem contas de usuário, porque o protótipo só precisa impedir que qualquer pessoa monte roteiros.

Quem monta digita a senha no site antes de abrir a montagem, e a tela a confere num endereço próprio do backend
(`POST /assembly/check-password`), que só responde se a senha está certa ou não. Depois, o site envia a mesma
senha ao backend junto de cada pedido de montagem. A senha nunca fica no código do site, porque as variáveis `EXPO_PUBLIC_` ficam visíveis para qualquer pessoa que abrir o site (Expo,
2026b).

A senha protege os pedidos de montagem: guardar ou mudar um roteiro e pedir as prévias e a comparação com a
ordem otimizada. O uso de um roteiro não pede senha.

A conferência da senha fica num lugar só do backend, na frente de todos os pedidos de montagem, para ser trocada
pelo login real da plataforma na integração.

A senha não é um login: ela só impede que qualquer pessoa monte roteiros no protótipo. O login real fica para a
integração com a plataforma.

## 9. Quando o Google falha

O Google pode falhar de três jeitos: um erro, o limite diário atingido ou a Demo Key deixando de aceitar algum
recurso.

Na primeira versão, o backend devolve um erro ao site, e o site mostra uma mensagem de erro clara, dizendo que o traçado
não pôde ser calculado naquele momento. O roteiro guardado não muda.

Os testes indicam que a Demo Key atende aos pedidos do backend: pelo servidor, sem navegador, ela
aceitou os três modos, paradas no meio, a reordenação e a volta com o início igual ao destino (David, 2026b).
Porém, a página da Demo Key só descreve o Compute Routes como a rota entre dois locais (Google, 2026d), e os termos
dela deixam o Google mudar ou zerar os limites e encerrar o acesso a qualquer momento, sem aviso (Google, 2026e).
Por isso, a mensagem de erro precisa existir desde a primeira versão.

O limite diário também pesa. Na Demo Key, os pedidos com reordenação contam no limite diário, cujo valor a página
dela não informa (Google, 2026d), e, na chave paga, eles são cobrados a uma taxa maior, no item de cobrança Compute
Routes Pro (Google, 2026a). A ordem otimizada ao lado do roteiro manual faz três desses pedidos cada vez que
aparece na montagem (um por modo), a prévia do roteiro sem ordem faz um, e o uso do roteiro sem ordem faz um a
cada vez. Como a ordem otimizada não é guardada e o limite não é informado, eu não sei quantas montagens por dia
ele aguenta. Quando ele acabar, o site mostra a mensagem de erro até o dia seguinte.

## 10. Custo e economia

Com a Demo Key, os pedidos não geram cobrança, mas a chave da integração vai ser paga (seção 1). Por isso, eu
levantei quanto custa cada ação do backend e o que deixa um pedido mais caro, para o backend já ser escrito
gastando o menos possível.

Os preços são os da lista global do Google, em dólares (a outra lista da página é só da Índia), e valem para a
página atualizada em 19/11/2026, então podem mudar até a integração.

### Como o Google cobra

A Routes API cobra cada pedido ao Compute Routes, e cada pedido cai num de três tipos de cobrança, Essentials, Pro
ou Enterprise, conforme os recursos que ele usa (Google, 2026j). Pela página dos tipos de cobrança, um pedido que
usa qualquer recurso de um tipo mais caro é cobrado inteiro nesse tipo, e só um tipo por pedido (Google, 2026k).
Por exemplo, um pedido com reordenação e 25 paradas no meio conta como um pedido Pro, e não como dois.

A mesma página diz que o que é cobrado é o pedido que deu certo (Google, 2026k), então, pelo que ela diz, um pedido
que volta com erro não entra na conta.

Cada tipo tem uma cota grátis por mês, e depois dela o preço é a cada mil pedidos cobrados, numa faixa que depende
do volume do mês (Google, 2026i). Pelo exemplo da página de preços, a primeira faixa paga começa logo depois da
cota grátis:

| Tipo | Cota grátis por mês | Da cota até 100.000 | 100.001 a 500.000 | 500.001 a 1.000.000 | 1.000.001 a 5.000.000 | Acima de 5.000.000 |
|---|---|---|---|---|---|---|
| Essentials | 10.000 | US$ 5,00 | US$ 4,00 | US$ 3,00 | US$ 1,50 | US$ 0,38 |
| Pro | 5.000 | US$ 10,00 | US$ 8,00 | US$ 6,00 | US$ 3,00 | US$ 0,75 |
| Enterprise | 1.000 | US$ 15,00 | US$ 12,00 | US$ 9,00 | US$ 4,50 | US$ 1,14 |

A página de preços também soma o uso do mês de todos os projetos ligados à mesma conta de faturamento (Google,
2026i). Se a conta da plataforma já usar o Compute Routes em outro lugar, a cota grátis é dividida com esse uso, e
eu ainda não sei se ela usa.

### O tipo de cobrança de cada ação

O número de paradas no meio de cada pedido sai do jeito como o backend monta o pedido (seções 2 e 4), e, num
roteiro de n obras, ele muda de uma ação para outra:

| Ação | Pedidos | Paradas no meio | Tipo de cobrança e motivo | Cota grátis por mês | Preço depois da cota (até 100.000) |
|---|---|---|---|---|---|
| 1. Prévia do roteiro manual | 1 | n − 2 (a 1ª obra no início e a última no destino) | Essentials até 12 obras; Pro de 13 a 25, porque passa de 10 paradas no meio | 10.000 (Essentials) ou 5.000 (Pro) | US$ 5,00 ou US$ 10,00 a cada mil |
| 2. Ordem otimizada ao lado do manual | 3, um por modo | n − 1 (a volta parte de uma obra) | Pro, pela reordenação | 5.000 | US$ 10,00 a cada mil |
| 3. Prévia do roteiro sem ordem | 1 | n − 1 | Pro, pela reordenação | 5.000 | US$ 10,00 a cada mil |
| 4. Uso do roteiro manual | 1 | n − 1 (a posição da pessoa no início e a última obra no destino) | Essentials até 11 obras; Pro de 12 a 25, porque passa de 10 paradas no meio | 10.000 (Essentials) ou 5.000 (Pro) | US$ 5,00 ou US$ 10,00 a cada mil |
| 5. Uso do roteiro sem ordem | 1 | n (a volta parte da posição da pessoa) | Pro, pela reordenação | 5.000 | US$ 10,00 a cada mil |

A cota é de cada tipo, e não de cada ação, então todas as ações Pro dividem os mesmos 5.000 pedidos grátis do mês.
Se a pessoa não aceitar dar a localização (seção 6), o uso do roteiro manual fica igual à prévia, e o do roteiro
sem ordem usa a volta da prévia, ainda em Pro.

### O que encarece um pedido

Pelas páginas de cobrança, estes são os pontos que mudam o preço:

1. **Reordenação** (`optimizeWaypointOrder`): leva o pedido para Pro (Google, 2026a; 2026k). O projeto usa nas ações
   2, 3 e 5, e os testes já pediram com ela (David, 2026b).
2. **De 11 a 25 paradas no meio:** levam o pedido para Pro (Google, 2026k; 2026l). Os testes usaram no máximo 3
   paradas, mas, com o limite de 25 obras (seção 5), a prévia do roteiro manual passa para Pro a partir de 13
   obras, e o uso, a partir de 12.
3. **Trânsito:** o `routingPreference` em `TRAFFIC_AWARE` ou `TRAFFIC_AWARE_OPTIMAL` leva o pedido para Pro (Google,
   2026k), e o trânsito em tempo real, ligado pelo horário de partida "now", é cobrado a uma taxa maior (Google,
   2026j). Os testes não mandaram nenhum dos dois.
4. **Lado da rua, direção do veículo e parada do veículo** (side of road, heading e vehicle stopover): levam o pedido
   para Pro (Google, 2026k). O projeto não usa.
5. **Recursos Enterprise:** rota de moto, cálculo de pedágio, trânsito ao longo do traçado e rota de veículo grande
   (Google, 2026k). O projeto não usa, porque os modos são só `WALK`, `BICYCLE` e `DRIVE`.
6. **Número de pedidos:** cada pedido é cobrado (Google, 2026j), então a comparação nos três modos custa 3 pedidos
   Pro cada vez que aparece.

Os campos pedidos na resposta (`FieldMask`) não aparecem nas páginas de cobrança como motivo de preço, então, pelo
que elas dizem, um campo a mais não muda o tipo de cobrança. Os testes pediram só a distância, a duração, o
traçado, a ordem e, na volta, a duração e a distância de cada trecho (David, 2026b). O modo de viagem também não
aparece como motivo de preço, fora a rota de moto.

### Exemplo de conta

O exemplo é ilustrativo, e não uma previsão, porque eu não sei quantas montagens e usos a plataforma vai ter. Eu fiz
a conta por script, a partir da tabela de preços, com o
[`pesquisa/custo_google/conta_custo.mjs`](pesquisa/custo_google/conta_custo.mjs), que não faz nenhum pedido ao Google
e cuja saída está em [`saida_conta_custo.txt`](pesquisa/custo_google/saida_conta_custo.txt), com 100 montagens de roteiro manual por mês, cada uma com 1
prévia e 1 comparação nos três modos, e 1.000 usos, metade de roteiro manual e metade de roteiro sem ordem:

| Cenário | Pedidos Essentials | Pedidos Pro | Custo no mês, com a cota grátis | Custo no mês, se a cota já tivesse acabado |
|---|---|---|---|---|
| Roteiros de 10 obras, com as regras abaixo | 600 | 800 | US$ 0,00 | US$ 11,00 |
| Roteiros de 25 obras, com as regras abaixo | 0 | 1.400 | US$ 0,00 | US$ 14,00 |
| Roteiros de 10 obras, com prévia e comparação a cada uma de 20 mudanças por montagem | 2.500 | 6.500 | US$ 15,00 | US$ 77,50 |
| Roteiros de 25 obras, com prévia e comparação a cada uma de 20 mudanças por montagem | 0 | 9.000 | US$ 40,00 | US$ 90,00 |

As 20 mudanças por montagem são só uma suposição para mostrar o peso das regras. Nesse volume, o que mais pesa é a
comparação nos três modos, porque cada vez que ela roda gasta 3 pedidos Pro, e na cota Pro de 5.000 pedidos cabem
1.666 comparações no mês, se nenhuma outra ação Pro usar a cota.

### Regras para economizar

1. **A comparação nos três modos só roda quando quem monta pede**, por um botão, e não a cada mudança no roteiro.
   Cada comparação que deixa de rodar economiza 3 pedidos Pro, ou US$ 0,03 depois da cota, pela tabela. No exemplo
   acima, essa regra e a seguinte separam US$ 0,00 de US$ 15,00 ou US$ 40,00 no mês.
2. **A prévia é pedida quando a pessoa termina de mexer na ordem ou pede**, e não a cada obra colocada ou trocada de
   lugar. Cada prévia a menos economiza 1 pedido, ou seja, US$ 0,005 depois da cota em Essentials (roteiro manual de
   até 12 obras) e US$ 0,01 em Pro (roteiro manual de 13 a 25 obras e toda prévia do roteiro sem ordem).
3. **O backend pede só os campos que usa** na máscara (`FieldMask`), que já é obrigatória em todo pedido (Google,
   2026b). Pela tabela, essa regra não muda o preço, porque as páginas de cobrança não ligam o preço aos campos, mas
   deixa a resposta menor.
4. **O backend não usa opções que encarecem sem necessidade:** nada de `routingPreference` com trânsito, horário de
   partida "now", lado da rua, direção ou parada do veículo, pedágio, trânsito ao longo do traçado ou rota de moto.
   Com isso, a prévia do roteiro manual fica em Essentials até 12 obras, e o uso, até 11. Um pedido que fosse para
   Pro sem precisar custaria US$ 0,01 em vez de US$ 0,005 depois da cota, e um que fosse para Enterprise custaria
   US$ 0,015, com uma cota grátis de só 1.000 pedidos.
5. **O uso pede o traçado uma vez**, quando a pessoa escolhe o roteiro e o modo, e só pede de novo se ela trocar de
   modo ou pedir. Cada pedido repetido que deixa de sair economiza US$ 0,005 ou US$ 0,01 depois da cota, conforme o
   tipo do pedido.

O limite de 25 obras continua (seção 5), mas, pelo custo, um roteiro manual com até 11 obras fica todo em Essentials
(a prévia e o uso), e um com 13 ou mais fica todo em Pro. Eu não guardo respostas do Google para economizar
pedidos, porque os termos não deixam claro se pode (seção 2).

## 11. Os testes com respostas falsas do Google

O módulo recebe de fora a função que chama o Google. Nos testes, eu passo uma função falsa, que devolve respostas
prontas, então os testes não gastam pedidos e rodam sem servidor, arquivo dos roteiros ou tela. O Hono também permite testar o
backend em volta do módulo sem abrir o servidor (Hono, 2026e).

Os testes conferem que:

1. **Roteiro manual:** a prévia pede o traçado entre as obras, na ordem guardada, sem posição inicial e no modo
   escolhido, e o uso parte da posição da pessoa e segue a ordem guardada até a última obra.
2. **Ordem otimizada ao lado do roteiro manual:** ela usa as obras do roteiro manual, sem posição inicial, faz um
   pedido para cada modo (`WALK`, `BICYCLE` e `DRIVE`) e nunca é gravada no arquivo dos roteiros.
3. **Roteiro sem ordem:** a prévia é a ordem otimizada da montagem, com a volta entre as obras do grupo cortada no
   trecho mais demorado; no uso, a volta parte da posição da pessoa, o trecho cortado é sempre o que volta até
   ela, e a ordem calculada não é gravada.
4. **Corte da volta:** com respostas falsas em que o trecho mais demorado não é o mais longo, a ordem otimizada da
   montagem corta o trecho mais demorado, e a ordem começa na obra logo depois do corte.
5. **Limites:** o backend recusa um roteiro com mais de 25 obras e aceita um com 25 nos dois tipos.
6. **Dados inválidos:** o backend recusa dados inválidos.
7. **Senha:** o backend recusa os pedidos de montagem sem a senha ou com a senha errada, e o uso de um roteiro
   funciona sem senha.
8. **Falha do Google:** para um erro, para o limite diário atingido e para um recurso recusado pela Demo Key, o
   backend devolve um erro ao site, e o roteiro guardado não muda.
9. **Arquivo dos roteiros:** o manual volta na ordem guardada e o sem ordem pelo grupo, mesmo depois de religar o
   backend, um roteiro com uma obra que não existe não é gravado, e o backend não liga se um roteiro guardado
   citar uma obra que sumiu dos dados do site.
10. **Regras das obras:** cada regra de bloqueio do ADR 003 tem um teste, e um teste à parte confere os números
    das regras com os dados verdadeiros de `assets/data` (504 obras, 448 que podem entrar em roteiros).

Os testes rodam com `npm test`, na pasta `backend/`, e hoje são 71, todos passando.

Além dos testes, duas revisões:

1. **Na revisão da tela,** eu confiro que o aviso de beta aparece em todo traçado a pé ou de bicicleta, que o
   aviso da prévia do roteiro sem ordem aparece, que o aviso de localização vem antes de pedir a posição e que a
   mensagem de erro aparece quando o Google falha.
2. **Na revisão do código,** eu confiro que o arquivo dos roteiros nunca guarda o traçado, a distância, o tempo nem
   a ordem otimizada, que a posição da pessoa não é gravada e que o site não chama a Routes API, não usa o módulo
   e não lê o arquivo dos roteiros direto.

## 12. Melhorias planejadas

### Plano B

O plano B é resistência a falhas, só para o pior caso, e fica fora da primeira versão. Se o Google falhar (por erro, por
limite diário atingido ou porque a Demo Key deixou de aceitar algum recurso), o backend vai usar linhas retas
entre as obras, sempre identificadas como linha reta:

1. No roteiro manual, as linhas retas seguem a ordem guardada, tanto na prévia quanto no uso, e no uso partem da
   posição da pessoa.
2. No lugar da ordem otimizada da montagem (ao lado do roteiro manual e na prévia do roteiro sem ordem), o backend
   ordena as obras pela heurística do vizinho mais próximo, em linha reta, partindo de cada uma das obras, e fica
   com a ordem mais curta. Eu escolhi partir de cada obra, e não de uma só, porque a conta é feita no próprio
   backend, sem pedidos ao Google, e com no máximo 25 obras são 25 ordens pequenas para calcular. Assim, o
   resultado não depende de qual obra foi escolhida como início.
3. No uso do roteiro sem ordem, o vizinho mais próximo parte da posição da pessoa.

Uma heurística é uma regra que busca uma boa ordem sem garantir a menor distância, e a do vizinho mais próximo
vai sempre à obra mais próxima ainda não visitada. No plano B, a comparação mostra só a distância em linha reta,
sem o tempo, porque o tempo vem do Google, e uma ordem curta em linha reta pode ficar longa pelas ruas.

A heurística do plano B aparece em Brito, Gomide e Oliveira Filho (2025), que calculam no servidor e usam
pequenas trocas na ordem para melhorar a rota. As heurísticas são comuns em roteiros turísticos (Ruiz-Meza;
Montoya-Torres, 2022, p. 3).

Com o plano B, toda distância devolvida ao site passa a vir identificada como pelas ruas ou em linha reta (como
`distanceType: "street"` ou `distanceType: "straight_line"`), e a comparação diz qual das duas está mostrando.

O plano B vai ter um teste para cada caso de falha (erro do Google, limite diário atingido e recurso recusado pela
Demo Key). Cada teste confere que as linhas retas vêm identificadas como linha reta, que o roteiro manual segue
a ordem guardada, que, ao lado dele, aparece a ordem mais curta do vizinho mais próximo partindo de cada obra e
que o roteiro sem ordem parte da posição da pessoa.

## 13. Pedidos reais ao Google e o que ainda não foi testado

Além dos testes com respostas falsas, o backend inteiro fez 14 pedidos reais ao Google com a Demo Key, pelo script
[`backend/scripts/try_real_google.ts`](../backend/scripts/try_real_google.ts), que conta os pedidos e para antes de
passar do limite. Todos foram aceitos, e eles testaram a volta de bicicleta e de carro, na comparação com a ordem
otimizada, e o traçado por trecho, no uso do roteiro sem ordem.

Falta testar a volta com mais de 4 obras.

## Referências

Nas páginas do Node.js e nos termos gerais do Google Maps Platform, que não mostram a data de publicação, 2026 é
o ano do acesso. Nas outras páginas, a data é a da última atualização mostrada nelas. As letras dos anos são as
mesmas dos ADRs 001 e 002, para a mesma página ter a mesma citação nos três documentos, então algumas letras só
aparecem neles.

BRITO, Mateus Oliveira; GOMIDE, Renato de Sousa; OLIVEIRA FILHO, Renato Milhomem de. O Problema do Caixeiro
Viajante Aplicado à Roteirização Turística: Aplicativo Móvel para Visitantes de Trindade-GO. *In*: ESCOLA
REGIONAL DE INFORMÁTICA DE GOIÁS (ERI-GO), 13., 2025, Luziânia. **Anais** [...]. Porto Alegre: Sociedade
Brasileira de Computação, 2025. p. 292-301. DOI: https://doi.org/10.5753/erigo.2025.17030. Disponível em:
https://sol.sbc.org.br/index.php/erigo/article/view/39532. PDF:
https://sol.sbc.org.br/index.php/erigo/article/download/39532/39304. Acesso em: 3 dez. 2026.

DAVID, Bruna Gonçalves Corte. **Teste da chave de demonstração nas rotas do Google**: modos, reordenação e
volta. 2026b. Repositório artepublica-rotas, pasta docs/pesquisa/teste_das_rotas_do_google. Disponível em:
https://github.com/BrunaGCD/artepublica-rotas/tree/feat/site-roteiros/docs/pesquisa/teste_das_rotas_do_google.

EXPO. **Environment variables in Expo**. 24 nov. 2026b. Disponível em:
https://docs.expo.dev/guides/environment-variables/. Acesso em: 3 dez. 2026.

GOOGLE. **Optimize the order of stops on your route**. Routes API. 19 nov. 2026a. Disponível em:
https://developers.google.com/maps/documentation/routes/opt-way. Acesso em: 3 dez. 2026.

GOOGLE. **Method: computeRoutes**. Routes API. 18 nov. 2026b. Disponível em:
https://developers.google.com/maps/documentation/routes/reference/rest/v2/TopLevel/computeRoutes. Acesso em:
3 dez. 2026.

GOOGLE. **Google Maps Platform Coverage Details**. 19 nov. 2026c. Disponível em:
https://developers.google.com/maps/coverage. Acesso em: 3 dez. 2026.

GOOGLE. **Get a Maps Demo Key and use it with Google Maps Platform**. 20 nov. 2026d. Disponível em:
https://developers.google.com/maps/demo-key. Acesso em: 3 dez. 2026.

GOOGLE. **Maps Demo Project Terms of Service**. Google Cloud. 13 set. 2026e. Disponível em:
https://cloud.google.com/terms/maps-platform/demo-project-terms. Acesso em: 3 dez. 2026.

GOOGLE. **RouteTravelMode**. Routes API. 4 set. 2026g. Disponível em:
https://developers.google.com/maps/documentation/routes/reference/rest/v2/RouteTravelMode. Acesso em:
3 dez. 2026.

GOOGLE. **Google Maps Platform Terms of Service**. Google Cloud. 2026h. Disponível em:
https://cloud.google.com/maps-platform/terms. Acesso em: 3 dez. 2026.

GOOGLE. **Google Maps Platform core services pricing list**. Pricing and Billing. 19 nov. 2026i. Disponível em:
https://developers.google.com/maps/billing-and-pricing/pricing. Acesso em: 4 dez. 2026.

GOOGLE. **Routes API Usage and Billing**. Routes API. 19 nov. 2026j. Disponível em:
https://developers.google.com/maps/documentation/routes/usage-and-billing. Acesso em: 4 dez. 2026.

GOOGLE. **Routes and Navigation SKU details**. Pricing and Billing. 19 nov. 2026k. Disponível em:
https://developers.google.com/maps/billing-and-pricing/sku-details/routes. Acesso em: 4 dez. 2026.

GOOGLE. **Set intermediate waypoints**. Routes API. 19 nov. 2026l. Disponível em:
https://developers.google.com/maps/documentation/routes/intermed_waypoints. Acesso em: 4 dez. 2026.

HONO. **Node.js**. 28 nov. 2026a. Disponível em: https://hono.dev/docs/getting-started/nodejs. Acesso em:
3 dez. 2026.

HONO. **CORS Middleware**. 28 nov. 2026d. Disponível em: https://hono.dev/docs/middleware/builtin/cors. Acesso
em: 3 dez. 2026.

HONO. **Testing**. 28 nov. 2026e. Disponível em: https://hono.dev/docs/guides/testing. Acesso em: 3 dez. 2026.

MDN. **Cross-Origin Resource Sharing (CORS)**. 28 out. 2026. Disponível em:
https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS. Acesso em: 3 dez. 2026.

NODE.JS. **Modules: TypeScript**: documentação da versão 26.14.0. 2026b. Disponível em:
https://nodejs.org/api/typescript.html. Acesso em: 3 dez. 2026.

RUIZ-MEZA, José; MONTOYA-TORRES, Jairo R. A systematic literature review for the tourist trip design
problem: Extensions, solution techniques and future research lines. **Operations Research Perspectives**,
Amsterdam, v. 9, art. 100228, 2022. DOI: https://doi.org/10.1016/j.orp.2022.100228. Disponível em:
https://doi.org/10.1016/j.orp.2022.100228. Acesso em: 3 dez. 2026.
