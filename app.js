const ROLE_DISTRIBUTION = {
    5: { liberali: 3, fascisti: 1, mussolini: 1 },
    6: { liberali: 4, fascisti: 1, mussolini: 1 },
    7: { liberali: 4, fascisti: 2, mussolini: 1 },
    8: { liberali: 5, fascisti: 2, mussolini: 1 }
};

const LIBERAL_LAWS = [
    "Riforma Scolastica",
    "Stampa Libera",
    "Diritto di Sciopero",
    "Riforma Agraria",
    "Stato di Diritto",
    "Legge Ditondo",
    "Autonomie Locali"
];

const FASCIST_LAWS = [
    "Ordine Pubblico",
    "Autarchia Totale",
    "Censura di Stato",
    "Milizia Nazionale",
    "Tribunale Speciale",
    "Adunata Obbligatoria",
    "Carta del Lavoro",
    "OVRA e Controllo",
    "Dopolavoro di Stato",
    "Poteri Straordinari"
];

const state = {
    playerCount: 5,
    playerNames: ["Luca", "Elena", "Marco", "Sofia", "Giulio"],
    players: [],
    revealIndex: 0,
    roleRevealed: false,
    presidentIndex: 0,
    chancellorIndex: null,
    deck: [],
    discardPile: [],
    enactedLiberal: [],
    enactedFascist: [],
    chaosCounter: 0,
    drawnThree: [],
    passedTwo: [],
    selectedCardIdx: null,
    activePower: null, // peek | kill | inspect
    powerInfo: null,
    winner: null,
    phase: "setup" // setup | role_pass | night_phase | election | president | chancellor_pass | chancellor | power | game_over
};

function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function buildDeck() {
    const lib = LIBERAL_LAWS.map((title, idx) => ({
        id: `lib-${idx}`,
        spriteClass: `lib-${idx}`,
        faction: "liberal",
        title
    }));
    const fasc = FASCIST_LAWS.map((title, idx) => ({
        id: `fasc-${idx}`,
        spriteClass: `fasc-${idx}`,
        faction: "fascist",
        title
    }));
    return shuffle([...lib, ...fasc]);
}

function drawFromDeck(count) {
    const drawn = [];
    for (let i = 0; i < count; i++) {
        if (state.deck.length === 0) {
            if (state.discardPile.length === 0) break;
            state.deck = shuffle(state.discardPile);
            state.discardPile = [];
        }
        drawn.push(state.deck.pop());
    }
    return drawn;
}

function setPlayerCount(count) {
    const defaults = ["Luca", "Elena", "Marco", "Sofia", "Giulio", "Anna", "Clara", "Matteo"];
    state.playerCount = count;
    state.playerNames = Array.from({ length: count }, (_, i) => state.playerNames[i] || defaults[i]);
    render();
}

function updatePlayerName(idx, val) {
    state.playerNames[idx] = val;
}

function startGame() {
    const dist = ROLE_DISTRIBUTION[state.playerCount];
    const roles = shuffle([
        ...Array(dist.liberali).fill("Liberale"),
        ...Array(dist.fascisti).fill("Fascista"),
        ...Array(dist.mussolini).fill("Mussolini")
    ]);

    state.players = state.playerNames.slice(0, state.playerCount).map((name, i) => ({
        id: i + 1,
        name: (name || "").trim() || `Giocatore ${i + 1}`,
        role: roles[i],
        alive: true
    }));

    state.deck = buildDeck();
    state.discardPile = [];
    state.enactedLiberal = [];
    state.enactedFascist = [];
    state.chaosCounter = 0;
    state.revealIndex = 0;
    state.roleRevealed = false;
    state.presidentIndex = 0;
    state.chancellorIndex = null;
    state.activePower = null;
    state.powerInfo = null;
    state.winner = null;
    state.phase = "role_pass";
    render();
}

function toggleRevealRole(show) {
    state.roleRevealed = show;
    render();
}

function nextRoleReveal() {
    state.roleRevealed = false;
    if (state.revealIndex + 1 < state.players.length) {
        state.revealIndex += 1;
    } else {
        state.phase = "night_phase";
    }
    render();
}

function finishNightPhase() {
    state.phase = "election";
    render();
}

