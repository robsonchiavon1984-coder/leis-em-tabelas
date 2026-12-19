/* =====================================================================
   Leis em Tabelas — institutos jurídicos (para as etiquetas automáticas
   das tabelas de precedentes, súmulas e enunciados).
   Cada entrada: [etiqueta, expressão procurada no texto já sem acentos e
   em minúsculas]. A mesma regra monta o pacote de etiquetas e etiqueta,
   no aparelho, os temas e súmulas que entram depois (conferência no site).
   ===================================================================== */
(function (raiz) {
  'use strict';
  const V = [
    // ---------- processo civil ----------
    ['Competência', /\b(competencia|competente|incompetencia|declinar|declinou da competencia)\b/],
    ['Prevenção', /\bprevent[oa]\b|prevencao (do juizo|do relator|da competencia)|competencia por prevencao|regra de prevencao/],
    ['Gratuidade da justiça', /justica gratuita|gratuidade da justica|gratuidade judiciaria|assistencia judiciaria gratuita|beneficiari[oa] da (justica gratuita|gratuidade)|hipossuficiencia (economica|financeira)/],
    ['Custas e despesas processuais', /\bcustas\b|despesas processuais|\bpreparo\b|deposito recursal/],
    ['Honorários advocatícios', /honorarios (advocaticios|de advogado|sucumbenciais|recursais|de sucumbencia|contratuais)|verba honoraria|\bsucumbencia\b/],
    ['Honorários periciais', /honorarios (periciais|do perito|do expert)/],
    ['Litigância de má-fé', /litigancia de ma-?fe|litigante de ma-?fe/],
    ['Tutela provisória', /tutela (provisoria|de urgencia|antecipada|de evidencia|cautelar)|\bliminar(mente)?\b(?! improcedente)|antecipacao (de|dos efeitos da) tutela/],
    ['Prova pericial', /\bpericia\b|\bpericial\b|\bperit[oa]\b|laudo pericial/],
    ['Ônus da prova', /onus da prova|inversao do onus|distribuicao (dinamica )?do onus/],
    ['Coisa julgada', /coisa julgada/],
    ['Ação rescisória', /acao rescisoria|\brescisoria\b/],
    ['Mandado de segurança', /mandado de seguranca|\bmandamus\b|writ\b/],
    ['Ação civil pública', /acao civil publica|acoes civis publicas/],
    ['Ação popular', /acao popular/],
    ['Ação monitória', /acao monitoria|\bmonitoria\b/],
    ['Ação de improbidade administrativa', /acao de improbidade/],
    ['Legitimidade', /\b(i?legitimidade|legitimad[oa]s?|legitimo para (propor|ajuizar))\b/],
    ['Interesse de agir', /interesse (de agir|processual)|pretensao resistida|previo requerimento administrativo/],
    ['Litisconsórcio', /litisconsorci/],
    ['Intervenção de terceiros', /intervencao de terceiros|denunciacao da lide|chamamento ao processo|assistencia simples|amicus curiae/],
    ['Desconsideração da personalidade jurídica', /desconsideracao da personalidade/],
    ['Produção antecipada de provas', /producao antecipada (de|da) prova/],
    ['Exibição de documentos', /exibicao de documentos?|exibicao do documento/],
    ['Embargos de declaração', /embargos de declaracao|embargos declaratorios/],
    ['Agravo de instrumento', /agravo de instrumento/],
    ['Agravo interno', /agravo (interno|regimental)/],
    ['Apelação', /\bapelacao\b|recurso de apelacao/],
    ['Recurso especial', /(cabimento|admissibilidade|interposicao|conhecimento|admissao)[^.;]{0,40}recurso especial|recurso especial[^.;]{0,30}(cabivel|admissivel|inadmissivel|nao (e|sera) conhecido|nao se conhece)/],
    ['Recurso extraordinário', /(cabimento|admissibilidade|interposicao|conhecimento|admissao)[^.;]{0,40}recurso extraordinario|recurso extraordinario[^.;]{0,30}(cabivel|admissivel|inadmissivel|nao (e|sera) conhecido|nao se conhece)/],
    ['Prequestionamento', /prequestion/],
    ['Reclamação', /\breclamacao constitucional|\breclamacao (para|ao|perante)/],
    ['Julgamento ampliado', /art\.? 942|julgamento (ampliado|estendido)|tecnica de ampliacao/],
    ['Remessa necessária', /remessa (necessaria|oficial)|reexame necessario|duplo grau obrigatorio/],
    ['Prazos processuais', /prazo (recursal|processual|em dobro)|contagem (do|dos) prazos?|intempestiv|tempestiv/],
    ['Citação e intimação', /\bcitacao\b|\bintimacao\b|\bintimad[oa]\b|\bcitacao por edital/],
    ['Revelia', /\brevelia\b|\brevel\b/],
    ['Nulidades', /\bnulidades?\b/],
    ['Juizados especiais', /juizados? especia(l|is)|turma recursal|turmas recursais/],
    ['Cumprimento de sentença', /cumprimento (de|da) sentenca|fase de cumprimento/],
    ['Execução', /\bexecucao\b(?! (fiscal|penal|da pena))|processo de execucao|\bexequente\b|\bexecutad[oa]\b|titulo executivo/],
    ['Embargos à execução', /embargos (a|do devedor|à) execucao|embargos do devedor/],
    ['Embargos de terceiro', /embargos de terceiro/],
    ['Penhora', /\bpenhora\b|\bpenhorad|\bpenhorabilidade|bloqueio (de valores|de ativos|via sisbajud|bacenjud)|sisbajud|bacenjud/],
    ['Impenhorabilidade', /impenhorab/],
    ['Bem de família', /bem de familia/],
    ['Prescrição intercorrente', /prescricao intercorrente/],
    ['Precatório e RPV', /\bprecatori|requisicao de pequeno valor|\brpv\b/],
    ['Multa cominatória (astreintes)', /astreintes|multa (cominatoria|diaria|coercitiva)/],
    ['Fazenda Pública em juízo', /fazenda publica/],
    ['Recuperação judicial', /recuperacao judicial|recuperanda/],
    ['Falência', /\bfalencia\b|\bfalid[oa]\b|massa falida|concordata/],
    ['Arbitragem', /\barbitra(gem|l)\b|convencao de arbitragem|clausula compromissoria/],
    ['Mediação e conciliação', /\bmediacao\b|\bconciliacao\b|\bmediador|\bconciliador|autocomposicao/],
    ['Precedentes', /\bprecedentes? (vinculantes?|qualificados?|obrigatorios?)|\bdistinguishing\b|\boverruling\b|incidente de resolucao de demandas repetitivas|\birdr\b|incidente de assuncao de competencia/],
    // ---------- direito civil ----------
    ['Prescrição', /\bprescricao\b(?! (medica|intercorrente|penal|da pretensao punitiva|da pretensao executoria|retroativa))|\bprescreve\b|\bprescricional|\bimprescritivel|divida prescrita/],
    ['Decadência', /\bdecadencia\b|\bdecadencial\b|\bdecai\b/],
    ['Responsabilidade civil', /responsabilidade civil|\bindeniza(cao|r|vel|toria)\b|\bindenizac|\breparacao (civil|de danos|do dano)|\bato ilicito\b/],
    ['Dano moral', /dano(s)? mora(l|is)|dano extrapatrimonial|abalo animico|lesao extrapatrimonial|in re ipsa/],
    ['Dano material', /dano(s)? materia(l|is)|danos emergentes|lucros cessantes/],
    ['Lucros cessantes', /lucros cessantes/],
    ['Dano estético', /dano(s)? esteticos?/],
    ['Responsabilidade civil do Estado', /responsabilidade (civil |objetiva |extracontratual )?do estado|responsabilidade civil da administracao|art\.? 37, ?§ ?6/],
    ['Direitos da personalidade', /direitos? da personalidade|direito a imagem|\bhonra\b|\bprivacidade\b|\bintimidade\b|direito ao esquecimento|direito ao nome/],
    ['Juros de mora', /juros (de mora|moratorios|legais)/],
    ['Correção monetária', /correcao monetaria|atualizacao monetaria|indice de correcao|\bipca|\binpc\b|\btr\b|\bselic\b/],
    ['Cláusula penal', /clausula penal|multa contratual|multa compensatoria/],
    ['Contratos', /\bcontrato(s)?\b(?! (administrativo|bancario|de trabalho))|contratual|contratante/],
    ['Compra e venda', /compra e venda|promessa de compra|compromisso de compra|promitente comprador/],
    ['Locação', /\blocacao\b|\blocatari|\blocador|\baluguel|\balugueis|inquilinato/],
    ['Condomínio', /\bcondomini/],
    ['Posse', /(?<!tomar )(?<!tomou )(?<!tomaram )\bposse\b(?! (em|no|de|nos) (cargo|cargos|drogas?|entorpecentes?|arma|armas|munic))|\bpossuidor|possessori|esbulho|reintegracao de posse|turbacao/],
    ['Propriedade', /\bpropriedade\b(?! (intelectual|industrial))|\bproprietari/],
    ['Usucapião', /usucapi/],
    ['Direitos reais de garantia', /\bhipoteca|\bpenhor\b|\banticrese|garantia real/],
    ['Registro de imóveis', /registro de imoveis|matricula do imovel|registro imobiliario|oficio de registro|registral|registraria/],
    ['Seguro', /\bseguro(s)?\b(?! obrigatorio|-desemprego| desemprego| dpvat|-defeso| defeso)|\bseguradora|\bapolice/],
    ['Seguro DPVAT', /\bdpvat\b|seguro obrigatorio/],
    ['Plano de saúde', /planos? de saude|operadora(s)? de (plano|saude)|saude suplementar|seguro saude/],
    ['Fiança e aval', /\bfianca\b|\bfiador|\baval\b|\bavalista/],
    ['Doação', /\bdoacao\b|\bdoador|\bdonatari/],
    ['Mandato', /contrato de mandato|\bmandatari|\bmandante\b|procuracao|mandato (judicial|outorgado|advocaticio)|revogacao do mandato/],
    ['Enriquecimento sem causa', /enriquecimento (sem causa|ilicito)|repeticao de indebito|devolucao em dobro|restituicao em dobro/],
    ['Pessoa jurídica', /pessoa(s)? juridica(s)?|\bsocios?\b|sociedade (limitada|anonima|empresaria)/],
    ['Títulos de crédito', /titulos? de credito|\bcheque\b|nota promissoria|\bduplicata|letra de cambio|cedula de credito/],
    ['Protesto', /\bprotesto\b|\bprotestad/],
    ['Alienação fiduciária', /alienacao fiduciaria|fiduciari[oa]|busca e apreensao fundada|decreto-lei n?\.? ?911/],
    ['Arrendamento mercantil (leasing)', /arrendamento mercantil|\bleasing\b/],
    // família e sucessões
    ['Alimentos', /\balimentos\b(?! (e|ou) (medicamentos|bebidas))|pensao alimenticia|\balimentante|\balimentand|obrigacao alimentar|prestacao alimentar|alimentos gravidicos/],
    ['União estável', /uniao estavel|companheir[oa]|convivente/],
    ['Casamento e divórcio', /\bcasamento\b|\bdivorcio\b|separacao judicial|conjuge|regime de bens|\bpartilha\b/],
    ['Filiação', /\bfiliacao\b|paternidade|investigacao de (paternidade|maternidade)|socioafetiv/],
    ['Guarda e convivência', /\bguarda (compartilhada|unilateral|dos filhos)|direito de visita|regime de convivencia|alienacao parental/],
    ['Adoção', /\badocao\b|\badotand|\badotante/],
    ['Sucessões', /\bsucesso(es|ria|rio)\b|heranca|\bherdeir|inventario|testamento|\bespolio\b/],
    // ---------- consumidor ----------
    ['Relação de consumo', /relacao de consumo|codigo de defesa do consumidor|\bcdc\b|\bconsumidor(es)?\b|\bfornecedor(es)?\b/],
    ['Cadastro de inadimplentes', /cadastros? de (inadimplentes|protecao ao credito)|rol de inadimplentes|orgaos? de protecao ao credito|negativacao|\bspc\b|\bserasa\b|inscricao (indevida|irregular)/],
    ['Fraude à execução e contra credores', /fraude (a|contra) (execucao|credores)/],
    ['Contratação fraudulenta', /contratac(ao|oes) fraudulent|fraudes? (bancari|praticad[ao]s? por terceiros)|fortuito interno|terceiro de ma-fe|\bgolpe/],
    ['Contratos bancários', /contratos? bancari|instituic(ao|oes) financeira|\bbancos?\b(?! de (dados|horas))|cedula de credito bancario|conta corrente|juros remuneratorios|capitalizacao (mensal )?de juros|comissao de permanencia|tarifa(s)? bancaria/],
    ['Empréstimo consignado', /consignad[oa]|reserva de margem consignavel|\brmc\b/],
    ['Cartão de crédito', /cartao de credito/],
    ['Energia elétrica', /energia eletrica|concessionaria de energia|\bcelesc\b|\baneel\b/],
    ['Telefonia e internet', /telefonia|telefone|\binternet\b|telecomunicac/],
    ['Água e esgoto', /\bagua e esgoto|\besgoto\b|saneamento|abastecimento de agua/],
    ['Transporte aéreo', /transporte aereo|companhia aerea|\bvoo\b|bagagem/],
    ['Incorporação imobiliária', /incorporac(ao|oes) imobiliaria|\bincorporador|entrega (da obra|do imovel)|atraso na entrega/],
    // ---------- direito administrativo ----------
    ['Servidores públicos', /servidor(es)? public|\bservidor(es)?\b|\bservidora\b|cargo(s)? public|funcionario(s)? public|\bmagisterio\b|\bprofessor(es|as)?\b/],
    ['Remuneração de servidores', /vencimentos (dos|de) servidor|vencimento basico|remuneracao (dos|de|do) (servidor|militar|policia|professor|magisterio)|\bgratificac|\badicional (de|noturno|por tempo)|adicionais (de|por)|teto remuneratorio|revisao (geral )?anual|reajuste (de|dos) (vencimentos|remuneracao|servidores|proventos)|\babono\b|vantagem nominalmente|\bvni\b|subsidio (dos|de) (militar|servidor|policia)/],
    ['Aposentadoria do servidor', /aposentadoria (do servidor|de servidor)|proventos|abono de permanencia|paridade|integralidade|regime proprio/],
    ['Militares', /\bmilitar(es)?\b|policia militar|bombeir|policiais militares/],
    ['Concurso público', /concursos? public|\bcandidat[oa]s?\b|\bcertame\b|aprovad[oa]s? (em|no) concurso|cadastro de reserva/],
    ['Licitação', /\blicitac|\blicitante|\bpregao\b|dispensa de licitacao|inexigibilidade de licitacao/],
    ['Contratos administrativos', /contratos? administrativ|concessao de servico|permissao de servico|parcerias? publico-privad/],
    ['Improbidade administrativa', /improbidade/],
    ['Desapropriação', /desapropria|expropria/],
    ['Bens públicos', /bens? public|terrenos? de marinha|faixa de dominio|dominio public/],
    ['Poder de polícia', /poder de policia|\bmulta administrativa|\bsancao administrativa|infracao administrativa/],
    ['Processo administrativo', /processo administrativo|procedimento administrativo|\bautotutela\b|anulacao do ato|revogacao do ato/],
    ['Processo administrativo disciplinar', /processo administrativo disciplinar|\bpad\b|sindicancia|\bdemissao\b|\bexoneracao\b|penalidade disciplinar/],
    ['Serviços públicos', /servicos? public|concessionaria|permissionaria|preco publico/],
    ['Agências reguladoras', /agencias? regulador|\banatel\b|\banvisa\b|\bans\b|\bantt\b|\bancine\b/],
    ['Conselhos profissionais', /conselhos? (de fiscalizacao|profissiona|regiona)|\boab\b|\bcrm\b|\bcrea\b/],
    ['Trânsito', /\btransito\b(?! em julgado)|\bdetran\b|carteira nacional de habilitacao|\bcnh\b|infracao de transito|multas? de transito/],
    ['Meio ambiente', /meio ambiente|ambienta(l|is)|area de preservacao|reserva legal|licenciamento ambiental|codigo florestal|\bdano ambiental/],
    ['Urbanismo', /urbanistic|plano diretor|parcelamento do solo|loteamento|\bdemolitori|alvara de construcao|\bzoneamento/],
    ['Regularização fundiária', /regularizacao fundiaria|\breurb\b|lar legal/],
    ['Saúde pública', /\bsus\b|sistema unico de saude|direito a saude|saude publica/],
    ['Medicamentos', /medicamento|farmaco|tratamento medico|\bcannabis\b|canabidiol/],
    ['Educação', /\beducacao\b|\bensino\b|\bescola|\bcreche|\bmatricula escolar|\buniversidade|\bestudante/],
    ['Proteção de dados (LGPD)', /\blgpd\b|protecao de dados|dados pessoais/],
    // ---------- tributário ----------
    ['ICMS', /\bicms\b/],
    ['ISS', /\biss\b|\bissqn\b|imposto sobre servicos/],
    ['IPTU', /\biptu\b/],
    ['IPVA', /\bipva\b/],
    ['ITBI', /\bitbi\b/],
    ['ITCMD', /\bitcmd\b|\bitcd\b|transmissao causa mortis/],
    ['IPI', /\bipi\b/],
    ['IOF', /\biof\b/],
    ['Imposto de renda', /imposto (de|sobre a) renda|\birpf\b|\birpj\b/],
    ['PIS e COFINS', /\bpis\b|\bcofins\b|\bpasep\b/],
    ['Contribuições previdenciárias', /contribuic(ao|oes) previdenciari|contribuicao social|\bcsll\b|\bfunrural\b|\brat\b|\bsat\b/],
    ['Contribuições e taxas', /\btaxa (de|pelo) (fiscalizacao|poder de policia|servico|lixo|iluminacao)|contribuicao de melhoria|\bcip\b|\bcosip\b|contribuic(ao|oes) de intervencao|\bcide\b/],
    ['Imunidade tributária', /\bimunidades?\b(?! (parlamentar|formal|material|de jurisdicao|diplomatica|de execucao))|imunes? (a|de|ao) (impostos?|tributos?|contribuic|icms|iptu|iss)/],
    ['Imunidade parlamentar', /imunidade parlamentar|imunidade (formal|material) (do|dos) (parlamentar|vereador|deputad)/],
    ['Isenção tributária', /\bisencao|\bisent[oa]/],
    ['Crédito tributário', /credito tributario|lancamento (tributario|fiscal|de oficio)|fato gerador|\baliquota/],
    ['Responsabilidade tributária', /responsabilidade tributaria|redirecionamento|socio-gerente|substituicao tributaria|substituto tributario/],
    ['Execução fiscal', /execuc(ao|oes) fisca(l|is)|\blef\b|divida ativa|\bcda\b|certidao de divida ativa/],
    ['Compensação tributária', /compensacao (tributaria|de creditos|do indebito)|creditamento|\bcreditar\b|credito (presumido|de icms)/],
    ['Parcelamento tributário', /parcelamento (de|do|dos) (debito|credito|divida|tributo)|parcelamento fiscal|\brefis\b|\bpaes\b|programa de recuperacao fiscal/],
    ['Multa tributária', /multa (fiscal|tributaria|moratoria|punitiva|isolada)/],
    // ---------- previdenciário ----------
    ['Benefícios previdenciários', /beneficios? previdenciari|regime geral de previdencia|\brgps\b|\binss\b|segurad[oa]s? do inss/],
    ['Aposentadoria', /\baposentadoria/],
    ['Pensão por morte', /pensao por morte/],
    ['Benefícios por incapacidade', /auxilio-doenca|auxilio doenca|auxilio por incapacidade|aposentadoria por invalidez|incapacidade (laboral|laborativa|permanente)|auxilio-acidente|auxilio acidente/],
    ['Acidente do trabalho', /acidente(s)? do trabalho|acidentari|doenca ocupacional|acidente de trabalho/],
    ['Benefício assistencial (LOAS)', /beneficio (assistencial|de prestacao continuada)|\bloas\b|\bbpc\b|amparo assistencial/],
    ['Tempo de contribuição', /tempo de (servico|contribuicao)|contagem reciproca|tempo especial|atividade especial/],
    ['Previdência complementar', /previdencia (complementar|privada)|entidade fechada|fundo de pensao|\bpetros\b|\bfusesc\b/],
    ['FGTS', /\bfgts\b|fundo de garantia/],
    // ---------- constitucional ----------
    ['Controle de constitucionalidade', /inconstitucional|controle de constitucionalidade|\badi\b|\badc\b|\badpf\b|declaracao de constitucionalidade|clausula de reserva de plenario|modulacao de efeitos/],
    ['Direitos fundamentais', /direitos? fundamenta|direitos e garantias fundamentais|garantias fundamentais|dignidade da pessoa humana|\bisonomia\b|\bigualdade\b|liberdade de expressao|liberdade religiosa/],
    ['Competência legislativa', /competencia (legislativa|privativa|concorrente|suplementar)|invade a competencia|usurpa(cao)? (da )?competencia/],
    ['Separação dos poderes', /separacao (dos|de) poderes/],
    ['Ações afirmativas', /acoes afirmativas|\bcotas? (raciais|para negros)|heteroidentificacao|equidade racial|racismo|discriminacao racial/],
    ['Comunidades tradicionais', /quilombol|indigen|povos (originarios|tradicionais)/],
    ['Segurança pública', /seguranca publica|policia civil|policiais civis|delegad[oa]s? de policia/],
    // ---------- penal e processo penal ----------
    ['Princípio da insignificância', /insignificancia|bagatela/],
    ['Dosimetria da pena', /dosimetria|pena-base|pena base|circunstancias judiciais|\bagravantes?\b|\batenuantes?\b|confissao espontanea|causa de aumento|causa de diminuicao/],
    ['Reincidência e maus antecedentes', /reincid|maus antecedentes/],
    ['Regime prisional', /regime (inicial|fechado|semiaberto|prisional|aberto)\b/],
    ['Substituição da pena', /substituicao da pena|penas? restritivas? de direitos|sursis|suspensao condicional da pena/],
    ['Execução penal', /execucao (penal|da pena)|\blep\b|\bapenad[oa]s?\b|\bremica|progressao de regime|livramento condicional|saida temporaria|falta grave|\bindulto\b|comutacao/],
    ['Prescrição penal', /prescricao (penal|da pretensao punitiva|da pretensao executoria|retroativa|em perspectiva)/],
    ['Tráfico de drogas', /trafico (de|ilicito de) (drogas|entorpecentes)|trafico privilegiado|\bdrogas?\b|entorpecente|lei (n\.? )?11\.343|lei de drogas|maconha|cocaina/],
    ['Crimes contra o patrimônio', /\broubo\b|\bfurto\b|\bestelionato\b|\bextorsao\b|\breceptacao\b|\blatrocinio\b|\bapropriacao indebita\b/],
    ['Crimes contra a vida', /\bhomicidio\b|\bfeminicidio\b|\binfanticidio\b|\baborto\b|tribunal do juri|\bjuri\b|pronuncia/],
    ['Crimes sexuais', /estupro|dignidade sexual|vulneravel|importunacao sexual|pornografia infantil|assedio sexual/],
    ['Violência doméstica', /violencia domestica|maria da penha|lei 11\.340|violencia contra a mulher/],
    ['Crimes de trânsito', /crimes? de transito|embriaguez ao volante|codigo de transito|direcao de veiculo/],
    ['Armas de fogo', /arma(s)? de fogo|estatuto do desarmamento|porte ilegal|\bmunica(o|oes)\b/],
    ['Crimes contra a ordem tributária', /crimes? contra a ordem tributaria|sonegacao|lei 8\.137|descaminho|contrabando/],
    ['Lavagem de dinheiro', /lavagem de (dinheiro|capitais|bens)/],
    ['Crimes contra a administração pública', /\bpeculato\b|\bcorrupcao\b|\bconcussao\b|\bprevaricacao\b|crimes? contra a administracao/],
    ['Prisão processual', /prisao (preventiva|temporaria|em flagrante|cautelar|domiciliar)|\bflagrante\b|custodia cautelar|audiencia de custodia|medidas cautelares (diversas|pessoais)/],
    ['Habeas corpus', /habeas corpus/],
    ['Provas no processo penal', /prova ilicita|busca (pessoal|domiciliar)|interceptacao telefonica|cadeia de custodia|reconhecimento (pessoal|fotografico)/],
    ['Acordo de não persecução penal', /acordo de nao persecucao|\banpp\b/],
    ['Colaboração premiada', /colaboracao premiada|delacao premiada/],
    ['Ação penal', /acao penal|recebimento da denuncia|inepcia da denuncia|denuncia (oferecida|criminal|do ministerio)|queixa-crime|representacao do ofendido/],
    ['Competência criminal', /competencia (criminal|da justica federal para|para (processar e )?julgar (o )?crime)|vara criminal|juizado especial criminal|menor potencial ofensivo/],
    ['Crimes ambientais', /crimes? ambienta|lei 9\.605/],
    ['Atos infracionais (ECA)', /ato infracional|medida socioeducativa|internacao do adolescente/],
    ['Criança e adolescente', /\bcrianca|\badolescente|\binfante|estatuto da crianca|\beca\b|conselho tutelar/],
    ['Pessoa idosa', /\bidos[oa]s?\b|pessoa idosa|estatuto do idoso/],
    ['Pessoa com deficiência', /pessoa(s)? com deficiencia|\bdeficiente|\bpcd\b|\bautis/],
  ].map(([t, re]) => [t, re]);
  /* etiquetas largas: só entram se sobrar lugar depois das específicas */
  const LARGAS = new Set(['Contratos', 'Competência', 'Legitimidade', 'Nulidades', 'Prazos processuais', 'Citação e intimação', 'Responsabilidade civil', 'Relação de consumo',
    'Execução', 'Pessoa jurídica', 'Fazenda Pública em juízo', 'Controle de constitucionalidade', 'Direitos fundamentais', 'Apelação', 'Recurso especial', 'Recurso extraordinário',
    'Agravo interno', 'Seguro', 'Propriedade', 'Correção monetária', 'Serviços públicos', 'Servidores públicos', 'Benefícios previdenciários', 'Prescrição', 'Pessoa idosa', 'Precedentes']);
  /* a específica já diz a larga */
  const FAMILIA = {
    'Responsabilidade civil': ['Dano moral', 'Dano material', 'Lucros cessantes', 'Dano estético', 'Responsabilidade civil do Estado'],
    'Seguro': ['Seguro DPVAT', 'Plano de saúde'],
    'Contratos': ['Compra e venda', 'Locação', 'Contratos bancários', 'Contratos administrativos', 'Plano de saúde', 'Cartão de crédito', 'Empréstimo consignado', 'Incorporação imobiliária', 'Mandato', 'Doação', 'Fiança e aval', 'Arrendamento mercantil (leasing)', 'Alienação fiduciária', 'Seguro DPVAT', 'Seguro'],
    'Execução': ['Execução fiscal', 'Cumprimento de sentença', 'Embargos à execução', 'Penhora', 'Impenhorabilidade', 'Prescrição intercorrente', 'Execução penal'],
    'Prescrição': ['Prescrição intercorrente', 'Prescrição penal'],
    'Competência': ['Competência criminal', 'Competência legislativa'],
    'Servidores públicos': ['Militares'],
    'Benefícios previdenciários': ['Aposentadoria', 'Pensão por morte', 'Benefícios por incapacidade', 'Benefício assistencial (LOAS)'],
  };
  const sa = s => String(s || '').replace(/<[^>]+>/g, ' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u00a0\s]+/g, ' ');
  const GENERICO = /^(sumulas? (superadas?|canceladas?|revogadas?)|outros temas|outras|outros|temas diversos|disposic(oes|ao) gera(is|l)|nocoes gerais|casos concretos|casos diversos|geral|parte geral|introducao|parte especial|disposicoes finais)/;
  /* título do assunto (nível 4) -> etiqueta: o instituto do vocabulário, se ele aparece no título; senão, o próprio título, enxuto */
  function doTitulo(x) {
    const t = String(x || '').replace(/\s+/g, ' ').trim(); if (!t) return '';
    const n = sa(t);
    if (GENERICO.test(n)) return '';
    if (/^(do )?direito (pessoal|patrimonial)$/.test(n)) return 'Direito de família';
    let melhor = null;
    V.forEach(([tag, re]) => { const m = n.match(re); if (m && (!melhor || m.index < melhor[0])) melhor = [m.index, tag]; });
    if (melhor) return melhor[1];
    let c = t.replace(/^(d[oa]s?|de)\s+/i, '').replace(/,\s+d[oa]s?\s+/g, ', ').replace(/\s+e\s+d[oa]s?\s+/g, ' e ');
    c = c.charAt(0).toUpperCase() + c.slice(1);
    return c.length > 50 ? '' : c;
  }
  /* etiquetas de instituto de uma linha: o assunto e os institutos que aparecem no texto (até 4 ao todo) */
  function etiquetas(texto, assunto, max) {
    max = max || 4;
    const out = [], vistos = new Set();
    const poe = t => { const k = sa(t); if (t && !vistos.has(k) && out.length < max) { vistos.add(k); out.push(t); } };
    poe(doTitulo(assunto));
    const n = sa(texto), achados = [];
    V.forEach(([tag, re], i) => { const m = n.match(re); if (m) achados.push([LARGAS.has(tag) ? 1 : 0, m.index, i, tag]); });
    const tem = new Set(achados.map(a => a[3]).concat(out));
    achados.filter(a => !(FAMILIA[a[3]] || []).some(f => tem.has(f)))
      .sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]).forEach(a => poe(a[3]));
    /* o título larga (ex.: Responsabilidade civil) sai se o texto trouxe a específica */
    return out.filter((t, i) => i > 0 || !(FAMILIA[t] || []).some(f => out.includes(f)) || out.length === 1);
  }
  const api = { VOCAB: V, LARGAS, FAMILIA, etiquetas, doTitulo, sa };
  raiz.Institutos = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
