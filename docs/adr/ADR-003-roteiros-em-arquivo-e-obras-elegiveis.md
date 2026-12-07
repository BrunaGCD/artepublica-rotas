ADR 003. Roteiros num arquivo e obras que podem entrar em roteiros

STATUS

Proposto

CONTEXTO

O sistema de roteiros (os conjuntos de obras que a equipe da plataforma Arte Pública monta para as pessoas
visitarem) precisa guardar os roteiros montados e saber quais obras do acervo podem entrar neles. Um ADR registra
uma decisão de arquitetura e o porquê dela (Richards; Ford, 2025, p. 378-384).

O banco de dados do sistema é desenvolvido em outro projeto do grupo de pesquisa. Por isso, este ADR trata de como
o protótipo guarda os roteiros até a integração com esse banco, e não do banco em si.

O que precisa ser guardado é pouco: no roteiro manual, as obras e a ordem de visita, e, no roteiro sem ordem, só o
grupo de obras. O traçado, a distância, o tempo e a ordem otimizada vêm do Google a cada pedido e nunca são
guardados (ADR 002).

Hoje, o acervo (a lista de obras da plataforma) tem 504 obras, guardadas em arquivos na pasta `assets/data` do
site, e nem todas podem entrar num roteiro. Algumas foram removidas, furtadas ou levadas para um depósito, e outras
têm coordenadas inválidas.

ALTERNATIVAS

- Um banco de dados próprio do protótipo, com as obras e os roteiros. Nós descartamos esta opção porque o banco do
  sistema é de outro projeto do grupo, e o protótipo só precisa guardar listas de obras, o que um arquivo resolve
  sem instalar e manter outro programa.
- Não guardar os roteiros, deixando alguns roteiros fixos no código. Nós descartamos esta opção porque a equipe
  precisa montar um roteiro, guardar e abrir de novo depois.
- Guardar os roteiros só na memória do backend. Nós descartamos esta opção porque os roteiros montados sumiriam
  toda vez que o backend fosse desligado, e guardar num arquivo muda poucas linhas do código.

DECISÃO

**As obras:**

Quando liga, o backend lê as obras dos mesmos arquivos de `assets/data` que o site usa, do mesmo jeito que a
contagem das obras, e aplica as regras abaixo. As obras não são copiadas para outro lugar, então o backend sempre
usa o acervo atual do site.

**Os roteiros:**

Nós guardamos os roteiros num arquivo JSON (um formato de texto para dados) do backend, o `backend/data/routes.json`,
que fica fora do git. Cada roteiro guarda o número, o nome, o tipo (`manual` ou `unordered`, o roteiro sem ordem) e
a lista de IDs das obras. No roteiro manual, a ordem da lista é a ordem de visita, e, no roteiro sem ordem, a lista
é só o grupo.

O backend confere três regras antes de gravar: a mesma obra não aparece duas vezes no roteiro, o roteiro tem de 2 a
25 obras (ADR 002) e toda obra existe no acervo. Se um roteiro guardado citar uma obra que sumiu de `assets/data`,
o backend não liga e mostra os IDs dessas obras. Para um erro no meio da gravação não estragar o arquivo, o backend
grava primeiro num arquivo temporário e depois troca um pelo outro.

**Quais obras podem entrar num roteiro:**

Uma obra pode entrar num novo roteiro se o campo `Status` dela for exatamente "Permanece em espaço público" e se
ela não tiver nenhum dos bloqueios da tabela abaixo.