function approveGovernment() {
    const select = document.getElementById("chancellor-select");
    const cancIdx = select ? Number(select.value) : null;
    if (cancIdx === null || Number.isNaN(cancIdx)) return;

    state.chancellorIndex = cancIdx;
    const candidate = state.players[cancIdx];

    if (state.enactedFascist.length >= 3 && candidate.role === "Mussolini") {
        state.winner = `Fascisti! Mussolini (${candidate.name}) è stato eletto Cancelliere dopo 3 leggi fasciste.`;
        state.phase = "game_over";
        render();
        return;
    }

    state.drawnThree = drawFromDeck(3);
    state.selectedCardIdx = null;
    state.phase = "president";
    render();
}

function failGovernment() {
    state.chaosCounter += 1;
    if (state.chaosCounter >= 3) {
        const [autoCard] = drawFromDeck(1);
        state.chaosCounter = 0;
        if (autoCard) {
            enactLawCard(autoCard, true);
            if (state.phase === "game_over") {
                render();
                return;
            }
        }
    }
    advancePresident();
}

function confirmPresidentDiscard() {
    if (state.selectedCardIdx === null) return;
    const discarded = state.drawnThree.splice(state.selectedCardIdx, 1)[0];
    if (discarded) state.discardPile.push(discarded);
    state.passedTwo = [...state.drawnThree];
    state.drawnThree = [];
    state.selectedCardIdx = null;
    state.phase = "chancellor_pass";
    render();
}

function openChancellorTurn() {
    state.selectedCardIdx = null;
    state.phase = "chancellor";
    render();
}

function confirmChancellorEnact() {
    if (state.selectedCardIdx === null) return;
    const chosen = state.passedTwo[state.selectedCardIdx];
    const discarded = state.passedTwo[state.selectedCardIdx === 0 ? 1 : 0];
    state.passedTwo = [];
    state.selectedCardIdx = null;
    if (discarded) state.discardPile.push(discarded);

    if (chosen) {
        enactLawCard(chosen, false);
    }
    render();
}

function enactLawCard(card, fromChaos) {
    state.chaosCounter = 0;
    if (card.faction === "liberal") {
        state.enactedLiberal.push(card);
        if (state.enactedLiberal.length >= 5) {
            state.winner = "Liberali! Promulgate 5 Leggi Liberali.";
            state.phase = "game_over";
            return;
        }
        if (!fromChaos) advancePresident();
    } else {
        state.enactedFascist.push(card);
        const count = state.enactedFascist.length;
        if (count >= 6) {
            state.winner = "Fascisti! Promulgate 6 Leggi Fasciste.";
            state.phase = "game_over";
            return;
        }
        if (!fromChaos && (count === 3 || count === 4 || count === 5)) {
            state.activePower = count === 3 ? "peek" : count === 4 ? "kill" : "inspect";
            state.powerInfo = null;
            state.phase = "power";
            return;
        }
        if (!fromChaos) advancePresident();
    }
}

function usePresidentPower(targetIdx) {
    if (state.activePower === "peek") {
        const topThree = state.deck.slice(-3).reverse();
        state.powerInfo = topThree.length
            ? `Le prossime ${topThree.length} carte nel mazzo sono: ${topThree
                .map((c) => `${c.title} (${c.faction === "liberal" ? "Liberale" : "Fascista"})`)
                .join(" • ")}`
            : "Il mazzo è vuoto.";
        render();
        return;
    }

    const target = state.players[targetIdx];
    if (!target) return;

    if (state.activePower === "kill") {
        target.alive = false;
        if (target.role === "Mussolini") {
            state.winner = `Liberali! Mussolini (${target.name}) è stato eliminato.`;
            state.phase = "game_over";
            render();
            return;
        }
        state.powerInfo = `${target.name} è stato eliminato dal gioco (non era Mussolini).`;
        render();
    } else if (state.activePower === "inspect") {
        const team = target.role === "Liberale" ? "LIBERALE" : "FASCISTA";
        state.powerInfo = `La tessera di ${target.name} appartiene alla fazione: ${team}.`;
        render();
    }
}

function finishPowerAndNextTurn() {
    state.activePower = null;
    state.powerInfo = null;
    advancePresident();
}

