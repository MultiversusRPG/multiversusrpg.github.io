window.MVLife = window.MVLife || {};

window.MVLife.PendingAffairs = (() => {
  function getFlags(state) {
    return { ...(state?._flags || {}), ...(state?.eventDirector?.flags || {}) };
  }

  function ensureResolvedMap(state) {
    state.pendingAffairsResolved = state.pendingAffairsResolved || {};
    return state.pendingAffairsResolved;
  }

  function getPendingList(state) {
    if (!state) return [];
    // Pré-Guerra só aparece no Dia 1 da entrada do Lobby (nunca no Dia 4!)
    if (state.phase !== "adventure_day" || Number(state.day || 1) > 1) return [];
    const resolved = ensureResolvedMap(state);
    const flags = getFlags(state);
    const eg = state.endgame || {};
    const temp = state.temperament || {};
    const qDone = state.questState?.completed || {};
    const cast = Array.isArray(state.npcCast) ? state.npcCast : [];
    const list = [];

    // 1) Fuga constante da CPJAUR (cartaz >= 50K sem enfrentar Cães de Caça)
    if (!resolved.cpjaur_evaded && Number(eg.bounty || 0) >= 50000 && Number(eg.houndsFought || 0) === 0) {
      const choices = [
        {
          id: "bribe",
          label: "💰 Subornar um oficial corrupto para apagar seu rastro no Lobby (-35 Unidades • -Exposição)",
          apply: (st) => {
            st.stats.unidades = Math.max(0, (st.stats.unidades || 0) - 35);
            st.exposure = Math.max(0, (st.exposure || 0) - 15);
            return "Você queimou 35 Unidades no submundo e limpou os sensores da CPJAUR antes da arena.";
          }
        },
        {
          id: "face_heat",
          label: "🔥 Assumir o risco e entrar marcado como alvo prioritário (+15 Exposição • +12 PG inicial)",
          apply: (st) => {
            st.exposure = Math.min(100, (st.exposure || 0) + 15);
            if (st.fighter) st.fighter.pg = (st.fighter.pg || 50) + 12;
            return "A CPJAUR transmitiu sua posição no Lobby, mas a adrenalina elevou seu PG em +12!";
          }
        }
      ];
      if (flags.pro_cpjaur_infiltrado || flags.bg_infiltrado_cpjaur) {
        choices.unshift({
          id: "use_codes",
          label: "🕵️ [Tag: Infiltrado na Nave] Usar os códigos roubados no Prólogo para falsificar sua assinatura (Sem penalidade • +10 NX)",
          apply: (st) => {
            if (st.fighter) st.fighter.nexus = Math.min(st.fighter.nexusMax || 100, (st.fighter.nexus || 50) + 10);
            return "Os códigos que você decorou na Nave da CPJAUR enganaram os satélites do Lobby com perfeição!";
          }
        });
      }
      list.push({
        id: "cpjaur_evaded",
        icon: "🚨",
        title: "Dívida em Aberto: Fuga da CPJAUR",
        desc: "Você acumulou um cartaz alto sem nunca encarar um pelotão da CPJAUR de frente. Na entrada do Lobby, os sensores de contenção travam na sua assinatura.",
        choices
      });
    }

    // 2) Aliado / Romance do Elenco pronto para ajudar no Lobby
    const allyCast = cast.find((m) => m && m.stage >= 2 && (m.relation === "romance" || m.relation === "amigo"));
    if (allyCast && !resolved.cast_ally_entry) {
      list.push({
        id: "cast_ally_entry",
        icon: allyCast.relation === "romance" ? "💍" : "🤝",
        title: `Vínculo na Arena: ${allyCast.name} (${allyCast.personality?.name || "Aliado"})`,
        desc: `${allyCast.name} alcançou você nos portões do Lobby antes do início da Guerra. Como vocês coordenam a entrada?`,
        choices: [
          {
            id: "enter_together",
            label: `⚔️ Trazer ${allyCast.name} para lutar ao seu lado no Lobby (Garante Aliado com Afinidade Máxima)`,
            apply: (st) => {
              allyCast.canJoinLobby = true;
              if (window.MVLife?.NpcCast?.maybeBringToLobby) {
                st._npcCastLobbyInjected = false;
                window.MVLife.NpcCast.maybeBringToLobby(st);
              }
              return `${allyCast.name} entrou oficialmente na Guerra do Lobby ao seu lado!`;
            }
          },
          {
            id: "outer_support",
            label: `📦 Cobertura externa de ${allyCast.name} (+1 Selo de Comando • +30% HP/NX • +40 Uni)`,
            apply: (st) => {
              if (st.fighter) {
                st.fighter.hp = Math.min(st.fighter.hpMax || 100, (st.fighter.hp || 100) + Math.round((st.fighter.hpMax || 100) * 0.25));
                st.fighter.nexus = Math.min(st.fighter.nexusMax || 100, (st.fighter.nexus || 50) + Math.round((st.fighter.nexusMax || 50) * 0.25));
              }
              if (st.fighter) st.fighter.systemPoints = (st.fighter.systemPoints || 0) + 1;
              st.stats.unidades = (st.stats.unidades || 0) + 40;
              return `${allyCast.name} garantiu sua retaguarda fora da arena com suprimentos de emergência.`;
            }
          }
        ]
      });
    }

    // 3) Arqui-Rival ou Inimigo do Elenco cobrando rixa no Lobby
    const foeCast = cast.find((m) => m && m.stage >= 1 && (m.relation === "inimigo" || m.relation === "rival"));
    if (foeCast && !resolved.cast_foe_debt) {
      list.push({
        id: "cast_foe_debt",
        icon: "⚔️",
        title: `Acerto de Contas: ${foeCast.name} (${foeCast.relation.toUpperCase()})`,
        desc: `${foeCast.name} espalhou informações sobre seu estilo de luta entre os competidores do Lobby antes mesmo do Dia 1.`,
        choices: [
          {
            id: "accept_challenge",
            label: "🔥 Responder com provocação pública (+10 PG • +10 Exposição)",
            apply: (st) => {
              if (st.fighter) st.fighter.pg = (st.fighter.pg || 50) + 10;
              st.exposure = Math.min(100, (st.exposure || 0) + 10);
              return `Você respondeu à provocação de ${foeCast.name} — sua aura intimidou a arena (+10 PG).`;
            }
          },
          {
            id: "erase_tracks",
            label: "🌫️ Mudar completamente sua rotina tática (-10 Exposição • +6 Experiência)",
            apply: (st) => {
              st.exposure = Math.max(0, (st.exposure || 0) - 10);
              st.stats.experiencia = (st.stats.experiencia || 0) + 6;
              return `Você anulou o dossiê vazado por ${foeCast.name} com contra-inteligência.`;
            }
          }
        ]
      });
    }

    // 4) Combo Raro: Prólogo + Alinhamento (Salvador da Colmeia + Compaixão OR Rebelde + Cartaz)
    if (!resolved.prologue_combo && (flags.bg_salvador_colmeia && (temp.compaixao || 0) >= 4)) {
      list.push({
        id: "prologue_combo",
        icon: "🕊️",
        title: "Eco do Prólogo: A Dívida do Planeta Colmeia",
        desc: "O prisioneiro que você salvou no Planeta Colmeia sobreviveu graças à sua compaixão e agora trabalha nos bastidores do Lobby.",
        choices: [
          {
            id: "intel_map",
            label: "🗺️ Aceitar o mapa secreto dos esconderijos (Revela Info +35% de todos os rivais)",
            apply: (st) => {
              (st.rivals || []).forEach((r) => { r.infoKnown = Math.min(100, (r.infoKnown || 15) + 35); });
              return "Seu antigo companheiro da Colmeia entregou dossiês completos dos rivais do Lobby!";
            }
          },
          {
            id: "safe_gear",
            label: "🛡️ Aceitar kit médico e reforço de aura (+20% HP Máx no Lobby)",
            apply: (st) => {
              if (st.fighter) {
                const add = Math.round((st.fighter.hpMax || 100) * 0.2);
                st.fighter.hpMax += add;
                st.fighter.hp += add;
              }
              return "O kit contrabandeado da Colmeia reforçou sua vitalidade máxima em +20%!";
            }
          }
        ]
      });
    } else if (!resolved.prologue_combo && (flags.bg_rebelde_cpjaur && Number(eg.bounty || 0) >= 100000)) {
      list.push({
        id: "prologue_combo",
        icon: "🦅",
        title: "Eco do Prólogo: Contato da D.R.A.G.O.N.",
        desc: "Desde que você peitou a CPJAUR na Nave do Prólogo, a resistência acompanhou seu cartaz subir e oferece apoio discreto no Lobby.",
        choices: [
          {
            id: "dragon_boost",
            label: "⚡ Aceitar apoio total da D.R.A.G.O.N. (+1 Selo de Comando • +18 PG • -20 Exposição • +20 pts D.R.A.G.O.N.)",
            apply: (st) => {
              if (st.fighter) {
                st.fighter.pg = (st.fighter.pg || 50) + 18;
                st.fighter.systemPoints = (st.fighter.systemPoints || 0) + 1;
              }
              st.exposure = Math.max(0, (st.exposure || 0) - 20);
              st.endgame = st.endgame || {};
              st.endgame.dragonPts = (st.endgame.dragonPts || 0) + 20;
              return "A D.R.A.G.O.N. entregou um selo clandestino que elevou seu PG em +15!";
            }
          },
          {
            id: "stay_solo",
            label: "🐺 Recusar dívidas políticas e lutar por conta própria (+12 Vontade • -10 Exposição)",
            apply: (st) => {
              st.stats.vontade = (st.stats.vontade || 0) + 12;
              st.exposure = Math.max(0, (st.exposure || 0) - 10);
              return "Você manteve sua independência total antes da Guerra do Lobby.";
            }
          }
        ]
      });
    }

    // 5) Consequência de Quest Teia concluída (recompensa tática de Lobby)
    const doneKeys = Object.keys(qDone).filter((k) => { const v = qDone[k]; return v && !v.aborted && v.route !== "aborted"; });
    if (doneKeys.length > 0 && !resolved.webquest_echo) {
      const firstId = doneKeys[0];
      const info = qDone[firstId] || {};
      list.push({
        id: "webquest_echo",
        icon: "🕸️",
        title: `Eco de Quest Teia: ${info.label || firstId}`,
        desc: `O desfecho que você deixou em "${info.label || firstId}" (rota: ${info.route || "concluída"}) reverberou até a Guerra do Lobby.`,
        choices: [
          {
            id: "claim_power",
            label: "✨ Converter o eco da jornada em poder de combate (+10 PG • +15 NX Máx)",
            apply: (st) => {
              if (st.fighter) {
                st.fighter.pg = (st.fighter.pg || 50) + 10;
                st.fighter.nexusMax = (st.fighter.nexusMax || 50) + 15;
                st.fighter.nexus = Math.min(st.fighter.nexusMax, (st.fighter.nexus || 50) + 15);
              }
              return "A experiência da sua Quest Teia fortaleceu permanentemente seu PG e Nexus no Lobby!";
            }
          },
          {
            id: "claim_favor",
            label: "💎 Cobrar favores dos contatos feitos no arco (+40 Unidades • -10 Exposição)",
            apply: (st) => {
              st.stats.unidades = (st.stats.unidades || 0) + 40;
              st.exposure = Math.max(0, (st.exposure || 0) - 10);
              return "Os aliados do seu arco anterior enviaram recursos e cobertura para a Guerra.";
            }
          }
        ]
      });
    }

    // 6) Ameaça de Nêmesis vivo rastreando sua entrada no Lobby
    const activeNems = window.MVLife?.Nemesis?.getActiveList?.(state) || [];
    if (activeNems.length && !resolved.nemesis_threat) {
      const topNem = activeNems[0];
      list.push({
        id: "nemesis_threat",
        icon: "💀",
        title: `Sombra de Nêmesis: ${topNem.name}`,
        desc: `Seu Arqui-Inimigo ${topNem.name} (${topNem.trait?.name || "Adaptado"}) descobriu sua entrada no Lobby. Como você se prepara?`,
        choices: [
          {
            id: "counter_study",
            label: "🧠 Emboscar suprimentos do Nêmesis antes do Dia 1 (+1 Selo • -25% HP e -20% PG dele no Lobby)",
            apply: (st) => {
              st.stats.experiencia = (st.stats.experiencia || 0) + 8;
              const riv = (st.rivals || []).find((r) => r.nemesisId === topNem.id);
              if (st.fighter) st.fighter.systemPoints = (st.fighter.systemPoints || 0) + 1;
              if (riv) {
                if (riv.pg) riv.pg = Math.max(30, Math.round(riv.pg * 0.80));
                if (riv.fighter?.hpMax) {
                  riv.fighter.hpMax = Math.max(60, Math.round(riv.fighter.hpMax * 0.75));
                  riv.fighter.hp = Math.min(riv.fighter.hp || riv.fighter.hpMax, riv.fighter.hpMax);
                }
              }
              return `Você estudou o padrão de ${topNem.name} e anulou parte da vantagem dele na arena!`;
            }
          },
          {
            id: "bounty_trap",
            label: "🔥 Marcar um encontro frontal na arena (+12 PG inicial • +12 Exposição)",
            apply: (st) => {
              if (st.fighter) st.fighter.pg = (st.fighter.pg || 50) + 12;
              st.exposure = Math.min(100, (st.exposure || 0) + 12);
              return `Você aceitou a caçada de ${topNem.name} de peito aberto (+12 PG)!`;
            }
          }
        ]
      });
    }

    // 7) Clímax dos Relógios do Mundo (6/6) cobrando consequência na entrada do Lobby
    if (flags.clock_cpjaur_martial_law && !resolved.clock_climax_cpjaur) {
      list.push({
        id: "clock_climax_cpjaur",
        icon: "🚨",
        title: "Relógio 6/6: Lei Marcial da CPJAUR",
        desc: "O Cerco da CPJAUR atingiu o limite antes da Guerra. Bloqueios orbitais estão escaneando cada competidor que entra no Lobby.",
        choices: [
          {
            id: "break_blockade",
            label: "🔥 Romper o bloqueio à força (+14 PG inicial • +15 Exposição)",
            apply: (st) => {
              if (st.fighter) st.fighter.pg = (st.fighter.pg || 50) + 14;
              st.exposure = Math.min(100, (st.exposure || 0) + 15);
              return "Você atravessou o bloqueio orbital da CPJAUR sob fogo pesado (+14 PG)!";
            }
          },
          {
            id: "smuggle_route",
            label: "🕶️ Pagar rota clandestina de entrada (-30 Unidades • Sem Exposição extra)",
            apply: (st) => {
              st.stats.unidades = Math.max(0, (st.stats.unidades || 0) - 30);
              return "Contrabandistas infiltraram você no Lobby longe dos radares da Lei Marcial.";
            }
          }
        ]
      });
    }
    if (flags.clock_dragon_uprising && !resolved.clock_climax_dragon) {
      list.push({
        id: "clock_climax_dragon",
        icon: "🦅",
        title: "Relógio 6/6: Levante da D.R.A.G.O.N.",
        desc: "A Ofensiva D.R.A.G.O.N. atingiu 6/6! Células rebeldes abriram um canal de suprimentos direto para o seu setor no Lobby.",
        choices: [
          {
            id: "rebel_arsenal",
            label: "⚡ Receber recarga tática da Resistência (+20% HP Máx • +15 NX Máx)",
            apply: (st) => {
              if (st.fighter) {
                const addHp = Math.round((st.fighter.hpMax || 100) * 0.2);
                st.fighter.hpMax += addHp; st.fighter.hp += addHp;
                st.fighter.nexusMax = (st.fighter.nexusMax || 50) + 15;
                st.fighter.nexus = Math.min(st.fighter.nexusMax, (st.fighter.nexus || 50) + 15);
              }
              return "O Levante da D.R.A.G.O.N. reforçou seu vigor e Nexus para a Guerra!";
            }
          },
          {
            id: "rebel_intel",
            label: "📡 Receber varredura tática completa (+40% Info de todos os rivais)",
            apply: (st) => {
              (st.rivals || []).forEach((r) => { r.infoKnown = Math.min(100, (r.infoKnown || 15) + 40); });
              return "Os operadores da D.R.A.G.O.N. vazaram as posições e fichas dos rivais no Lobby!";
            }
          }
        ]
      });
    }
    if (flags.clock_rift_storm && !resolved.clock_climax_rift) {
      list.push({
        id: "clock_climax_rift",
        icon: "🌌",
        title: "Relógio 6/6: Tempestade do Nexus",
        desc: "A Instabilidade das Fissuras chegou ao ápice — a arena do Lobby está carregada de energia dimensional bruta.",
        choices: [
          {
            id: "channel_storm",
            label: "✨ Canalizar a Tempestade no seu núcleo (+12 PG • +12 Arcanismo)",
            apply: (st) => {
              if (st.fighter) st.fighter.pg = (st.fighter.pg || 50) + 12;
              st.stats.arcanismo = (st.stats.arcanismo || 0) + 12;
              return "Você absorveu o excesso dimensional da Tempestade do Nexus!";
            }
          },
          {
            id: "stabilize_self",
            label: "🛡️ Usar a anomalia para mascarar sua assinatura (-15 Exposição • +10 Vontade)",
            apply: (st) => {
              st.exposure = Math.max(0, (st.exposure || 0) - 15);
              st.stats.vontade = (st.stats.vontade || 0) + 10;
              return "A estática do Nexus ocultou completamente seus rastros no Lobby.";
            }
          }
        ]
      });
    }

    return list;
  }

  function resolveAffair(state, affairId, choiceId) {
    const list = getPendingList(state);
    const affair = list.find((a) => a.id === affairId);
    if (!affair) return { ok: false, msg: "Assunto já resolvido." };
    const ch = affair.choices.find((c) => c.id === choiceId);
    if (!ch) return { ok: false, msg: "Opção inválida." };

    const msg = ch.apply ? ch.apply(state) : "Assunto resolvido.";
    ensureResolvedMap(state)[affairId] = choiceId;
    state.chronicle = state.chronicle || [];
    state.chronicle.push({
      cycle: state.cycle || 0,
      text: `📋 [Assunto Pendente • ${affair.title}] ${msg}`,
      chips: ["Assunto Pendente"]
    });
    try { window.MVLife?.Run?.saveRun?.(state); } catch (_) {}
    return { ok: true, msg };
  }

  function openModal(state, onUpdate) {
    const existing = document.getElementById("mv-pending-affairs-modal");
    if (existing) existing.remove();

    const list = getPendingList(state);
    const modal = document.createElement("div");
    modal.id = "mv-pending-affairs-modal";
    modal.style.cssText = "position:fixed;inset:0;z-index:10060;background:rgba(8,10,18,0.88);display:flex;align-items:center;justify-content:center;padding:16px;";

    const cardsHtml = list.length
      ? list.map((a) => `
          <div style="background:#151c31;border:1px solid rgba(250,204,21,0.35);border-radius:12px;padding:14px;margin-bottom:12px;">
            <div style="font-weight:700;color:#fde68a;font-size:14px;margin-bottom:6px;">${a.icon} ${a.title}</div>
            <p style="font-size:13px;color:#cbd5e1;line-height:1.5;margin:0 0 10px;">${a.desc}</p>
            <div style="display:flex;flex-direction:column;gap:7px;">
              ${a.choices.map((c) => `
                <button type="button" class="btn btn-cyan" data-pa-id="${a.id}" data-pa-ch="${c.id}" style="text-align:left;white-space:normal;line-height:1.35;">${c.label}</button>
              `).join("")}
            </div>
          </div>`).join("")
      : '<p style="color:#94a3b8;font-size:13px;text-align:center;padding:18px 0;">✔ Todos os assuntos pendentes da sua run já foram resolvidos!</p>';

    modal.innerHTML = `
      <div style="max-width:640px;width:100%;max-height:88vh;overflow:auto;background:#0f1629;border:1px solid #3b4a7a;border-radius:14px;padding:20px;color:#f8fafc;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <div>
            <div style="font-size:11px;letter-spacing:.08em;color:#facc15;font-weight:700;">PRÉ-GUERRA DO LOBBY</div>
            <h3 style="margin:2px 0 0;font-family:Orbitron,sans-serif;font-size:16px;">📋 Assuntos Pendentes (${list.length})</h3>
          </div>
          <button type="button" id="btn-close-pa-modal" class="btn" style="padding:6px 12px;">Fechar ✕</button>
        </div>
        ${cardsHtml}
      </div>`;

    document.body.appendChild(modal);
    modal.querySelector("#btn-close-pa-modal")?.addEventListener("click", () => modal.remove());
    modal.addEventListener("click", (ev) => {
      if (ev.target === modal) modal.remove();
      const btn = ev.target.closest("[data-pa-id]");
      if (!btn) return;
      const res = resolveAffair(state, btn.dataset.paId, btn.dataset.paCh);
      window.MVLife?.Epilogue?.showToast?.(res.msg, Boolean(res.ok));
      modal.remove();
      if (typeof onUpdate === "function") onUpdate();
      if (getPendingList(state).length > 0) openModal(state, onUpdate);
    });
  }

  return { getPendingList, resolveAffair, openModal };
})();
