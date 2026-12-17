// ============================================================================
// MULTIVERSUS LIFE — ENGINE DE EPÍLOGO JOGÁVEL (v3.0 Base)
// Pós-guerra jogável na Dimensão X: estado do mundo, vínculos, casamento,
// filhos/herdeiros, reflexos de Quests Teia & EventDirector e finais dinâmicos.
// ============================================================================
(function () {
  window.MVLife = window.MVLife || {};

  const CHILD_NAMES = [
    "Kael", "Lyra", "Soren", "Mira", "Talen", "Nyx", "Rowan", "Ayla",
    "Dante", "Elara", "Caelum", "Vesper", "Orion", "Sera", "Zane", "Lina"
  ];
  const PARTNER_FALLBACKS = [
    "Elenna de Shamium", "Kairo da Fenda", "Selene de Eltoriel", "Dorian de Athenas"
  ];

  const externalEvents = [];

  function pick(arr) {
    return arr && arr.length ? arr[Math.floor(Math.random() * arr.length)] : null;
  }

  function hasFlag(state, flag) {
    return Boolean(state?._flags?.[flag] || state?.eventDirector?.flags?.[flag]);
  }

  function getCompletedQuests(state) {
    const out = [];
    const qs = state?.quests || state?.questState || {};
    if (Array.isArray(qs.completed)) out.push(...qs.completed);
    if (qs.states && typeof qs.states === "object") {
      Object.entries(qs.states).forEach(([k, v]) => {
        if (v === "done" || v === "completed" || v?.completed) out.push(k);
      });
    }
    return [...new Set(out)];
  }

  function canEnterEpilogue(state) {
    if (!state || typeof state !== "object") return false;
    if (state.epilogue?.done) return false;
    if (state.playerSurrenderedWar) return true;
    const outcome = String(state.warOutcome || state.endingType || state.result || "").toLowerCase();
    const died = Boolean(
      state.dead ||
      state.isDead ||
      (state.fighter && Number(state.fighter.hp) <= 0 && !state.playerSurrenderedWar) ||
      outcome.includes("death") ||
      outcome.includes("morto") ||
      outcome.includes("morreu")
    );
    return !died;
  }

  function buildWorldSnapshot(state) {
    const outcome = String(state.warOutcome || state.endingType || "sobrevivente").toLowerCase();
    const jewels = Number(state.jewelsOwned || state.endgame?.jewels || 0);
    const bounty = Number(state.endgame?.bounty || 0);
    const dragonRank = Number(state.endgame?.dragonPoints || state.dragonPoints || 0);
    const quests = getCompletedQuests(state);
    const notes = [];

    if (outcome.includes("conquistador") || jewels >= 4) {
      notes.push("A Coroa de Karsus ecoa sob seu domínio; a Dimensão X observa cada passo seu.");
    } else if (outcome.includes("campe") || outcome.includes("win") || outcome.includes("vitor")) {
      notes.push("Sua vitória no Feast ecoou pelos distritos; facções disputam sua aliança.");
    } else if (outcome.includes("rend") || outcome.includes("recu") || outcome.includes("surrender")) {
      notes.push("Você recuou vivo da Guerra. Longe do holofote mortal, reconstruir sua vida agora é possível.");
    } else {
      notes.push("A poeira da Guerra começa a baixar sobre a Dimensão X, abrindo um novo capítulo.");
    }

    if (bounty >= 200000) notes.push("A CPJAUR mantém seu cartaz ativo nas fronteiras.");
    if (dragonRank >= 40) notes.push("A D.R.A.G.O.N. reconhece sua patente e oferece abrigo tático.");
    if (quests.length) notes.push("Consequências das suas Quests Teia (" + quests.length + ") ainda moldam os setores.");
    if (hasFlag(state, "apoio_dragon_lobby") || hasFlag(state, "entregou_carga_dragon")) {
      notes.push("Contatos antigos da D.R.A.G.O.N. mantêm canais discretos abertos para você.");
    }
    if (hasFlag(state, "abriu_carga_cpjaur") || hasFlag(state, "rastro_carga_cpjaur")) {
      notes.push("Corretores clandestinos sussurram sobre a carga da CPJAUR que passou por suas mãos.");
    }

    return {
      outcome,
      jewels,
      bounty,
      dragonRank,
      quests,
      summary: notes.join(" ")
    };
  }

  function getTopBond(state) {
    const bonds = Array.isArray(state.worldBonds) ? state.worldBonds.slice() : [];
    bonds.sort((a, b) => (b.affinity || 0) - (a.affinity || 0));
    return bonds[0] || null;
  }

  function ensureState(state) {
    if (!state.epilogue) {
      const top = getTopBond(state);
      state.epilogue = {
        active: false,
        done: false,
        chapter: 1,
        maxChapters: 4,
        world: buildWorldSnapshot(state),
        family: {
          partner: top ? top.name : null,
          partnerAffinity: top ? Number(top.affinity || 1) : 0,
          married: false,
          children: []
        },
        scores: {
          familia: 0,
          ordem: 0,
          fenda: 0,
          legado: 0
        },
        history: [],
        currentEvent: null,
        finalEnding: null
      };
    }
    return state.epilogue;
  }

  function startEpilogue(state) {
    if (!canEnterEpilogue(state)) return { ok: false, reason: "dead" };
    const ep = ensureState(state);
    ep.active = true;
    ep.done = false;
    ep.world = buildWorldSnapshot(state);
    state.phase = "epilogue";
    if (Array.isArray(state.chronicle)) {
      state.chronicle.unshift({
        text: "🌅 [Epílogo] A Guerra terminou e você sobreviveu. " + ep.world.summary,
        chips: ["Epílogo Jogável", "Capítulo 1/" + ep.maxChapters]
      });
    }
    return { ok: true, epilogue: ep };
  }

  function getBaseEvents(state, focus) {
    const ep = ensureState(state);
    const partnerName = ep.family.partner || pick(PARTNER_FALLBACKS);
    const list = [];

    if (focus === "familia") {
      if (!ep.family.married) {
        list.push({
          id: "ep_base_casamento",
          title: "Laços Após a Tempestade",
          text: "Em um refúgio tranquilo da Dimensão X, você reencontra " + partnerName + ". Longe da contagem regressiva da Guerra, o silêncio entre vocês pede uma decisão.",
          choices: [
            {
              label: "Pedir " + partnerName + " em casamento e construir um lar",
              onSelect: (st) => {
                st.epilogue.family.partner = partnerName;
                st.epilogue.family.married = true;
                st.epilogue.family.partnerAffinity = Math.min(10, (st.epilogue.family.partnerAffinity || 3) + 4);
                st.epilogue.scores.familia += 3;
                return "Vocês selaram votos simples sob o céu da Dimensão X. " + partnerName + " agora é seu cônjuge.";
              }
            },
            {
              label: "Manter uma parceria livre de viajantes e aliados",
              onSelect: (st) => {
                st.epilogue.family.partner = partnerName;
                st.epilogue.family.partnerAffinity = Math.min(10, (st.epilogue.family.partnerAffinity || 2) + 2);
                st.epilogue.scores.familia += 1;
                st.epilogue.scores.legado += 1;
                return "Vocês prometeram cuidar um do outro sem amarras fixas.";
              }
            }
          ]
        });
      } else {
        list.push({
          id: "ep_base_filhos",
          title: "A Próxima Geração",
          text: "A vida ao lado de " + ep.family.partner + " trouxe paz rara após tantos ciclos de batalha. Vocês conversam sobre deixar uma nova geração na Dimensão X.",
          choices: [
            {
              label: "Ter um filho e passar seus ensinamentos adiante",
              onSelect: (st) => {
                const used = new Set(st.epilogue.family.children.map((c) => c.name));
                const name = CHILD_NAMES.find((n) => !used.has(n)) || ("Herdeiro " + (st.epilogue.family.children.length + 1));
                st.epilogue.family.children.push({ name, trait: st.originId || "desperto" });
                st.epilogue.scores.familia += 3;
                st.epilogue.scores.legado += 1;
                return "Nasceu " + name + ", carregando a centelha da sua linhagem na Dimensão X.";
              }
            },
            {
              label: "Adotar e treinar um órfão da Guerra como herdeiro",
              onSelect: (st) => {
                const used = new Set(st.epilogue.family.children.map((c) => c.name));
                const name = CHILD_NAMES.find((n) => !used.has(n)) || ("Discípulo " + (st.epilogue.family.children.length + 1));
                st.epilogue.family.children.push({ name, trait: "adotado" });
                st.epilogue.scores.familia += 2;
                st.epilogue.scores.ordem += 1;
                return "Vocês acolheram " + name + ", transformando cicatrizes da Guerra em futuro.";
              }
            }
          ]
        });
      }
    }

    if (focus === "ordem") {
      list.push({
        id: "ep_base_ordem_mundo",
        title: "O Novo Equilíbrio da Dimensão X",
        text: "Com o fim do ciclo de Guerra, representantes da D.R.A.G.O.N. e intermediários da CPJAUR procuram sobreviventes influentes para redesenhar as fronteiras.",
        choices: [
          {
            label: "Apoiar a reconstrução e mediar a paz entre os distritos",
            onSelect: (st) => {
              st.epilogue.scores.ordem += 3;
              return "Sua reputação ajudou a estabilizar rotas comerciais e reduzir abusos nos distritos.";
            }
          },
          {
            label: "Consolidar sua própria rede independente de poder",
            onSelect: (st) => {
              st.epilogue.scores.ordem += 2;
              st.epilogue.scores.legado += 1;
              return "Sem jurar bandeira a ninguém, seu nome passou a valer mais que decretos oficiais.";
            }
          }
        ]
      });
    }

    if (focus === "fenda") {
      list.push({
        id: "ep_base_fenda_karsus",
        title: "Ecos da Coroa de Karsus",
        text: ep.world.jewels >= 2
          ? "As Joias que cruzaram seu caminho ainda vibram em ressonância com fissuras distantes da Dimensão X."
          : "Mesmo sem todas as Joias, rumores sobre a Coroa de Karsus voltam a circular entre estudiosos da Fenda.",
        choices: [
          {
            label: "Investigar as fissuras e selar anomalias perigosas",
            onSelect: (st) => {
              st.epilogue.scores.fenda += 3;
              return "Você mapeou fendas instáveis e impediu um colapso silencioso nos arredores.";
            }
          },
          {
            label: "Registrar os segredos da Coroa para a próxima era",
            onSelect: (st) => {
              st.epilogue.scores.fenda += 2;
              st.epilogue.scores.legado += 1;
              return "Seus manuscritos sobre a Coroa de Karsus se tornaram referência oculta.";
            }
          }
        ]
      });
    }

    if (focus === "legado") {
      list.push({
        id: "ep_base_legado_descanso",
        title: "O Peso das Cicatrizes",
        text: "Pela primeira vez em muito tempo, ninguém tenta caçar você ao amanhecer. Resta decidir como a Dimensão X lembrará do seu nome.",
        choices: [
          {
            label: "Fundar uma escola discreta para novos despertos",
            onSelect: (st) => {
              st.epilogue.scores.legado += 3;
              return "Jovens de vários setores passaram a treinar sob seus princípios.";
            }
          },
          {
            label: "Desaparecer do mapa e viver em paz anônima",
            onSelect: (st) => {
              st.epilogue.scores.legado += 2;
              st.epilogue.scores.familia += 1;
              return "Você deixou as armas de lado e conquistou o luxo raro do anonimato.";
            }
          }
        ]
      });
    }

    // Mescla eventos externos (futuro JSON da 3.0) filtrados por foco e condições
    const extPool = [
      ...externalEvents,
      ...(Array.isArray(window.MVLife?._EPILOGUE_EVENTS) ? window.MVLife._EPILOGUE_EVENTS : [])
    ].filter((ev) => (!ev.focus || ev.focus === focus));

    return [...extPool, ...list];
  }

  function chooseFocus(state, focus) {
    const ep = ensureState(state);
    if (!ep.active || ep.done) return null;
    const pool = getBaseEvents(state, focus);
    const chosen = pick(pool);
    ep.currentEvent = chosen;
    return chosen;
  }

  function applyChoice(state, choiceIndex) {
    const ep = ensureState(state);
    const ev = ep.currentEvent;
    if (!ev || !ev.choices || !ev.choices[choiceIndex]) return null;
    const ch = ev.choices[choiceIndex];
    let log = ch.log || "Você tomou sua decisão neste capítulo.";
    if (typeof ch.onSelect === "function") {
      log = ch.onSelect(state) || log;
    }
    ep.history.push({ chapter: ep.chapter, title: ev.title, choice: ch.label, log });
    ep.currentEvent = null;
    ep.chapter += 1;

    if (ep.chapter > ep.maxChapters) {
      return finalizeEpilogue(state);
    }
    return { done: false, log, epilogue: ep };
  }

  function finalizeEpilogue(state) {
    const ep = ensureState(state);
    ep.active = false;
    ep.done = true;

    const s = ep.scores;
    let title = "Sobrevivente da Dimensão X";
    let desc = "Você atravessou a Guerra e escreveu seu próprio caminho após o fim do ciclo.";

    if (ep.world.jewels >= 4 || ep.world.outcome.includes("conquistador")) {
      title = "Soberano da Coroa de Karsus";
      desc = "Com a Coroa de Karsus e a sobrevivência absoluta, seu nome redefiniu as leis da Dimensão X.";
    } else if (ep.family.married && ep.family.children.length > 0 && s.familia >= s.ordem && s.familia >= s.fenda) {
      title = "Patriarca / Matriarca de Uma Nova Era";
      desc = "Ao lado de " + ep.family.partner + " e de " + ep.family.children.map((c) => c.name).join(", ") + ", você provou que sobreviver vale mais do que qualquer glória sangrenta.";
    } else if (s.fenda >= s.ordem && s.fenda >= s.legado && s.fenda >= 3) {
      title = "Guardião das Fendas";
      desc = "Você dedicou seus anos pós-guerra a decifrar a Coroa de Karsus e proteger a realidade de novos colapsos.";
    } else if (s.ordem >= s.legado && s.ordem >= 3) {
      title = "Arquiteto da Nova Ordem";
      desc = "Entre a D.R.A.G.O.N., a CPJAUR e os distritos livres, sua influência moldou a política da Dimensão X.";
    } else if (s.legado >= 3) {
      title = "Lenda Viva da Dimensão X";
      desc = "Seus ensinamentos e escolhas ecoaram por gerações, inspirando novos despertos.";
    }

    ep.finalEnding = {
      title,
      desc,
      family: ep.family,
      worldSummary: ep.world.summary,
      chaptersPlayed: ep.history.length
    };

    state.finalEndingTitle = title;
    state.phase = "ended";
    return { done: true, finalEnding: ep.finalEnding, epilogue: ep };
  }

  function registerExternalEvents(arr) {
    if (Array.isArray(arr)) externalEvents.push(...arr);
  }

  // UI auto-contida para jogar o Epílogo diretamente sobre a tela do jogo
  function openUI(state, onFinish) {
    if (typeof document === "undefined") return;
    const ep = ensureState(state);
    if (!ep.active && !ep.done) startEpilogue(state);

    let modal = document.getElementById("mv-epilogue-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "mv-epilogue-modal";
      modal.style.cssText = "position:fixed;inset:0;z-index:9999;background:rgba(8,10,18,0.92);color:#eef2ff;display:flex;align-items:center;justify-content:center;padding:16px;font-family:system-ui,sans-serif;";
      document.body.appendChild(modal);
    }

    const render = () => {
      if (ep.done && ep.finalEnding) {
        const kids = ep.family.children.length
          ? ep.family.children.map((c) => c.name + " (" + c.trait + ")").join(", ")
          : "Nenhum";
        modal.innerHTML =
          '<div style="max-width:640px;width:100%;background:#131829;border:1px solid #3b4a7a;border-radius:14px;padding:22px;">' +
          '<div style="font-size:12px;opacity:.75;text-transform:uppercase;letter-spacing:1px;">Final Canônico da Run</div>' +
          '<h2 style="margin:6px 0 10px;color:#fcd34d;">✨ ' + ep.finalEnding.title + '</h2>' +
          '<p style="line-height:1.5;margin-bottom:14px;">' + ep.finalEnding.desc + '</p>' +
          '<div style="background:#0d111f;padding:12px;border-radius:10px;font-size:13px;margin-bottom:16px;">' +
          '<div><strong>Estado do Mundo:</strong> ' + ep.world.summary + '</div>' +
          '<div style="margin-top:6px;"><strong>Cônjuge:</strong> ' + (ep.family.married ? ep.family.partner : "Solteiro(a)") + ' | <strong>Filhos/Herdeiros:</strong> ' + kids + '</div>' +
          '</div>' +
          '<button id="mv-ep-close" style="width:100%;padding:10px 14px;border:0;border-radius:8px;background:#4f46e5;color:#fff;font-weight:700;cursor:pointer;">Encerrar Run e Salvar Legado</button>' +
          '</div>';
        modal.querySelector("#mv-ep-close").onclick = () => {
          modal.remove();
          if (typeof onFinish === "function") onFinish(ep.finalEnding);
        };
        return;
      }

      if (ep.currentEvent) {
        const ev = ep.currentEvent;
        modal.innerHTML =
          '<div style="max-width:640px;width:100%;background:#131829;border:1px solid #3b4a7a;border-radius:14px;padding:22px;">' +
          '<div style="font-size:12px;opacity:.75;">Epílogo • Capítulo ' + ep.chapter + '/' + ep.maxChapters + '</div>' +
          '<h3 style="margin:6px 0 10px;color:#93c5fd;">' + ev.title + '</h3>' +
          '<p style="line-height:1.5;margin-bottom:16px;">' + ev.text + '</p>' +
          '<div id="mv-ep-choices" style="display:flex;flex-direction:column;gap:8px;"></div>' +
          '</div>';
        const box = modal.querySelector("#mv-ep-choices");
        ev.choices.forEach((ch, idx) => {
          const btn = document.createElement("button");
          btn.textContent = ch.label;
          btn.style.cssText = "text-align:left;padding:10px 12px;border:1px solid #334155;border-radius:8px;background:#1e293b;color:#f8fafc;cursor:pointer;";
          btn.onclick = () => {
            applyChoice(state, idx);
            render();
          };
          box.appendChild(btn);
        });
        return;
      }

      const lastLog = ep.history.length ? ep.history[ep.history.length - 1].log : ep.world.summary;
      modal.innerHTML =
        '<div style="max-width:640px;width:100%;background:#131829;border:1px solid #3b4a7a;border-radius:14px;padding:22px;">' +
        '<div style="font-size:12px;opacity:.75;">Epílogo na Dimensão X • Capítulo ' + ep.chapter + '/' + ep.maxChapters + '</div>' +
        '<h2 style="margin:6px 0 10px;color:#fcd34d;">🌅 Vida Após a Guerra</h2>' +
        '<p style="line-height:1.5;background:#0d111f;padding:12px;border-radius:10px;font-size:14px;">' + lastLog + '</p>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px;">' +
        '<button data-focus="familia" style="padding:12px;border:1px solid #475569;border-radius:8px;background:#1e293b;color:#fff;cursor:pointer;">❤️ Vínculos & Família</button>' +
        '<button data-focus="ordem" style="padding:12px;border:1px solid #475569;border-radius:8px;background:#1e293b;color:#fff;cursor:pointer;">⚖️ Ordem & Poder</button>' +
        '<button data-focus="fenda" style="padding:12px;border:1px solid #475569;border-radius:8px;background:#1e293b;color:#fff;cursor:pointer;">🌀 Mistérios da Fenda</button>' +
        '<button data-focus="legado" style="padding:12px;border:1px solid #475569;border-radius:8px;background:#1e293b;color:#fff;cursor:pointer;">🏛️ Legado & Descanso</button>' +
        '</div>' +
        '<button id="mv-ep-finish-now" style="margin-top:12px;width:100%;padding:8px;border:0;border-radius:8px;background:transparent;color:#94a3b8;cursor:pointer;font-size:12px;">Concluir Epílogo agora</button>' +
        '</div>';

      modal.querySelectorAll("button[data-focus]").forEach((btn) => {
        btn.onclick = () => {
          chooseFocus(state, btn.getAttribute("data-focus"));
          render();
        };
      });
      modal.querySelector("#mv-ep-finish-now").onclick = () => {
        finalizeEpilogue(state);
        render();
      };
    };

    render();
  }


  function syncEpilogueButton(state, onAfterFinish) {
    if (typeof document === "undefined") return;
    let bar = document.getElementById("mv-epilogue-banner");
    const isEnded = state && (state.phase === "ended" || state.phase === "epilogue");
    if (!isEnded) {
      if (bar) bar.remove();
      return;
    }

    const canPlay = canEnterEpilogue(state);
    const done = Boolean(state.epilogue?.done && state.epilogue?.finalEnding);
    if (!canPlay && !done) {
      if (bar) bar.remove();
      return;
    }

    if (!bar) {
      bar = document.createElement("div");
      bar.id = "mv-epilogue-banner";
      bar.style.cssText = "position:fixed;bottom:18px;left:50%;transform:translateX(-50%);z-index:9500;background:#131829;border:1px solid #f59e0b;border-radius:12px;padding:12px 16px;box-shadow:0 10px 30px rgba(0,0,0,.55);display:flex;align-items:center;gap:12px;max-width:92vw;color:#eef2ff;font-family:system-ui,sans-serif;";
      document.body.appendChild(bar);
    }

    if (done) {
      bar.innerHTML =
        '<div style="font-size:13px;"><strong style="color:#fcd34d;">✨ Final Canônico:</strong> ' + state.epilogue.finalEnding.title + '</div>' +
        '<button id="mv-ep-reopen" style="padding:7px 12px;border:0;border-radius:8px;background:#334155;color:#fff;font-weight:600;cursor:pointer;font-size:12px;">Ver Resumo</button>';
      bar.querySelector("#mv-ep-reopen").onclick = () => openUI(state, onAfterFinish);
    } else {
      const reasonTxt = state.playerSurrenderedWar ? "Você recuou vivo da Guerra!" : "Você sobreviveu à Guerra!";
      bar.innerHTML =
        '<div style="font-size:13px;"><strong style="color:#fcd34d;">🌅 ' + reasonTxt + '</strong> Viva seu Epílogo na Dimensão X.</div>' +
        '<button id="mv-ep-start" style="padding:8px 14px;border:0;border-radius:8px;background:#f59e0b;color:#111827;font-weight:700;cursor:pointer;font-size:13px;">Jogar Epílogo</button>';
      bar.querySelector("#mv-ep-start").onclick = () => {
        if (state.playerSurrenderedWar && !state.warOutcome) state.warOutcome = "rendicao_tatica";
        openUI(state, () => {
          syncEpilogueButton(state, onAfterFinish);
          if (typeof onAfterFinish === "function") onAfterFinish();
        });
      };
    }
  }

  window.MVLife.Epilogue = {
    canEnterEpilogue,
    buildWorldSnapshot,
    ensureState,
    startEpilogue,
    chooseFocus,
    applyChoice,
    finalizeEpilogue,
    registerExternalEvents,
    openUI,
    syncEpilogueButton
  };
})();