function advancePresident() {
    const total = state.players.length;
    let next = (state.presidentIndex + 1) % total;
    let guard = 0;
    while (!state.players[next].alive && guard < total) {
        next = (next + 1) % total;
        guard++;
    }
    state.presidentIndex = next;
    state.chancellorIndex = null;
    state.phase = "election";
    render();
}

function renderBoardVisual() {
    const libSlots = [
        "slot-lib-1", "slot-lib-2", "slot-lib-3", "slot-lib-4", "slot-victory-liberal"
    ];
    const fascSlots = [
        "slot-fas-1", "slot-fas-2", "slot-power-peek",
        "slot-power-kill", "slot-power-investigate", "slot-victory-fascist"
    ];

    const track = (slots, enacted, faction) =>
        slots.map((slot, i) => {
            const card = enacted[i];
            return card
                ? `<div class="slot filled ${faction}"><img src="assets/cards/${card.id}.jpg" alt="${card.title}" title="${card.title}"></div>`
                : `<div class="slot ${faction}"><img src="assets/ui/${slot}.jpg" alt="Casella ${i + 1}"></div>`;
        }).join("");

    const chaos = [1, 2, 3]
        .map((n) => `<span class="chaos-dot ${state.chaosCounter >= n ? "on" : ""}">${n}</span>`)
        .join("");

    return `
    <div class="board-wrapper">
      <div class="board-track liberal-track">
        <div class="track-label">Piano Liberale <small>${state.enactedLiberal.length}/5</small></div>
        <div class="track-slots cols-5">${track(libSlots, state.enactedLiberal, "liberal")}</div>
      </div>
      <div class="board-track fascist-track">
        <div class="track-label">Piano Fascista <small>${state.enactedFascist.length}/6</small></div>
        <div class="track-slots cols-6">${track(fascSlots, state.enactedFascist, "fascist")}</div>
      </div>
      <div class="board-info">
        <div class="chaos-track"><span>Governi falliti</span>${chaos}</div>
        <div class="deck-info">
          <span>Mazzo: <b>${state.deck.length}</b></span>
          <span>Scarti: <b>${state.discardPile.length}</b></span>
        </div>
      </div>
    </div>
  `;
}

const PHASE_LABELS = {
    election: "Elezione del governo",
    president: "Il Presidente sceglie",
    chancellor_pass: "Passaggio segreto",
    chancellor: "Il Cancelliere promulga",
    power: "Potere presidenziale",
    game_over: "Fine partita"
};

function renderTopbar() {
    return `
    <header class="topbar">
      <div class="brand"><span class="b-lib">Liberali</span><i>vs</i><span class="b-fasc">Fascisti</span></div>
      <span class="phase-label">${PHASE_LABELS[state.phase] || ""}</span>
    </header>
    <div class="roster">
      ${state.players.map((p, i) => `
        <div class="p-chip ${i === state.presidentIndex ? "is-pres" : ""} ${i === state.chancellorIndex ? "is-canc" : ""} ${p.alive ? "" : "dead"}">
          <span class="av">${p.name.charAt(0).toUpperCase()}</span>
          <span>${p.name}${i === state.presidentIndex ? "<small>Presidente</small>" : i === state.chancellorIndex ? "<small>Cancelliere</small>" : ""}</span>
        </div>`).join("")}
    </div>`;
}