| Problema nos dados | Quantas obras | Regra |
|---|---|---|
| Coordenada inválida | 4 (IDs 239, 358, 364 e 409) | Bloquear e deixar a posição vazia. A coordenada é válida se o campo for um número diferente de zero e se o ponto ficar dentro da área usada na contagem das obras (latitude de -23,15 a -22,70 e longitude de -43,85 a -43,05). Essa área não é o limite oficial do Rio |
| Removida | 16, pelo `Status` ou pelo campo `Removal` | Bloquear |
| Transferida ou realocada | 14, sendo 13 pelo `Status` e 1 pelo campo `Relocation` (ID 271) | Bloquear e manter a coordenada original. Nas 13 pelo `Status`, não está claro se a coordenada é a antiga ou a nova |
| Furtada | 13 | Bloquear |
| Em cessão de uso em espaço público | 7 | Bloquear até confirmar o que esse `Status` significa |
| Sem `Status` | 4 (IDs 181, 191, 271 e 423) | Bloquear |
| Endereço de depósito | 14 | Bloquear todas, inclusive a 254, cujo `Status` diz que ela permanece em espaço público |
| Mesma coordenada de outras obras | 148 obras em 36 pontos | Não bloquear por isso. Cada obra continua sendo uma parada, e o roteiro mostra um aviso. Bloquear a 312, que tem a mesma coordenada das obras em depósito |

Uma obra pode ter mais de um problema, então as quantidades da tabela não podem ser somadas. Com essas regras, 448
das 504 obras podem entrar em roteiros.

Nenhuma regra corrige ou apaga uma obra: bloquear é marcar a obra como fora dos novos roteiros e guardar o motivo.
Se uma obra for bloqueada depois de entrar num roteiro guardado, o roteiro continua igual e mostra um aviso.

**A troca pelo banco do sistema:**

Toda leitura e gravação passa por uma parte só do backend (`backend/src/database/database.ts`), com seis operações:
listar as obras que podem entrar em roteiros, buscar obras pelo ID, listar os roteiros, abrir um roteiro, criar um
roteiro e mudar um roteiro. Para trocar o arquivo pelo banco do sistema, basta outra função com as mesmas seis
operações, e nenhuma outra parte do backend muda. As regras de bloqueio ficam numa função à parte
(`backend/src/import/eligibility_rules.ts`), que continua valendo com o banco do sistema.

CONSEQUÊNCIAS

**Ganhos:**

- O backend não precisa de nenhum programa além do Node.js, e o arquivo dos roteiros é texto, que dá para abrir e
  ler.
- As obras vêm sempre do acervo atual do site, sem uma cópia que possa ficar desatualizada.
- Os motivos dos bloqueios mostram por que cada obra ficou fora dos novos roteiros.
- A troca pelo banco do sistema fica limitada a uma parte do backend.

**Perdas:**

- O arquivo é gravado por um processo só, sem controle de duas gravações ao mesmo tempo. Isso basta para o
  protótipo num computador, mas não para a plataforma publicada, que vai usar o banco do sistema.
- As três regras dos roteiros ficam com o código, sem um banco que recuse sozinho um roteiro errado, e por isso elas
  têm testes.
- Se uma obra citada num roteiro guardado sumir do acervo, o backend só liga depois que esse roteiro for corrigido.
- As regras podem bloquear obras que serviriam para um roteiro.
- Uma coordenada válida ainda pode estar no lugar errado, porque as regras conferem se o ponto fica dentro da área
  da contagem, e não se ele é o lugar exato da obra.

CONFORMIDADE

- Os testes conferem que o roteiro manual volta na ordem guardada e o sem ordem pelo grupo, mesmo depois de religar
  o backend, e que mudar um roteiro não mexe nos outros.
- Um roteiro com uma obra que não existe não é gravado, e o arquivo fica como estava.
- Cada regra de bloqueio tem um teste, e um teste com os dados de `assets/data` confere os números da tabela (504
  obras, 448 que podem entrar em roteiros).
- O backend só lê os arquivos de `assets/data`, sem alterá-los.
- O arquivo dos roteiros não guarda nada do que o Google devolve nem a posição da pessoa (ADR 002).
- Só `backend/src/database/database.ts` lê e grava os roteiros.

NOTAS

Autor: Bruna Gonçalves Corte David

Aprovado: pendente

REFERÊNCIAS

Nas quantidades de obras deste ADR, a fonte é a contagem feita para este projeto com os dados de `assets/data`,
que está em `docs/pesquisa/contagem_das_obras`.

RICHARDS, Mark; FORD, Neal. **Fundamentos da arquitetura de software**: uma abordagem moderna de engenharia.
Tradução de Aldir Coelho Corrêa da Silva. 2. ed. São Paulo: Novatec, 2025. p. 378-384.
