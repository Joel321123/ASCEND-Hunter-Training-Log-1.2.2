(function () {
  "use strict";

  const STORAGE_KEY = "rpTrackerLogs.v1"; // mantém compatibilidade com versão anterior
  const STATE_KEY = "rpTrackerState.v1";
  const NAME_KEY = "rpTrackerHunterName.v1";
  const ASCENSION_KEY = "rpTrackerAscensions.v1";
  const LAST_LEVEL_KEY = "rpTrackerLastLevel.v1";
  const MAX_DOTS = 5;
  const TOTAL_DUNGEONS = weeksCountDungeons();

  function weeksCountDungeons() {
    let n = 0;
    TRAINING_DATA.weeks.forEach((w) => (n += w.days.length));
    return n;
  }

  // ---------- áudio sintetizado (sem arquivos externos) ----------
  let audioCtx = null;
  function getAudioCtx() {
    if (!audioCtx) {
      try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch (e) { audioCtx = null; }
    }
    return audioCtx;
  }
  function playTone(freq, startTime, duration, type, gainPeak) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, ctx.currentTime + startTime);
    gain.gain.linearRampToValueAtTime(gainPeak || 0.12, ctx.currentTime + startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + startTime);
    osc.stop(ctx.currentTime + startTime + duration + 0.02);
  }
  function sfxHit() { playTone(220, 0, 0.12, "square", 0.08); }
  function sfxCrit() {
    playTone(660, 0, 0.09, "triangle", 0.14);
    playTone(880, 0.07, 0.11, "triangle", 0.14);
    playTone(1180, 0.15, 0.16, "triangle", 0.12);
  }
  function sfxLevelUp() {
    [523, 659, 784, 1046].forEach((f, i) => playTone(f, i * 0.09, 0.22, "sine", 0.11));
  }
  function sfxAscend() {
    [392, 523, 659, 784, 988, 1318].forEach((f, i) => playTone(f, i * 0.1, 0.3, "sine", 0.1));
  }

  // ---------- toast flutuante ----------
  let toastTimer = null;
  function showToast(html, kind) {
    let el = document.getElementById("rpgToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "rpgToast";
      el.className = "rpg-toast";
      document.body.appendChild(el);
    }
    el.className = "rpg-toast" + (kind ? " " + kind : "");
    el.innerHTML = html;
    // força reflow para reiniciar animação
    void el.offsetWidth;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  const weeks = TRAINING_DATA.weeks;

  // ---------- persisted logs ----------
  function loadLogs() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; }
    catch (e) { return {}; }
  }
  function saveLogs() { localStorage.setItem(STORAGE_KEY, JSON.stringify(logs)); }
  let logs = loadLogs();

  function loadUiState() {
    try { return JSON.parse(localStorage.getItem(STATE_KEY)) || { weekIdx: 0, dayIdx: 0, view: "treino" }; }
    catch (e) { return { weekIdx: 0, dayIdx: 0, view: "treino" }; }
  }
  function saveUiState() { localStorage.setItem(STATE_KEY, JSON.stringify({ weekIdx, dayIdx, view })); }

  let ui = loadUiState();
  let weekIdx = Math.min(ui.weekIdx || 0, weeks.length - 1);
  let dayIdx = Math.min(ui.dayIdx || 0, weeks[weekIdx].days.length - 1);
  let view = ui.view || "treino";
  let lastBossShownFor = null; // evita reabrir o modal de chefe repetidamente sozinho

  function exKey(wi, di, ei) { return wi + "_" + di + "_" + ei; }
  function dayKey(wi, di) { return "day_" + wi + "_" + di; }

  function getExLog(wi, di, ei) {
    const k = exKey(wi, di, ei);
    if (!logs[k]) logs[k] = { sets: {}, obs: "", done: false };
    return logs[k];
  }

  function getHunterName() {
    return localStorage.getItem(NAME_KEY) || "Caçador Anônimo";
  }
  function setHunterName(name) {
    localStorage.setItem(NAME_KEY, name || "Caçador Anônimo");
  }

  function loadAscensions() {
    try { return JSON.parse(localStorage.getItem(ASCENSION_KEY)) || []; }
    catch (e) { return []; }
  }
  function saveAscensions(arr) { localStorage.setItem(ASCENSION_KEY, JSON.stringify(arr)); }

  // maior peso já registrado para um exercício (mesmo dia+índice), em qualquer semana
  // exceto opcionalmente a semana informada em excludeWeek
  function maxWeightForExercise(di, ei, excludeWeek) {
    let max = null;
    weeks.forEach((week, wi) => {
      if (excludeWeek !== null && excludeWeek !== undefined && wi === excludeWeek) return;
      const entry = getExLog(wi, di, ei);
      Object.values(entry.sets).forEach((v) => {
        const num = parseFloat(String(v).replace(",", "."));
        if (!isNaN(num) && (max === null || num > max)) max = num;
      });
    });
    return max;
  }

  // ---------- DOM refs ----------
  const weekStrip = document.getElementById("weekStrip");
  const dayStrip = document.getElementById("dayStrip");
  const mainContent = document.getElementById("mainContent");
  const progressText = document.getElementById("progressText");
  const progressFill = document.getElementById("progressFill");
  const dayFullName = document.getElementById("dayFullName");
  const navTreino = document.getElementById("navTreino");
  const navOverview = document.getElementById("navOverview");
  const navSkills = document.getElementById("navSkills");
  const navChar = document.getElementById("navChar");
  const infoModal = document.getElementById("infoModal");
  const bossModal = document.getElementById("bossModal");
  const bossSheetInner = document.getElementById("bossSheetInner");
  const miniRank = document.getElementById("miniRank");
  const splashScreen = document.getElementById("splashScreen");

  function dismissSplash() {
    splashScreen.classList.add("hidden");
  }
  splashScreen.addEventListener("click", dismissSplash);

  document.getElementById("infoBtn").addEventListener("click", () => infoModal.classList.add("open"));
  document.getElementById("infoClose").addEventListener("click", () => infoModal.classList.remove("open"));
  infoModal.addEventListener("click", (e) => { if (e.target === infoModal) infoModal.classList.remove("open"); });
  document.getElementById("bossClose").addEventListener("click", () => bossModal.classList.remove("open"));
  bossModal.addEventListener("click", (e) => { if (e.target === bossModal) bossModal.classList.remove("open"); });

  navTreino.addEventListener("click", () => { view = "treino"; saveUiState(); render(); });
  navOverview.addEventListener("click", () => { view = "overview"; saveUiState(); render(); });
  navSkills.addEventListener("click", () => { view = "skills"; saveUiState(); render(); });
  navChar.addEventListener("click", () => { view = "char"; saveUiState(); render(); });

  // ---------- helpers de progresso por exercício/dia ----------
  function filledSetsCount(entry, nSets) {
    let count = 0;
    for (let s = 1; s <= nSets; s++) {
      if (entry.sets[s] !== undefined && String(entry.sets[s]).trim() !== "") count++;
    }
    return count;
  }

  function monsterHpPct(entry, nSets) {
    if (entry.done) return 0;
    const filled = filledSetsCount(entry, nSets);
    const pct = nSets ? Math.max(0, 100 - (filled / nSets) * 100) : 100;
    return Math.round(pct);
  }

  function computeDayProgress(wi, di) {
    const day = weeks[wi].days[di];
    let done = 0;
    day.exercises.forEach((ex, ei) => { if (getExLog(wi, di, ei).done) done++; });
    return { done, total: day.exercises.length };
  }

  function isDungeonCleared(wi, di) {
    const { done, total } = computeDayProgress(wi, di);
    return total > 0 && done === total;
  }

  // ---------- XP / nível / stats (derivados 100% dos logs, sem estado extra) ----------
  function computeProgressionTotals() {
    let totalXp = 0;
    let monstersKilled = 0;
    let dungeonsCleared = 0;
    let totalVolumeKg = 0;
    let critHits = 0;
    const statPoints = { FOR: 0, POT: 0, RES: 0, VIG: 0 };
    const lootItems = [];

    weeks.forEach((week, wi) => {
      week.days.forEach((day, di) => {
        let dayMonstersDone = 0;
        day.exercises.forEach((ex, ei) => {
          const entry = getExLog(wi, di, ei);
          const filled = filledSetsCount(entry, ex.sets);
          totalXp += filled * 5;
          const stat = MUSCLE_STAT_MAP[ex.name] || "FOR";
          statPoints[stat] += filled;

          const repsMid = estimateRepsMid(ex.reps);
          let bestThisWeek = null;
          Object.values(entry.sets).forEach((v) => {
            const num = parseFloat(String(v).replace(",", "."));
            if (!isNaN(num)) {
              totalVolumeKg += num * repsMid;
              if (bestThisWeek === null || num > bestThisWeek) bestThisWeek = num;
            }
          });
          if (bestThisWeek !== null) {
            const prevMax = maxWeightForExercise(di, ei, wi);
            if (prevMax !== null && bestThisWeek > prevMax) {
              critHits++;
              totalXp += 15;
            }
          }

          if (entry.done) {
            totalXp += 25;
            monstersKilled++;
            dayMonstersDone++;
            lootItems.push(lootForKey(exKey(wi, di, ei), false));
          }
        });
        if (day.exercises.length > 0 && dayMonstersDone === day.exercises.length) {
          totalXp += 100;
          dungeonsCleared++;
          lootItems.push(lootForKey(dayKey(wi, di), true));
        }
      });
    });

    const ascensions = loadAscensions();
    const powerLevel = Math.round(totalVolumeKg / 25); // "poder de ataque" escalado

    return {
      totalXp, monstersKilled, dungeonsCleared, statPoints, lootItems,
      totalVolumeKg, powerLevel, critHits, ascensions,
    };
  }


  function aggregateLoot(lootItems) {
    const map = {};
    lootItems.forEach((it) => {
      const key = it.tier + "::" + it.name;
      if (!map[key]) map[key] = { ...it, count: 0 };
      map[key].count++;
    });
    return Object.values(map).sort((a, b) => {
      const order = { epic: 0, rare: 1, common: 2 };
      return order[a.tier] - order[b.tier] || b.count - a.count;
    });
  }

  function effectiveRank(totals, lvlInfo) {
    const bonus = totals.ascensions.length * 3;
    return rankFromLevel(lvlInfo.level + bonus);
  }

  function checkLevelUp(totals, lvlInfo) {
    const stored = parseInt(localStorage.getItem(LAST_LEVEL_KEY) || "0", 10);
    if (stored === 0) {
      localStorage.setItem(LAST_LEVEL_KEY, String(lvlInfo.level));
      return;
    }
    if (lvlInfo.level > stored) {
      localStorage.setItem(LAST_LEVEL_KEY, String(lvlInfo.level));
      sfxLevelUp();
      showToast('<b>⭐ LEVEL UP!</b><br/>Você alcançou o nível ' + lvlInfo.level, "levelup");
    }
  }

  function performAscension() {
    const totals = computeProgressionTotals();
    const lvlInfo = levelFromXp(totals.totalXp);
    const ok = window.confirm(
      "Ascender reinicia o portal (todas as semanas voltam a ficar em branco) e registra sua Ascensão nº " +
      (totals.ascensions.length + 1) +
      " permanentemente, com um bônus de rank fixo daqui pra frente.\n\nSeu histórico de nível e itens continua guardado. Quer ascender agora?"
    );
    if (!ok) return;
    const ascensions = loadAscensions();
    ascensions.push({
      date: new Date().toISOString(),
      level: lvlInfo.level,
      totalXp: totals.totalXp,
      monstersKilled: totals.monstersKilled,
      dungeonsCleared: totals.dungeonsCleared,
    });
    saveAscensions(ascensions);
    logs = {};
    saveLogs();
    localStorage.setItem(LAST_LEVEL_KEY, "1");
    weekIdx = 0;
    dayIdx = 0;
    view = "char";
    saveUiState();
    sfxAscend();
    showToast('<b>🌌 ASCENSÃO!</b><br/>Ascensão nº ' + ascensions.length + " registrada. Portal reiniciado.", "ascend");
    render();
  }

  // ---------- rir dots ----------
  function rirDots(rirStr) {
    const nums = rirStr.split("-").map(Number);
    const avg = nums.length > 1 ? (nums[0] + nums[1]) / 2 : nums[0];
    const filled = Math.max(0, MAX_DOTS - Math.round(avg));
    let html = "";
    for (let i = 0; i < MAX_DOTS; i++) html += '<span class="rir-dot' + (i < filled ? " filled" : "") + '"></span>';
    return html;
  }

  function rankBadge(rank, extraClass) {
    const color = RANK_COLOR[rank] || RANK_COLOR.E;
    return '<span class="rank-badge ' + (extraClass || "") + '" style="--rank-color:' + color + '">' + rank + "</span>";
  }

  // ---------- render: tiras de navegação ----------
  function renderWeekStrip() {
    weekStrip.innerHTML = "";
    weeks.forEach((w, wi) => {
      const btn = document.createElement("button");
      btn.className = "week-pill" + (wi === weekIdx ? " active" : "") + (w.deload ? " deload" : "");
      btn.textContent = "S" + (wi + 1);
      btn.addEventListener("click", () => {
        weekIdx = wi;
        dayIdx = Math.min(dayIdx, weeks[weekIdx].days.length - 1);
        saveUiState();
        render();
      });
      weekStrip.appendChild(btn);
    });
  }

  function renderDayStrip() {
    dayStrip.innerHTML = "";
    const week = weeks[weekIdx];
    week.days.forEach((d, di) => {
      const btn = document.createElement("button");
      btn.className = "day-tab" + (di === dayIdx ? " active" : "");
      btn.textContent = d.short;
      btn.addEventListener("click", () => {
        dayIdx = di;
        saveUiState();
        render();
      });
      dayStrip.appendChild(btn);
    });
  }

  // ---------- render: DUNGEON (treino) ----------
  function renderTreinoView() {
    const week = weeks[weekIdx];
    const day = week.days[dayIdx];
    const dungeon = DUNGEON_MAP[day.name] || { gate: day.name, gateRank: "D", boss: "Chefe Desconhecido", bossIcon: "👹", bossRank: "D" };

    dayFullName.textContent = dungeon.gate + (week.deload ? " · DESAFIO ENFRAQUECIDO (deload)" : "");

    mainContent.innerHTML = "";

    const gateHeader = document.createElement("div");
    gateHeader.className = "gate-header";
    gateHeader.innerHTML =
      '<div class="gate-header-top">' +
        '<div class="gate-name">' + dungeon.gate + "</div>" +
        rankBadge(dungeon.gateRank, "gate-rank") +
      "</div>" +
      '<div class="gate-sub">' + day.exercises.length + " monstros guardam esta dungeon</div>";
    mainContent.appendChild(gateHeader);

    if (week.deload) {
      const banner = document.createElement("div");
      banner.className = "deload-banner";
      banner.textContent = "⚠ Portal instável (deload) — monstros enfraquecidos, volume reduzido. Recupere para o próximo ciclo.";
      mainContent.appendChild(banner);
    }

    day.exercises.forEach((ex, ei) => {
      const entry = getExLog(weekIdx, dayIdx, ei);
      const flavor = MONSTER_MAP[ex.name] || { monster: ex.name, rank: "D", icon: "👾" };
      const hpPct = monsterHpPct(entry, ex.sets);
      const defeated = entry.done;

      const card = document.createElement("div");
      card.className = "ex-card monster-card" + (defeated ? " done" : "");

      const top = document.createElement("div");
      top.className = "ex-top";

      const nameWrap = document.createElement("div");
      nameWrap.className = "monster-name-wrap";
      nameWrap.innerHTML =
        '<span class="monster-icon">' + flavor.icon + "</span>" +
        '<div>' +
          '<div class="ex-name">' + flavor.monster + (defeated ? " <span class=\"defeated-tag\">DERROTADO</span>" : "") + "</div>" +
          '<div class="monster-real-name">' + ex.name + "</div>" +
        "</div>";
      top.appendChild(nameWrap);
      top.insertAdjacentHTML("beforeend", rankBadge(flavor.rank));

      const check = document.createElement("button");
      check.className = "done-check" + (defeated ? " checked" : "");
      check.textContent = "✓";
      check.setAttribute("aria-label", "Confirmar abate do monstro");
      check.addEventListener("click", () => {
        entry.done = !entry.done;
        saveLogs();
        if (entry.done) sfxHit();
        render();
      });
      top.appendChild(check);
      card.appendChild(top);

      const hpWrap = document.createElement("div");
      hpWrap.className = "hp-wrap";
      hpWrap.innerHTML =
        '<div class="hp-label"><span>HP</span><span>' + (defeated ? "0" : hpPct) + "%</span></div>" +
        '<div class="hp-track"><div class="hp-fill' + (defeated ? " zero" : "") + '" style="width:' + (defeated ? 0 : hpPct) + '%"></div></div>';
      card.appendChild(hpWrap);

      const meta = document.createElement("div");
      meta.className = "ex-meta";
      meta.innerHTML =
        '<span class="meta-item">Séries <b>' + ex.sets + "</b></span>" +
        '<span class="meta-item">Reps <b>' + ex.reps + "</b></span>" +
        '<span class="meta-item">RIR <b>' + ex.rir + "</b>" + rirDots(ex.rir) + "</span>";
      card.appendChild(meta);

      const setsRow = document.createElement("div");
      setsRow.className = "sets-row";
      for (let s = 1; s <= ex.sets; s++) {
        const wrap = document.createElement("div");
        wrap.className = "set-input-wrap";
        const lbl = document.createElement("div");
        lbl.className = "set-label";
        lbl.textContent = "Golpe " + s;
        const input = document.createElement("input");
        input.className = "set-input";
        input.type = "number";
        input.inputMode = "decimal";
        input.placeholder = "kg";
        input.value = entry.sets[s] || "";
        input.addEventListener("input", (e) => {
          entry.sets[s] = e.target.value;
          saveLogs();
          updateHpAndProgressOnly();
        });
        input.addEventListener("change", (e) => {
          const num = parseFloat(String(e.target.value).replace(",", "."));
          if (isNaN(num)) return;
          const prevMax = maxWeightForExercise(dayIdx, ei, weekIdx);
          if (prevMax !== null && num > prevMax) {
            sfxCrit();
            input.closest(".ex-card").classList.add("crit-flash");
            setTimeout(() => input.closest(".ex-card") && input.closest(".ex-card").classList.remove("crit-flash"), 750);
            showToast('<b>🎯 CRÍTICO! Novo recorde</b><br/>' + flavor.monster + ": " + formatKg(num) + " kg (antes: " + formatKg(prevMax) + " kg)", "crit");
            render();
          }
        });
        wrap.appendChild(lbl);
        wrap.appendChild(input);
        setsRow.appendChild(wrap);
      }
      card.appendChild(setsRow);

      const obsWrap = document.createElement("div");
      obsWrap.className = "obs-wrap";
      const obsInput = document.createElement("textarea");
      obsInput.className = "obs-input";
      obsInput.rows = 1;
      obsInput.placeholder = "Obs. (sensação, dor, técnica...)";
      obsInput.value = entry.obs || "";
      obsInput.addEventListener("input", (e) => {
        entry.obs = e.target.value;
        saveLogs();
      });
      obsWrap.appendChild(obsInput);
      card.appendChild(obsWrap);

      mainContent.appendChild(card);
    });

    // ---- chefe da dungeon ----
    const cleared = isDungeonCleared(weekIdx, dayIdx);
    const bossCard = document.createElement("div");
    bossCard.className = "boss-card" + (cleared ? " defeated" : " locked");
    bossCard.innerHTML =
      '<div class="boss-card-top">' +
        '<span class="boss-icon">' + dungeon.bossIcon + "</span>" +
        '<div>' +
          '<div class="boss-name">' + dungeon.boss + "</div>" +
          '<div class="boss-hint">' + (cleared ? "Chefe derrotado — dungeon limpa" : "Derrote todos os monstros para desafiar") + "</div>" +
        "</div>" +
      "</div>" +
      rankBadge(dungeon.bossRank, "boss-rank");
    if (cleared) {
      bossCard.addEventListener("click", () => showBossSummary(weekIdx, dayIdx, dungeon));
    }
    mainContent.appendChild(bossCard);

    updateProgressBar();

    if (cleared && lastBossShownFor !== dayKey(weekIdx, dayIdx) + "_auto") {
      // não abre automaticamente sozinho para não interromper o usuário digitando;
      // só habilita o card clicável (comportamento acima).
    }
  }

  function showBossSummary(wi, di, dungeon) {
    const loot = lootForKey(dayKey(wi, di), true);
    const totals = computeProgressionTotals();
    bossSheetInner.innerHTML =
      '<div class="boss-summary">' +
        '<div class="boss-summary-icon">' + dungeon.bossIcon + "</div>" +
        '<div class="boss-summary-title">' + dungeon.boss + " derrotado!</div>" +
        '<div class="boss-summary-sub">Dungeon "' + dungeon.gate + '" limpa</div>' +
        '<div class="boss-summary-rewards">' +
          '<div class="reward-line"><span>+100 XP</span><span>bônus de dungeon</span></div>' +
          '<div class="reward-line loot-line ' + loot.tier + '"><span>' + loot.icon + " " + loot.name + "</span><span>" + loot.tier.toUpperCase() + "</span></div>" +
        "</div>" +
        '<div class="boss-summary-lvl">Nível atual: ' + levelFromXp(totals.totalXp).level + " · Rank " + rankFromLevel(levelFromXp(totals.totalXp).level) + "</div>" +
      "</div>";
    bossModal.classList.add("open");
  }

  function updateProgressBar() {
    const { done, total } = computeDayProgress(weekIdx, dayIdx);
    progressText.textContent = done + "/" + total;
    progressFill.style.width = total ? (done / total) * 100 + "%" : "0%";
  }

  // atualização leve (sem re-render completo) enquanto o usuário digita peso, pra não perder foco do input
  function updateHpAndProgressOnly() {
    const day = weeks[weekIdx].days[dayIdx];
    const cards = mainContent.querySelectorAll(".monster-card");
    day.exercises.forEach((ex, ei) => {
      const entry = getExLog(weekIdx, dayIdx, ei);
      const hpPct = monsterHpPct(entry, ex.sets);
      const card = cards[ei];
      if (!card) return;
      const fill = card.querySelector(".hp-fill");
      const label = card.querySelector(".hp-label span:last-child");
      if (fill) fill.style.width = (entry.done ? 0 : hpPct) + "%";
      if (label) label.textContent = (entry.done ? 0 : hpPct) + "%";
    });
    updateProgressBar();
    updateMiniRank();
  }

  // ---------- render: MAPA (overview) ----------
  function renderOverviewView() {
    dayFullName.textContent = "Mapa de portais da semana";
    mainContent.innerHTML = "";

    weeks.forEach((week, wi) => {
      const block = document.createElement("div");
      block.className = "overview-week";

      const h3 = document.createElement("h3");
      h3.textContent = week.label + (week.deload ? " · portal instável" : "");
      block.appendChild(h3);

      const grid = document.createElement("div");
      grid.className = "overview-days";

      week.days.forEach((day, di) => {
        const { done, total } = computeDayProgress(wi, di);
        const dungeon = DUNGEON_MAP[day.name];
        const cell = document.createElement("div");
        cell.className = "ov-day";
        cell.addEventListener("click", () => {
          weekIdx = wi; dayIdx = di; view = "treino"; saveUiState(); render();
        });

        const label = document.createElement("div");
        label.className = "ov-day-label";
        label.textContent = day.short.split(" · ")[0];
        cell.appendChild(label);

        const ring = document.createElement("div");
        let ringClass = "ov-ring";
        if (total > 0 && done === total) ringClass += " complete";
        else if (done > 0) ringClass += " partial";
        ring.className = ringClass;
        ring.textContent = done + "/" + total;
        cell.appendChild(ring);

        const gateLabel = document.createElement("div");
        gateLabel.className = "ov-gate-rank";
        gateLabel.innerHTML = rankBadge(dungeon ? dungeon.gateRank : "D", "small");
        cell.appendChild(gateLabel);

        grid.appendChild(cell);
      });

      block.appendChild(grid);
      mainContent.appendChild(block);
    });

    progressText.textContent = "";
    progressFill.style.width = "0%";
  }

  // ---------- render: CAÇADOR (personagem) ----------
  // ---------- render: TALENTOS (árvore de habilidades cosmética) ----------
  function renderSkillsView() {
    dayFullName.textContent = "Árvore de talentos";
    mainContent.innerHTML = "";

    const totals = computeProgressionTotals();
    const lvlInfo = levelFromXp(totals.totalXp);

    const wrap = document.createElement("div");
    wrap.className = "skills-view";

    const intro = document.createElement("div");
    intro.className = "gate-sub";
    intro.style.marginBottom = "16px";
    intro.textContent = "Talentos são cosméticos — mostram sua jornada, sem alterar o plano de treino.";
    wrap.appendChild(intro);

    const branchOrder = ["FOR", "POT", "RES", "VIG", "GERAL"];
    branchOrder.forEach((branchKey) => {
      const skills = SKILL_TREE[branchKey];
      const branchBlock = document.createElement("div");
      branchBlock.className = "skill-branch";

      const title = document.createElement("div");
      title.className = "skill-branch-title";
      if (branchKey === "GERAL") {
        title.innerHTML = '<span class="branch-icon">🌌</span><span>Marcos do caçador</span>';
      } else {
        const info = STAT_INFO[branchKey];
        title.innerHTML = '<span class="branch-icon">' + info.icon + "</span><span>" + info.label + "</span>";
      }
      branchBlock.appendChild(title);

      const grid = document.createElement("div");
      grid.className = "skill-grid";
      skills.forEach((skill) => {
        const currentValue = branchKey === "GERAL" ? lvlInfo.level : totals.statPoints[branchKey];
        const unlocked = currentValue >= skill.threshold;
        const node = document.createElement("div");
        node.className = "skill-node" + (unlocked ? " unlocked" : "");
        node.innerHTML =
          '<div class="skill-node-icon">' + skill.icon + "</div>" +
          '<div class="skill-node-name">' + skill.name + "</div>" +
          '<div class="skill-node-req">' + (branchKey === "GERAL" ? "Nível " + skill.threshold : skill.threshold + " pts") + "</div>" +
          (unlocked ? "" : '<div class="skill-node-lock">🔒</div>');
        node.title = skill.desc;
        grid.appendChild(node);
      });
      branchBlock.appendChild(grid);
      wrap.appendChild(branchBlock);
    });

    mainContent.appendChild(wrap);

    progressText.textContent = "";
    progressFill.style.width = "0%";
  }

  function renderCharView() {
    dayFullName.textContent = "Ficha do caçador";
    mainContent.innerHTML = "";

    const totals = computeProgressionTotals();
    const lvlInfo = levelFromXp(totals.totalXp);
    const rank = effectiveRank(totals, lvlInfo);
    const loot = aggregateLoot(totals.lootItems);
    const hunterName = getHunterName();
    const ascensionCount = totals.ascensions.length;
    const canAscend = totals.dungeonsCleared >= TOTAL_DUNGEONS;
    const stars = ascensionCount > 0 ? "✦".repeat(Math.min(ascensionCount, 5)) + (ascensionCount > 5 ? " +" + (ascensionCount - 5) : "") : "";

    const sheet = document.createElement("div");
    sheet.className = "char-sheet";

    sheet.innerHTML =
      '<div class="char-top">' +
        '<div class="char-avatar" style="--rank-color:' + RANK_COLOR[rank] + '">' + rank + "</div>" +
        '<div class="char-top-info">' +
          '<input class="hunter-name-input" id="hunterNameInput" value="' + hunterName.replace(/"/g, "&quot;") + '" maxlength="24" />' +
          '<div class="char-level">Nível ' + lvlInfo.level + " · Rank " + rank + (stars ? ' <span class="ascend-stars">' + stars + "</span>" : "") + "</div>" +
        "</div>" +
      "</div>" +
      '<div class="xp-wrap">' +
        '<div class="xp-label"><span>XP</span><span>' + lvlInfo.xpIntoLevel + " / " + lvlInfo.xpForThisLevel + "</span></div>" +
        '<div class="xp-track"><div class="xp-fill" style="width:' + Math.round((lvlInfo.xpIntoLevel / lvlInfo.xpForThisLevel) * 100) + '%"></div></div>' +
      "</div>" +
      '<div class="power-banner">' +
        '<div class="power-main"><span class="power-icon">⚔️</span><div>' +
          '<div class="power-value">' + formatKg(totals.powerLevel) + "</div>" +
          '<div class="power-label">Poder de Ataque</div>' +
        "</div></div>" +
        '<div class="power-side">' +
          '<div>' + formatKg(totals.totalVolumeKg) + " kg movidos</div>" +
          '<div>🎯 ' + totals.critHits + " recordes pessoais</div>" +
        "</div>" +
      "</div>" +
      '<div class="char-stats-grid">' +
        Object.keys(STAT_INFO).map((k) => statCardHtml(k, totals.statPoints[k])).join("") +
      "</div>" +
      '<div class="char-counters">' +
        counterHtml("🗡️", totals.monstersKilled, "Monstros derrotados") +
        counterHtml("🏆", totals.dungeonsCleared, "Dungeons limpas") +
        counterHtml("🎒", totals.lootItems.length, "Itens coletados") +
      "</div>" +
      ascensionSectionHtml(ascensionCount, canAscend, totals.dungeonsCleared) +
      '<h3 class="inv-title">Inventário</h3>' +
      '<div class="inventory-grid">' +
        (loot.length ? loot.map(lootCardHtml).join("") : '<div class="hint-empty">Nenhum item ainda — derrote seu primeiro monstro na aba Dungeon.</div>') +
      "</div>";

    mainContent.appendChild(sheet);

    document.getElementById("hunterNameInput").addEventListener("change", (e) => {
      setHunterName(e.target.value.trim());
    });

    const ascendBtn = document.getElementById("ascendBtn");
    if (ascendBtn) ascendBtn.addEventListener("click", performAscension);

    progressText.textContent = "";
    progressFill.style.width = "0%";

    checkLevelUp(totals, lvlInfo);
  }

  function ascensionSectionHtml(count, canAscend, cleared) {
    return (
      '<div class="ascend-card ' + (canAscend ? "ready" : "") + '">' +
        '<div class="ascend-top">' +
          '<span class="ascend-icon">🌌</span>' +
          '<div>' +
            '<div class="ascend-title">Ascensão</div>' +
            '<div class="ascend-sub">Ascensões registradas: ' + count + "</div>" +
          "</div>" +
        "</div>" +
        (canAscend
          ? '<button class="ascend-btn" id="ascendBtn">Ascender agora ✦</button>'
          : '<div class="ascend-progress">Limpe todas as dungeons do mesociclo (' + cleared + "/" + TOTAL_DUNGEONS + ') para desbloquear a Ascensão — um reinício de portal com bônus de rank permanente.</div>') +
      "</div>"
    );
  }

  function statCardHtml(key, points) {
    const info = STAT_INFO[key];
    const pct = Math.min(100, points * 4); // barra visual, satura em ~25 pontos
    return (
      '<div class="stat-card">' +
        '<div class="stat-top"><span class="stat-icon">' + info.icon + "</span><span class=\"stat-label\">" + info.label + "</span></div>" +
        '<div class="stat-track"><div class="stat-fill" style="width:' + pct + '%"></div></div>' +
        '<div class="stat-points">' + points + " pts</div>" +
      "</div>"
    );
  }

  function counterHtml(icon, value, label) {
    return (
      '<div class="counter-item">' +
        '<div class="counter-icon">' + icon + "</div>" +
        '<div class="counter-value">' + value + "</div>" +
        '<div class="counter-label">' + label + "</div>" +
      "</div>"
    );
  }

  function lootCardHtml(item) {
    return (
      '<div class="loot-card ' + item.tier + '">' +
        '<div class="loot-icon">' + item.icon + "</div>" +
        '<div class="loot-name">' + item.name + "</div>" +
        '<div class="loot-meta"><span class="loot-tier">' + item.tier + '</span><span class="loot-count">x' + item.count + "</span></div>" +
      "</div>"
    );
  }

  function updateMiniRank() {
    const totals = computeProgressionTotals();
    const lvlInfo = levelFromXp(totals.totalXp);
    const rank = effectiveRank(totals, lvlInfo);
    miniRank.textContent = rank;
    miniRank.style.setProperty("--rank-color", RANK_COLOR[rank]);
    checkLevelUp(totals, lvlInfo);
  }

  // ---------- master render ----------
  function render() {
    renderWeekStrip();
    renderDayStrip();
    navTreino.classList.toggle("active", view === "treino");
    navOverview.classList.toggle("active", view === "overview");
    navSkills.classList.toggle("active", view === "skills");
    navChar.classList.toggle("active", view === "char");

    const showTopNav = view === "treino";
    weekStrip.style.display = showTopNav ? "flex" : "none";
    dayStrip.style.display = showTopNav ? "flex" : "none";
    document.querySelector(".progress-wrap").style.display = view === "treino" ? "block" : "none";

    if (view === "treino") renderTreinoView();
    else if (view === "overview") renderOverviewView();
    else if (view === "skills") renderSkillsView();
    else renderCharView();

    updateMiniRank();
  }

  render();

  // ---------- service worker ----------
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }
})();