function render() {
    const app = document.getElementById("app");
    if (!app) return;

    if (state.phase === "setup") {
        const dist = ROLE_DISTRIBUTION[state.playerCount];
        app.innerHTML = `
      <section class="panel screen-animate">
        <div class="hero"><h1><span class="h-lib">Piano Liberale</span><span class="h-vs">contro</span><span class="h-fasc">Piano Fascista</span></h1>
        <p class="subtitle">Un solo dispositivo, da passare di mano in mano. Scegli quanti siete e inserisci i nomi.</p></div>

        <div class="count-selector">
          ${[5, 6, 7, 8]
                .map(
                    (n) => `
              <button type="button" class="count-btn ${state.playerCount === n ? "active" : ""}" data-count="${n}">
                ${n}
              </button>
            `
                )
                .join("")}
        </div>

        <div class="role-pill">
          Partita a <strong>${state.playerCount} giocatori</strong>:
          ${dist.liberali} liberali, ${dist.fascisti} fascist${dist.fascisti > 1 ? "i" : "a"} e Mussolini.
          <br />
          Il mazzo ha 7 leggi liberali (inclusa la Legge Ditondo) e 10 leggi fasciste.
        </div>

        <div class="names-grid">
          ${state.playerNames
                .map(
                    (name, i) => `
              <label class="name-field">
                <span>Giocatore ${i + 1}${i === 0 ? " (presidente iniziale)" : ""}</span>
                <input type="text" data-name-idx="${i}" value="${name}" />
              </label>
            `
                )
                .join("")}
        </div>

        <div class="center-actions">
          <button type="button" id="btn-start" class="btn-primary">Inizia la partita</button>
        </div>
      </section>
    `;
        bindEvents();
        return;
    }

    if (state.phase === "role_pass") {
        const player = state.players[state.revealIndex];
        const roleClass = player.role.toLowerCase();
        const fascists = state.players.filter((p) => p.role === "Fascista" || p.role === "Mussolini");

        let allyText = "";
        if (player.role === "Fascista") {
            allyText = `I tuoi alleati fascisti sono: ${fascists
                .filter((p) => p.id !== player.id)
                .map((p) => `${p.name} (${p.role})`)
                .join(", ")}.`;
        } else if (player.role === "Mussolini" && state.players.length <= 6) {
            allyText = `In partite da 5-6 giocatori conosci il tuo complice: ${fascists
                .filter((p) => p.id !== player.id)
                .map((p) => p.name)
                .join(", ")}.`;
        } else if (player.role === "Mussolini") {
            allyText = "In partite da 7-8 giocatori non conosci chi sono i Fascisti.";
        }

        app.innerHTML = `
      <section class="panel screen-animate">
        <div class="pass-box">
          <div class="pass-tag">Ruoli segreti (${state.revealIndex + 1}/${state.players.length})</div>
          <h2>Passa il dispositivo a</h2>
          <div class="pass-player-name">${player.name}</div>
          <p class="subtitle">Assicurati che nessun altro stia guardando lo schermo.</p>

          <div class="secret-role-wrapper">
            <div class="role-card-frame">
              <img class="role-card-img" src="assets/roles/role-${roleClass}.jpg" alt="Ruolo: ${player.role}">
              ${!state.roleRevealed
                ? `<div class="role-card-cover">
                      <h3>Tessera segreta</h3>
                      <p style="color:#f5eedc; margin-top:10px;">Tocca "Mostra il mio ruolo" per scoprire chi sei</p>
                    </div>`
                : ""
            }
            </div>

            ${state.roleRevealed && allyText ? `<div class="ally-note">${allyText}</div>` : ""}

            <div class="center-actions">
              ${!state.roleRevealed
                ? `<button type="button" id="btn-show-role" class="btn-primary">Mostra il mio ruolo</button>`
                : `<button type="button" id="btn-next-role" class="btn-secondary">Ho memorizzato • Nascondi e passa</button>`
            }
            </div>
          </div>
        </div>
      </section>
    `;
        bindEvents();
        return;
    }

    if (state.phase === "night_phase") {
        const isSmall = state.players.length <= 6;
        app.innerHTML = `
      <section class="panel screen-animate">
        <div class="pass-box">
          <div class="pass-tag">Fase notturna</div>
          <h2>Tutti chiudono gli occhi</h2>
          <p class="subtitle" style="max-width:600px; margin:16px auto;">
            ${isSmall
                ? "Fascisti e Mussolini aprono gli occhi, si guardano in silenzio e poi li richiudono."
                : "I Fascisti aprono gli occhi per riconoscersi. Mussolini tiene gli occhi chiusi e alza il pollice."
            }
          </p>
          <div class="center-actions">
            <button type="button" id="btn-finish-night" class="btn-primary">Tutti hanno riaperto gli occhi • Inizia</button>
          </div>
        </div>
      </section>
    `;
        bindEvents();
        return;
    }

    const president = state.players[state.presidentIndex];
    const chancellor =
        state.chancellorIndex !== null ? state.players[state.chancellorIndex] : null;

    app.innerHTML = `
    ${renderTopbar()}
    ${renderBoardVisual()}
    <section class="panel screen-animate">
      ${renderActivePhase(president, chancellor)}
    </section>
  `;
    bindEvents();
}

