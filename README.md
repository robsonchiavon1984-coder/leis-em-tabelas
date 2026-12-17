# Leis em Tabelas

Código anotado em tabelas: as leis cobradas nos concursos da magistratura estadual e federal (editais do TJSC, TJRS e TRF5), uma linha por artigo, com colunas para anotar.

Endereço: https://robsonchiavon1984-coder.github.io/leis-em-tabelas/

## O que tem

- 336 normas (códigos, leis, decretos, emendas e tratados) com o texto do Portal da Legislação da Presidência da República, recolhido em 17/12/2026.
- Colunas padrão: Art. | Texto da lei | Anotações | Jurisprudência. As colunas podem ser renomeadas, incluídas, movidas e redimensionadas, para todas as leis ou só para uma.
- Sumário à esquerda, como nas páginas novas do Portal da Legislação: lista de artigos (ou estrutura por títulos e capítulos), artigo atual destacado, "ir para o artigo", progresso de estudo.
- Edição das células como no Word (negrito, cores, listas, links para outros artigos) e tabelas dentro das células como no Excel (inserir e excluir linhas e colunas, mesclar e dividir).
- Canetas no texto da lei, estrelas de relevância, "estudado", linhas de anotação livres e mapas mentais entre os artigos.
- Busca na lei aberta e em todas as leis, leitura em voz alta (voz Faber ou do sistema), impressão e exportação para Word.
- Funciona sem internet depois da primeira visita (as leis abertas ficam guardadas no aparelho).

## Atualização do texto

- O site confere sozinho se há texto oficial mais novo publicado aqui e marca os artigos que mudaram.
- "Atualizar pelo Portal": um favorito (bookmarklet) busca o texto atual direto no Portal da Legislação e manda para o aplicativo.
- "Colar texto do Portal": copia-se a página da lei e cola-se no aplicativo, que reconhece os artigos (serve também para incluir leis novas).

## Seus dados

Anotações, canetas, mapas e configurações ficam só no navegador (IndexedDB). Use "Baixar meus dados" nas configurações para ter uma cópia e levar para outro aparelho.

## Pacotes de anotações

O aplicativo importa pacotes locais (.json ou .json.gz) com anotações por artigo. Material de cursos licenciado para uso pessoal (como JusLegis e Santo Graal, da JusConc) fica apenas no arquivo do próprio usuário e nunca é publicado neste repositório.

## Ferramentas

A pasta `ferramentas/` guarda o conversor usado para gerar `dados/` a partir do HTML oficial (o mesmo algoritmo de `js/parser.js`, que roda no aparelho).
