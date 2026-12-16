# Referência técnica — Multiversus Life

Guia de navegação do código para retomar manutenção sem depender do histórico do chat. Foi preparado por leitura dos arquivos do jogo; não altera nem substitui as implementações descritas.

- Repositório: [MultiversusRPG/multiversusrpg.github.io](https://github.com/MultiversusRPG/multiversusrpg.github.io)
- Pasta do jogo: [`jogos/multiversus-life/`](.)
- Escopo lido: 41 arquivos — raiz, `engine/`, `patches/` e `data/`.

## Mapa rápido dos fluxos

- **Inicialização:** [`index.html`](./index.html) estabelece o DOM e carrega os scripts em ordem. [`app.js`](./app.js) lê `rules.json`, `events.json`, `names.json`, `adventure-areas.json`, `expansion-pack.json` e o live-sync; [`engine/packs-loader.js`](./engine/packs-loader.js) carrega os pacotes A/C/D/H e os destróieres da comunidade.
- **Vida/ciclo:** [`engine/run.js`](./engine/run.js) é o dono do estado da run, fases, eventos, escolhas, save e entrada na Aventura/Lobby. `Stats`, `AI`, `Meta` e os dados de eventos/regras fornecem cálculos, NPCs, persistência de legado e conteúdo.
- **Quest Teia:** [`engine/quests.js`](./engine/quests.js) escolhe/monta as etapas; [`data/quests-pack-a.json`](./data/quests-pack-a.json) guarda as seis quests profundas de seis etapas; `run.js` agenda e resolve eventos; `app.js` mostra o popup e liga as escolhas.
- **Combate normal:** `run.js` inicia e finaliza o combate; [`engine/combat.js`](./engine/combat.js) resolve turnos e dano; [`engine/ai.js`](./engine/ai.js) escolhe ações dos rivais; `app.js` renderiza HUD, log e botões.
- **Combate PvE/quest:** [`engine/pve.js`](./engine/pve.js) mantém encontros, turnos e HUD PvE, inclusive `startQuestCombat`; usa `data/pve-pack-h.json`. `quests.js`/`run.js` fornecem configuração e retorno do combate.
- **Lobby/mapa de guerra:** `run.js` controla dia/noite e transições; [`engine/map.js`](./engine/map.js) calcula as nove áreas/adjacências/colapso; `app.js` monta o mapa visível; `Intel`, `Endgame`, `PvE`, `ClassActions` e `WarNarrative` implementam ações relacionadas.
- **Dossiê/espionagem:** [`engine/intel.js`](./engine/intel.js) administra Info, exposição, bases, aliados e HTML do dossiê/painel; `app.js` abre modais e despacha ações.
- **Save/meta/GM:** `Run` salva a run atual; [`engine/meta.js`](./engine/meta.js) cuida de conquistas, arquivo de vidas/laços e importação/exportação; `GMInspector`, `BulkSim` e `Diagnostics` atendem inspeção, testes e auditoria.

## Raiz

| Arquivo | Responsabilidade, elementos principais e sistemas afetados |
|---|---|
| [`app.js`](./app.js) | Controlador da interface e integração dos módulos. Inicializa dados e abas; renderiza `renderRunStage`, HUD, mapa, dossiê, legado, builder, duelo, simulador e GM. Liga `[data-tab]`, `[data-focus]`, `[data-day]`, `[data-night]`, `[data-pve-act]`, `[data-start-pve]`, `#mv-popup` e `#run-stage`; mantém o contexto recente no topo de cada decisão, reinicia o scroll em um evento novo e anima a mensagem mais recente entre re-renderizações. Monta a central de ações de base com o alvo selecionável; seus botões e os do dossiê usam `Run.executeDossierBaseAction`. O seletor `[data-night-posture]` troca a postura sem avançar período; os botões `#btn-open-levelup` e `#btn-open-lvlup` abrem o mesmo fluxo de level-up e exibem falhas de validação. |
| [`index.html`](./index.html) | Casca DOM, navegação e ordem de carregamento. Abas `menu`, `realtest`, `run`, `builder`, `duel`, `legacy`, `sim` e `gm`; IDs-base como `#pane-run`, `#run-stage`, `#mv-popup`, `#gm-content`; carrega CSS, Three.js e scripts `engine/*`, depois `app.js` e patches. Mudanças na ordem dos scripts podem quebrar dependências entre módulos. |
| [`style.css`](./style.css) | Estilos base e componentes legados/compartilhados: tokens em `:root`, `.beta-gate`, `.topbar`, `.card`, `.btn`, `.stat-pills`, `.bar-*`, modais, `.mv-event-context` e `.dossier-actions`. Afeta layout, contexto de eventos, dossiê e componentes gerais. |
| [`theme-v2.css`](./theme-v2.css) | Tema visual v2 e layouts atuais: `.title-*`, `.tab-*`, `.gm-*`, `.adv-*`/`.adv-zone-card-v3`, `.cb-fullscreen-*`, `.chron-*`, `.run-chat-text`, `.mv-popup-event-toolbar`, `.mv-popup-minimize-btn`, botões do dossiê e estados responsivos. Afeta menu, GM, mapa da Aventura, cronologia, mensagens e combate. |
| [`audit.js`](./audit.js) | Script Node avulso que lê regras/eventos/nomes e imprime contagens e fórmulas para auditoria rápida. Não é o motor da run. A fórmula de HP impressa é texto fixo; conferir [`engine/stats.js`](./engine/stats.js) para a fórmula atualmente executada. |

## `engine/`

| Arquivo | Responsabilidade, elementos principais e sistemas afetados |
|---|---|
| [`engine/ai-tactics.js`](./engine/ai-tactics.js) | IA tática de combate e guerra: `FIGHT_STYLES`, `computeEffectivePg`, `resolveFightStyle`, `decideCombatAction`, `runStrategicWarTurn`. Afeta poder efetivo, estilo e decisão dos rivais em combate e Aventura. |
| [`engine/ai.js`](./engine/ai.js) | Decisões de turno da IA, arquétipos e simulação dos rivais: `assignArchetype`, `decideAiCombatTurn`, eventos de combate, `simulateNpcWorldTurn`, epílogo e vidas passadas (`savePastLives`/`loadPastLives`). Eventos de combate também registram nome, origem e duração dos efeitos pendentes para a UI. Afeta combate normal, ciclo dos NPCs e histórico de vidas. |
| [`engine/arsenal.js`](./engine/arsenal.js) | Combina conteúdo do pacote D com regras/expansão, sorteia traços de origem e técnicas regionais e monta seções de itens, ativas, passivas e traços. Afeta loadout, recompensas e telas de equipamento. |
| [`engine/backdrop.js`](./engine/backdrop.js) | Anima o canvas de fundo do título, com desenho, redimensionamento e meteoros (`start`, `resize`, `draw`, `spawnMeteor`). Afeta apenas apresentação do menu. |
| [`engine/bonds.js`](./engine/bonds.js) | Laços/personagens recorrentes, interações e personalidades; também cria destróieres de sistema, melhora elenco da guerra, fornece falas de combate e exploração de universo. `buildBondsPanelHtml` monta o painel. Afeta NPCs, arquivo de vínculos, Aventura e combate. |
| [`engine/bulk-sim.js`](./engine/bulk-sim.js) | Ferramentas de simulação e balanceamento: vidas, guerras, run completa, torneio de classes, auditoria de habilidades/itens/quests e smoke audit. Usa `_SIM_MODE`; afeta ferramentas GM e diagnóstico, não o fluxo normal diretamente. |
| [`engine/class-actions.js`](./engine/class-actions.js) | Ações/passivas de origem e classe. Estado `warSpecials`; `executeOriginAction`, `executeClassAction`, `prepareCombatModifiers`, descanso, teleporte/retorno por Selos e `buildWarSpecialsHtml`. Afeta ações do ciclo manhã/noite, combate, Info, HP/Nexus e UI de poderes. |
| [`engine/combat.js`](./engine/combat.js) | Motor de combate tático: cálculo de golpe, vantagens de ação/escala, passivas e duração; `resolveTurn`, ações livres, Selos, intenção/hint da IA e suites de diagnóstico/simulação. `pendingPlayerEffects` e `pendingEnemyEffects` acompanham a identidade/contexto dos bônus e condições temporários sem alterar seus valores. Afeta duelo normal, combate da run e balanceamento. |
| [`engine/diagnostics.js`](./engine/diagnostics.js) | Captura erros globais e executa auditoria de dados/DOM; inclui `runBugAudit`, limpeza one-time e reset de progresso. Afeta diagnóstico e estado local, não as regras de combate. |
| [`engine/endgame.js`](./engine/endgame.js) | Estado e sistemas de fim da Guerra: joias, eventos CPJAUR/Dados & Diabos, pistas, baixas/cadáveres/loot, reputação, legado e exportação/importação de destróieres da comunidade. Monta dashboard/epílogo. Afeta objetivos finais, save/meta e GM. |
| [`engine/focus-sync.js`](./engine/focus-sync.js) | Normaliza e aplica foco selecionado imediatamente. `FOCUS_OPTIONS`, `normalizeFocusId`, `applyFocusImmediately`, `bindFocusContainer`; escreve `cycleFocus`/`yearFocus` e limpa bloqueio/foco pendente. Afeta seleção de foco e sincronização UI–run. |
| [`engine/globe-picker.js`](./engine/globe-picker.js) | Seletor interativo de localização em globo Three.js: `init`, foco de local, clique/arraste e resize. Afeta o builder/nascimento e escolha de local. |
| [`engine/gm-inspector.js`](./engine/gm-inspector.js) | Painel técnico do GM: carrega dados/patch notes, calcula snapshot, catálogo, detector/verificação de patch, sandbox e simulações de quest/evento/guerra/arena. Monta e liga sua própria UI. Afeta inspeção, testes e ferramentas GM. |
| [`engine/intel.js`](./engine/intel.js) | Espionagem e relações estratégicas: Info, exposição, bases, contatos, aliados e dossiês. `getRivalBaseActionAvailability` valida fase, evento pendente, alvo, base, período, Unidades e HP mínimo do ataque; `interactRivalBase` aplica custos e registra uma ação por período. `fortifyPlayerBaseAtNight` reforça a Base local com limite e recuperação comedida; `createNightFalseTrail` reduz a exposição dos rivais ativos e arma contrainformação para a noite. `buildFullDossierHtml` apresenta estados habilitados/desabilitados. Afeta Lobby, ações da central, rivais, alianças e combate. |
| [`engine/map.js`](./engine/map.js) | Regras do mapa da guerra: sorteia nove áreas, lista abertas, busca adjacência/vizinhos e resolve colapso/área de fallback (`collapseStep`). Afeta deslocamento, zona atual e Feast. |
| [`engine/meta.js`](./engine/meta.js) | Persistência meta no `localStorage`: conquistas, arquivo de vínculos/jornadas, progresso de origem/local/finais, epílogos, importação/exportação global e leitura de conteúdo de endings. Afeta save entre runs e tela Legado. |
| [`engine/packs-loader.js`](./engine/packs-loader.js) | Carrega uma vez os pacotes A/C/D/H e destróieres comunitários e os publica em `window.MVLife._PACK_A/_PACK_C/_PACK_D/_PACK_H/_COMM_DESTROYERS`; combina pacote D via `Arsenal.mergePackD`. Afeta disponibilidade de quests, eventos, itens e PvE. |
| [`engine/pve.js`](./engine/pve.js) | Mundo e combate PvE: mapa de criaturas, radar, XP/level-up, aliados, encontros e turnos; `buildPveCombatHtml`, dashboard e `startQuestCombat`. `getLevelUpAvailability` valida pendência, fase, combates e eventos; `applyLevelUpChoice` aplica treino, HP/Nexus/PG e melhoria de habilidade, registrando a mudança na crônica. Afeta caça, mini-boss/boss, combate de quest, loot e progressão de nível. |
| [`engine/quests.js`](./engine/quests.js) | Estado e conteúdo de quests: `ensureQuestState`, `getNextWebQuestEvent`, `buildWebQuestStage`, eventos globais, epílogo jogável e álbum/finais. Busca deep quests no `_PACK_A` e mantém compatibilidade com conteúdo legado. Afeta Quest Teia, eventos globais, finais e escolha de eventos no ciclo. |
| [`engine/run.js`](./engine/run.js) | Orquestrador central. `createNewRun`, save, ciclos/eventos, foco, entrada na Aventura, ações dia/noite, combate/Feast e simuladores. `executeDossierBaseAction` executa e consome o período; `getEventContext` resume a crônica anterior; `sanitizeChoiceLabel` esconde números de ganhos, perdas, custos e dificuldade nos rótulos, mantendo o resultado em `pushChron`; Encruzilhadas geradas ao resolver eventos da Guerra entram em `pendingEventQueue` e `releaseQueuedEvent` as promove após o intervalo de leitura. `NIGHT_POSTURES`, `ensureNightPosture` e `setNightPosture` mantêm a Postura Noturna com fallback `sombra`, efeitos na resolução da noite e troca sem custo; `doNightAction` despacha Fortificar Base/Falso Rastro via Intel e consome o período só após sucesso. `nightFortifiedDay` e `nightFalseTrailDay` sinalizam contramedidas para a narrativa de rastreamento da noite. O combate Feast registra metadados do bônus inicial de aliado para apresentação. `getNarrativeRevealMs`, `getNarrativeReadDelayMs` e `getCycleDisplayMs` definem revelação e pausa de leitura do chat/ciclo. Usa “Selos de Comando” como vocabulário de jogo. |
| [`engine/stats.js`](./engine/stats.js) | Fórmulas e ficha de combate: `getRankFromPct`, `buildFighter`, presets e helpers de visualização. `getCombatHpDisplay`, `getCombatNexusDisplay` e `getCombatFighterDisplay` normalizam recursos e identidade; `getCombatEffectsDisplay` apresenta efeitos ativos com nome/tom/duração; `getCombatKnowledgeDisplay` separa habilidades catalogadas das ocultas por Info. Afeta builder, HUD, combate normal e PvE. |
| [`engine/war-narrative.js`](./engine/war-narrative.js) | Narrativa e apresentação dos períodos/combates da Guerra: eventos de encruzilhada, abertura de período, ecos da noite/manhã, dicas de postura, resumo de ações e cards de confronto. `getCombatPostureDisplay` converte a intenção disponível em um rótulo tático seguro para a UI; `appendNightEchoesAndDawn` ajusta rastreamento/exposição conforme Postura Noturna, Falso Rastro e contramedida de Base, e registra recuperação e efeitos na crônica. Afeta narrativa, cronologia e painel de combate. |
| [`engine/war-v2.js`](./engine/war-v2.js) | Estado/tutorial da Guerra v2, eventos de tarde/pós-combate, alinhamento/temperamento e dicas de escolha (`initWarV2State`, `buildDay0TutorialHtml`, `buildAlignmentHtml`). Afeta início e apresentação da fase Lobby/Guerra. |

## `patches/`

| Arquivo | Responsabilidade, elementos principais e sistemas afetados |
|---|---|
| [`patches/live-diagnostics.js`](./patches/live-diagnostics.js) | Patch de diagnóstico no navegador: captura erros/rejeições, monta `window.MVDiag()` com fase, ciclo, combate e erros da sessão, e injeta o botão `#mv-live-diag-btn`. Afeta suporte/diagnóstico ao vivo. |
| [`patches/ui-override.css`](./patches/ui-override.css) | Sobrescritas visuais aplicadas após os estilos-base: cores/layout de painéis, foco, barra e overlay de combate, achievement cards e responsividade. Classes importantes incluem `.focus-card-v2`, `.focus-btn`, `.cb-fullscreen-*`, `.ca-panel`, `.ach-*` e `.mv-focus-*`. Afeta apresentação; não contém lógica de jogo. |

## `data/`

| Arquivo | Responsabilidade, estrutura principal e sistemas afetados |
|---|---|
| [`data/adventure-areas.json`](./data/adventure-areas.json) | Catálogo de 16 áreas (`areas`): `id`, nome, universo, tag, descrição, regra especial e eventos locais. Alimenta locais e regras temáticas da Aventura/mapa. |
| [`data/arsenal-pack-d.json`](./data/arsenal-pack-d.json) | Pacote D de conteúdo do arsenal: `actives`, `passives`, `items`, `originTraits` e pools regionais de técnicas. Afeta loadout, combate, origem e recompensas. |
| [`data/community-destroyers.json`](./data/community-destroyers.json) | Exportações compartilháveis em `destroyers`, com origem/classe/potencial/atributos/persona/avatar. Consumido pelo loader e Endgame para invasores comunitários. |
| [`data/events-pack-c.json`](./data/events-pack-c.json) | Pacote C: eventos gerais, regionais e de ciclo anime (`generalEvents`, `regionalEvents`, `animeCycleEvents`). Afeta eventos de ciclo e conteúdo por região/universo. |
| [`data/events.json`](./data/events.json) | Base de conteúdo do ciclo: `cycleEvents`, `dayEvents`, `locationEvents`, `originEvents`, técnicas, temperamentos e desejos. Afeta escolhas/eventos da vida e seus resultados. |
| [`data/expansion-pack.json`](./data/expansion-pack.json) | Expansão base: habilidades/técnicas anime, itens, starters regionais, eventos de ciclo e eventos regionais extras. Misturada às regras e pacotes por `app.js`/`Arsenal`. |
| [`data/names.json`](./data/names.json) | Nomes culturais por oito regiões; cada região tem `first`, `last` e `label`. Afeta geração de personagens/NPCs e texto de eventos. |
| [`data/patch-notes.json`](./data/patch-notes.json) | Versão, data e lista `patches` (id, título, data e mudanças). Lido pelo GM Inspector/detector de patch. |
| [`data/pve-pack-h.json`](./data/pve-pack-h.json) | Conteúdo PvE: `minionsByUniverse`, `miniBosses` e `bosses`, com HP, PG, defesa, XP, habilidades e drops. Afeta mundo, encontros e recompensas PvE. |
| [`data/quests-pack-a.json`](./data/quests-pack-a.json) | Pacote A: `deepQuests` (seis quests, seis etapas cada), finais, álbum de finais e eventos anime icônicos. Afeta Quest Teia, epílogos e conteúdo de eventos. |
| [`data/rules.json`](./data/rules.json) | Regras-base: ranks, potenciais, origens, classes, locais, passivas e ativas. Define fórmulas/configurações de ficha, criação de personagem e dados usados pelo motor. |

## Atalhos para investigar bugs

1. Identifique se o problema é de **conteúdo** (`data/*.json`), **regra/estado** (`engine/*.js`) ou **renderização/evento DOM** (`app.js`, CSS).
2. Para um valor no HUD, siga o caminho de montagem em `app.js` até o cálculo em `Stats`, `Run`, `Combat` ou `PvE`.
3. Para um evento/quest, verifique carregamento no `PacksLoader`, agenda/resolução em `Run`, construção em `Quests` e apresentação/resolução da escolha em `app.js`.
4. Para UI do Lobby, confira fase do estado em `Run`, render do mapa/ações em `app.js` e estilos `.adv-*`/`.cb-*`.
5. Para save, separe a run ativa (`Run`) do histórico/conquistas (`Meta`) e dos dados persistidos específicos de outros módulos.