function renderActivePhase(president, chancellor) {
    if (state.phase === "election") {
        const candidates = state.players
            .map((p, idx) => ({ p, idx }))
            .filter(({ p, idx }) => p.alive && idx !== state.presidentIndex);

        return `
      <div class="pass-tag">Fase 1: elezione del governo</div>
      <h2>Presidente di turno: ${president.name}</h2>
      <p class="subtitle">
        Il Presidente nomina un Cancelliere. Tutti i giocatori vivi votano ad alta voce SÌ o NO.
      </p>
      <div class="gov-box">
        <label>
          Candidato Cancelliere:
          <select id="chancellor-select">
            ${candidates
                .map(({ p, idx }) => `<option value="${idx}">${p.name}</option>`)
                .join("")}
          </select>
        </label>
        <div class="center-actions">
          <button type="button" id="btn-gov-yes" class="btn-primary">Maggioranza sì: insedia il governo</button>
          <button type="button" id="btn-gov-no" class="btn-danger">Voto no: governo fallito (${state.chaosCounter}/3)</button>
        </div>
      </div>
    `;
    }

    if (state.phase === "president") {
        return `
      <div class="pass-tag">Passa il dispositivo a ${president.name}</div>
      <h2>Il tuo turno: Sei il Presidente</h2>
      <p class="subtitle">
        Hai pescato 3 carte dal mazzo (${state.deck.length} rimaste). Seleziona <strong>1 carta da scartare</strong>: le altre 2 passeranno a ${chancellor.name}.
      </p>
      <div class="cards-row">
        ${state.drawnThree
                .map(
                    (card, i) => `
            <div class="law-card-visual ${card.faction} ${state.selectedCardIdx === i ? "selected" : ""}" data-pick-card="${i}">
              <img class="law-sprite-img" src="assets/cards/${card.id}.jpg" alt="${card.title}">
              <div class="law-card-footer">${state.selectedCardIdx === i ? "✖ SCARTA QUESTA" : "Tocca per scegliere"}</div>
            </div>
          `
                )
                .join("")}
      </div>
      <div class="center-actions">
        <button type="button" id="btn-pres-confirm" class="btn-primary" ${state.selectedCardIdx === null ? "disabled" : ""
            }>Scarta e passa 2 leggi a ${chancellor.name}</button>
      </div>
    `;
    }

    if (state.phase === "chancellor_pass") {
        return `
      <div class="pass-box">
        <div class="pass-tag">Passaggio segreto</div>
        <h2>Passa il dispositivo a</h2>
        <div class="pass-player-name">${chancellor.name}</div>
        <p class="subtitle">Il Presidente ha scartato 1 legge e ti ha passato 2 carte.</p>
        <div class="center-actions">
          <button type="button" id="btn-open-canc" class="btn-primary">Sono ${chancellor.name} • Vedi le 2 leggi</button>
        </div>
      </div>
    `;
    }

    if (state.phase === "chancellor") {
        return `
      <div class="pass-tag">Passa il dispositivo a ${chancellor.name}</div>
      <h2>Scegli quale legge promulgare</h2>
      <p class="subtitle">Seleziona la carta da piazzare sul tabellone (l'altra verrà scartata).</p>
      <div class="cards-row">
        ${state.passedTwo
                .map(
                    (card, i) => `
            <div class="law-card-visual ${card.faction} ${state.selectedCardIdx === i ? "selected" : ""}" data-pick-card="${i}">
              <img class="law-sprite-img" src="assets/cards/${card.id}.jpg" alt="${card.title}">
              <div class="law-card-footer">${state.selectedCardIdx === i ? "✔ PROMULGA QUESTA" : "Tocca per scegliere"}</div>
            </div>
          `
                )
                .join("")}
      </div>
      <div class="center-actions">
        <button type="button" id="btn-canc-confirm" class="btn-primary" ${state.selectedCardIdx === null ? "disabled" : ""
            }>Promulga Legge sul Tabellone</button>
      </div>
    `;
    }

    if (state.phase === "power") {
        const targets = state.players
            .map((p, idx) => ({ p, idx }))
            .filter(({ p, idx }) => p.alive && idx !== state.presidentIndex);

        const titles = {
            peek: "Potere Presidenziale: Sbircia Mazzo",
            kill: "Potere Presidenziale: Elimina Giocatore",
            inspect: "Potere Presidenziale: Guarda Ruolo"
        };

        return `
      <div class="power-banner">
        <h2 style="color:#fff;">${titles[state.activePower]}</h2>
        <p style="color:#f5eedc; margin:10px 0;">
          Solo il Presidente <strong>${president.name}</strong> deve guardare lo schermo.
        </p>

        ${state.powerInfo
                ? `<div class="role-pill" style="color:#1e1912; margin-top:14px;"><strong>${state.powerInfo}</strong></div>
               <div class="center-actions">
                 <button type="button" id="btn-power-done" class="btn-secondary">Prosegui al turno successivo</button>
               </div>`
                : state.activePower === "peek"
                    ? `<div class="center-actions">
                 <button type="button" id="btn-use-peek" class="btn-primary">Sbircia le prime 3 carte del mazzo</button>
               </div>`
                    : `<div class="center-actions">
                 ${targets
                        .map(
                            ({ p, idx }) =>
                                `<button type="button" class="btn-secondary" data-power-target="${idx}">${p.name}</button>`
                        )
                        .join("")}
               </div>`
            }
      </div>
    `;
    }

    if (state.phase === "game_over") {
        return `
      <div class="pass-box">
        <div class="pass-tag">Partita conclusa</div>
        <h2>Vittoria!</h2>
        <div class="pass-player-name">${state.winner}</div>
        <div class="role-pill">
          <strong>Ruoli della partita:</strong><br />
          ${state.players.map((p) => `${p.name}:${p.role}`).join(" • ")}
        </div>
        <div class="center-actions">
          <button type="button" id="btn-restart" class="btn-primary">Nuova Partita</button>
        </div>
      </div>
    `;
    }

    return "";
}

function bindEvents() {
    document.querySelectorAll("[data-count]").forEach((btn) => {
        btn.addEventListener("click", () => setPlayerCount(Number(btn.dataset.count)));
    });

    document.querySelectorAll("[data-name-idx]").forEach((inp) => {
        inp.addEventListener("input", () => updatePlayerName(Number(inp.dataset.nameIdx), inp.value));
    });

    const startBtn = document.getElementById("btn-start");
    if (startBtn) startBtn.addEventListener("click", startGame);

    const showRoleBtn = document.getElementById("btn-show-role");
    if (showRoleBtn) showRoleBtn.addEventListener("click", () => toggleRevealRole(true));

    const nextRoleBtn = document.getElementById("btn-next-role");
    if (nextRoleBtn) nextRoleBtn.addEventListener("click", nextRoleReveal);

    const finishNightBtn = document.getElementById("btn-finish-night");
    if (finishNightBtn) finishNightBtn.addEventListener("click", finishNightPhase);

    const govYesBtn = document.getElementById("btn-gov-yes");
    if (govYesBtn) govYesBtn.addEventListener("click", approveGovernment);

    const govNoBtn = document.getElementById("btn-gov-no");
    if (govNoBtn) govNoBtn.addEventListener("click", failGovernment);

    document.querySelectorAll("[data-pick-card]").forEach((cardEl) => {
        cardEl.addEventListener("click", () => {
            state.selectedCardIdx = Number(cardEl.dataset.pickCard);
            render();
        });
    });

    const presConfirm = document.getElementById("btn-pres-confirm");
    if (presConfirm) presConfirm.addEventListener("click", confirmPresidentDiscard);

    const openCanc = document.getElementById("btn-open-canc");
    if (openCanc) openCanc.addEventListener("click", openChancellorTurn);

    const cancConfirm = document.getElementById("btn-canc-confirm");
    if (cancConfirm) cancConfirm.addEventListener("click", confirmChancellorEnact);

    const peekBtn = document.getElementById("btn-use-peek");
    if (peekBtn) peekBtn.addEventListener("click", () => usePresidentPower(null));

    document.querySelectorAll("[data-power-target]").forEach((btn) => {
        btn.addEventListener("click", () => usePresidentPower(Number(btn.dataset.powerTarget)));
    });

    const powerDone = document.getElementById("btn-power-done");
    if (powerDone) powerDone.addEventListener("click", finishPowerAndNextTurn);

    const restartBtn = document.getElementById("btn-restart");
    if (restartBtn) restartBtn.addEventListener("click", () => location.reload());
}

document.addEventListener("DOMContentLoaded", render);