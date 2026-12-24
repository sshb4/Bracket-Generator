async function postJson(url, body) {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {}),
    });
    return { ok: res.ok, data: await res.json() };
  } catch (_err) {
    return { ok: false, data: { error: "Something went wrong. Check your connection and try again." } };
  }
}

function nextPowerOfTwo(n) {
  let size = 1;
  while (size < n) size *= 2;
  return size;
}

function parseTeamsFromTextarea(text) {
  return text
    .split("\n")
    .map((v) => v.trim())
    .filter(Boolean);
}

function setupByePreparation() {
  const form = document.getElementById("create-bracket-form");
  if (!form) return;

  const teamsInput = document.getElementById("teams-input");
  const prepareBtn = document.getElementById("prepare-byes");
  const summary = document.getElementById("bye-summary");
  const gateMessage = document.getElementById("bye-gate-message");
  const list = document.getElementById("bye-selector");
  const generateBtn = document.getElementById("generate-bracket");

  function getRequiredByes(teams) {
    if (teams.length < 2) return 0;
    const size = nextPowerOfTwo(teams.length);
    return size - teams.length;
  }

  function setGate(canGenerate, message, state = "warning") {
    if (generateBtn) generateBtn.disabled = !canGenerate;
    if (!gateMessage) return;
    gateMessage.textContent = message;
    gateMessage.dataset.state = state;
  }

  function evaluateGate() {
    const teams = parseTeamsFromTextarea(teamsInput.value);
    const requiredByes = getRequiredByes(teams);
    const preparedFor = list.dataset.preparedFor || "";
    const currentKey = teams.join("|");
    const checked = list.querySelectorAll("input[type='checkbox']:checked").length;

    if (teams.length < 2) {
      setGate(true, "Add at least two teams to generate a bracket.", "warning");
      return;
    }

    if (requiredByes === 0) {
      setGate(true, "No BYEs needed for this team count.", "ok");
      return;
    }

    if (preparedFor !== currentKey) {
      setGate(false, `This bracket needs ${requiredByes} BYE(s). Click Prepare BYEs first.`, "warning");
      return;
    }

    if (checked !== requiredByes) {
      setGate(false, `Select exactly ${requiredByes} BYE team(s) before generating.`, "warning");
      return;
    }

    setGate(true, "BYE selections complete. You can generate the bracket.", "ok");
  }

  function updateSummaryAndLimit(requiredByes) {
    const checked = list.querySelectorAll("input[type='checkbox']:checked").length;
    summary.textContent =
      requiredByes > 0
        ? `Bracket needs ${requiredByes} BYEs. Selected ${checked}/${requiredByes}.`
        : "No BYEs needed for this team count.";

    const checkboxes = Array.from(list.querySelectorAll("input[type='checkbox']"));
    checkboxes.forEach((cb) => {
      if (!cb.checked) cb.disabled = checked >= requiredByes && requiredByes > 0;
    });

    evaluateGate();
  }

  prepareBtn.addEventListener("click", () => {
    const teams = parseTeamsFromTextarea(teamsInput.value);

    if (teams.length < 2) {
      summary.textContent = "Add at least two teams first.";
      list.innerHTML = "";
      return;
    }

    const size = nextPowerOfTwo(teams.length);
    const requiredByes = size - teams.length;
    list.dataset.preparedFor = teams.join("|");

    list.innerHTML = "";
    if (requiredByes > 0) {
      teams.forEach((team) => {
        const row = document.createElement("label");
        row.className = "bye-item";
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.name = "bye_teams";
        checkbox.value = team;
        const name = document.createElement("span");
        name.textContent = team;
        row.append(checkbox, name);
        list.appendChild(row);
      });
    }

    updateSummaryAndLimit(requiredByes);
    list.onchange = () => updateSummaryAndLimit(requiredByes);
  });

  teamsInput.addEventListener("input", () => {
    evaluateGate();
  });

  form.addEventListener("submit", (event) => {
    evaluateGate();
    if (generateBtn && generateBtn.disabled) {
      event.preventDefault();
      setFeedback("Select required BYEs before generating the bracket.", "error");
    }
  });

  evaluateGate();
}

function setFeedback(message, state = "info") {
  const actionFeedback = document.getElementById("action-feedback");
  if (!actionFeedback) return;
  actionFeedback.innerHTML = "";
  actionFeedback.textContent = message;
  actionFeedback.dataset.state = state;
}

function setFeedbackWithUndo(message, onUndo) {
  const actionFeedback = document.getElementById("action-feedback");
  if (!actionFeedback) return;

  actionFeedback.innerHTML = "";
  const text = document.createElement("span");
  text.textContent = message;
  actionFeedback.appendChild(text);

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "feedback-inline-btn";
  btn.textContent = "Undo";
  btn.addEventListener("click", onUndo);
  actionFeedback.appendChild(btn);

  actionFeedback.dataset.state = "success";
}

function setupBoardDragPan(roundsBoard) {
  if (!roundsBoard || roundsBoard.dataset.dragPan === "1") return;
  roundsBoard.dataset.dragPan = "1";

  let isDown = false;
  let startX = 0;
  let startScrollLeft = 0;
  let moved = false;

  roundsBoard.addEventListener("mousedown", (event) => {
    moved = false;
    const target = event.target;
    if (target.closest("button, a, input, select, textarea, label")) return;

    isDown = true;
    startX = event.pageX;
    startScrollLeft = roundsBoard.scrollLeft;
    roundsBoard.classList.add("dragging");
  });

  window.addEventListener("mouseup", () => {
    isDown = false;
    roundsBoard.classList.remove("dragging");
  });

  roundsBoard.addEventListener("mouseleave", () => {
    isDown = false;
    roundsBoard.classList.remove("dragging");
  });

  roundsBoard.addEventListener("mousemove", (event) => {
    if (!isDown) return;
    const walk = event.pageX - startX;
    if (Math.abs(walk) > 2) moved = true;
    roundsBoard.scrollLeft = startScrollLeft - walk;
  });

  roundsBoard.addEventListener(
    "click",
    (event) => {
      if (!moved) return;
      event.preventDefault();
      event.stopPropagation();
      moved = false;
    },
    true
  );
}

function setupBoardZoomControls(roundsBoard, onAfterZoom) {
  if (!roundsBoard || roundsBoard.dataset.zoomReady === "1") return;
  roundsBoard.dataset.zoomReady = "1";

  const zoomInBtn = document.getElementById("zoom-in");
  const zoomOutBtn = document.getElementById("zoom-out");
  if (!zoomInBtn || !zoomOutBtn) return;

  const minZoom = 0.75;
  const maxZoom = 1.35;
  const step = 0.05;
  let zoomLevel = 1;

  function applyZoom(nextZoom) {
    zoomLevel = Math.max(minZoom, Math.min(maxZoom, nextZoom));
    roundsBoard.style.setProperty("--board-zoom", String(zoomLevel));
    if (typeof onAfterZoom === "function") {
      onAfterZoom();
    }
  }

  zoomInBtn.addEventListener("click", () => applyZoom(zoomLevel + step));
  zoomOutBtn.addEventListener("click", () => applyZoom(zoomLevel - step));

  roundsBoard.addEventListener("wheel", (event) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    if (event.deltaY < 0) {
      applyZoom(zoomLevel + step);
    } else if (event.deltaY > 0) {
      applyZoom(zoomLevel - step);
    }
  }, { passive: false });
}

function drawConnectors(roundsBoard) {
  const existing = roundsBoard.querySelector(".connector-layer");
  if (existing) existing.remove();

  const cols = Array.from(roundsBoard.querySelectorAll(".round-column"));
  if (cols.length < 2) return;

  const width = roundsBoard.scrollWidth;
  const height = roundsBoard.scrollHeight;
  const boardRect = roundsBoard.getBoundingClientRect();

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.classList.add("connector-layer");
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.style.width = `${width}px`;
  svg.style.height = `${height}px`;

  for (let roundIndex = 0; roundIndex < cols.length - 1; roundIndex += 1) {
    const currentMatches = Array.from(cols[roundIndex].querySelectorAll(".match"));
    const nextMatches = Array.from(cols[roundIndex + 1].querySelectorAll(".match"));

    currentMatches.forEach((matchEl, matchIndex) => {
      const nextMatch = nextMatches[Math.floor(matchIndex / 2)];
      if (!nextMatch) return;

      const fromRect = matchEl.getBoundingClientRect();
      const toRect = nextMatch.getBoundingClientRect();

      const fromX = fromRect.right - boardRect.left + roundsBoard.scrollLeft;
      const fromY = fromRect.top - boardRect.top + roundsBoard.scrollTop + fromRect.height / 2;
      const toX = toRect.left - boardRect.left + roundsBoard.scrollLeft;
      const toY = toRect.top - boardRect.top + roundsBoard.scrollTop + toRect.height / 2;
      const midX = fromX + (toX - fromX) / 2;

      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", `M ${fromX} ${fromY} L ${midX} ${fromY} L ${midX} ${toY} L ${toX} ${toY}`);
      svg.appendChild(path);
    });
  }

  roundsBoard.prepend(svg);
}

function renderRounds(roundsBoard, rounds, standings) {
  // Keep the original buttons mounted, including between pointerdown and click.
  roundsBoard.querySelectorAll(".round-column").forEach((col, r) => {
    col.querySelectorAll(".match").forEach((element, m) => {
      const match = rounds[r][m];
      const standing = standings[`${r}:${m}`] || {};
      element.querySelectorAll(".vote-btn").forEach((button, i) => {
        const team = i === 0 ? match.team1 : match.team2;
        button.textContent = team || "TBD";
        button.dataset.team = team || "";
        button.disabled = !team || team === "BYE";
        button.classList.toggle("winner", !!team && team === match.winner);
        button.classList.toggle("my-vote", !!team && team === standing.my_vote);
      });
      element.querySelector(".standing").textContent =
        `${standing.team1_votes || 0} - ${standing.team2_votes || 0}`;
    });
  });

  drawConnectors(roundsBoard);
}

function syncChampion(champion) {
  const championBanner = document.getElementById("champion-banner");
  const championName = document.getElementById("champion-name");
  if (!championBanner || !championName) return;

  if (champion) {
    championBanner.classList.remove("hidden");
    championName.textContent = champion;
  } else {
    championBanner.classList.add("hidden");
    championName.textContent = "";
  }
}

function setupGuestList() {
  const list = document.getElementById("guest-list");
  if (!list) return;
  let keys;
  try { keys = Object.keys(sessionStorage); } catch { return; }
  for (const key of keys.filter(k => k.startsWith("solo:"))) {
    const saved = JSON.parse(sessionStorage.getItem(key));
    const form = document.createElement("form");
    form.method = "post";
    form.action = document.getElementById("create-bracket-form").action;
    form.addEventListener("formdata", ({ formData }) => {
      for (const [field, value] of Object.entries(saved)) {
        for (const item of [value].flat()) formData.append(field, item);
      }
    });
    const open = document.createElement("button");
    open.className = "ghost";
    open.textContent = `Resume ${saved.name}`;
    form.append(open);
    list.append(form);
  }
}

function setupBracketInteractions() {
  const board = document.getElementById("rounds-board");
  if (!board) return;

  const bracketId = board.dataset.bracketId;
  let rounds = JSON.parse(board.dataset.rounds || "[]");
  let standings = JSON.parse(board.dataset.standings || "{}");


  const resetBtn = document.getElementById("reset-bracket");
  const resetModal = document.getElementById("reset-modal");
  const cancelResetBtn = document.getElementById("cancel-reset");
  const confirmResetBtn = document.getElementById("confirm-reset");

  // A solo guest can finish a bracket even if the server loses the session.
  const solo = board.dataset.solo;
  const guestKey = solo || board.dataset.guestKey;
  if (solo) {
    try {
      sessionStorage.setItem(`solo:${solo}`, JSON.stringify({
        solo_id: solo, name: board.dataset.name, seeding_mode: board.dataset.seeding,
        teams: JSON.parse(board.dataset.teams).join("\n"),
        bye_teams: JSON.parse(board.dataset.byes),
      }));
    } catch {
      setFeedback("Tab storage unavailable. Keep this page open while playing.", "info");
    }
  }
  const draftKey = `bracket-draft:${guestKey}`;
  let pending = Promise.resolve();
  let localOnly = false;

  function refresh() {
    renderRounds(board, rounds, standings);
    syncChampion(rounds.at(-1)[0].winner);
  }

  function applyGuestPicks() {
    rounds.forEach((matches, r) => matches.forEach((match, m) => {
      if (r > 0) {
        match.team1 = rounds[r - 1][2 * m].winner;
        match.team2 = rounds[r - 1][2 * m + 1].winner;
      }
      const { team1, team2 } = match;
      const key = `${r}:${m}`;
      const pick = standings[key]?.my_vote;
      standings[key] = {
        my_vote: pick,
        team1_votes: Number(!!pick && pick === team1),
        team2_votes: Number(!!pick && pick === team2),
      };
      match.winner = null;
      if (team1 && team2) {
        if (team1 === "BYE") match.winner = team2;
        else if (team2 === "BYE") match.winner = team1;
        else if (pick === team1 || pick === team2) match.winner = pick;
      }
    }));
    refresh();
  }

  function showLocalNotice() {
    localOnly = true;
    const notice = document.getElementById("guest-notice");
    if (notice) notice.hidden = false;
    const share = document.getElementById("copy-share");
    if (share) share.disabled = true;
  }

  function change(action, payload, message, undo = null) {
    const feedback = () => undo ? setFeedbackWithUndo(message, undo) : setFeedback(message, "success");
    if (guestKey) {
      if (action === "reset") standings = {};
      else standings[`${payload.round_index}:${payload.match_index}`].my_vote = payload.team;
      applyGuestPicks();
      feedback();
      try { sessionStorage.setItem(draftKey, JSON.stringify(standings)); } catch {}
    }

    if (solo) return;

    // Send edits in click order. Late responses must never roll back a newer guest pick.
    const request = pending.then(async () => {
      if (localOnly) return;
      const { ok, data } = await postJson(`/api/brackets/${bracketId}/${action}`, payload);
      if (guestKey) {
        if (!ok) showLocalNotice();
        else if (pending === request) {
          try { sessionStorage.removeItem(draftKey); } catch {}
        }
        return;
      }
      if (!ok) {
        setFeedback(data.error || "Could not save changes.", "error");
        return;
      }
      rounds = data.rounds;
      standings = data.standings;
      refresh();
      feedback();
    });
    pending = request;
  }

  board.addEventListener("click", (event) => {
    const btn = event.target.closest(".vote-btn");
    if (!btn || btn.disabled) return;
    const team = btn.dataset.team;
    const round_index = Number(btn.closest(".round-column").dataset.roundIndex);
    const match_index = Number(btn.closest(".match").dataset.matchIndex);
    const previous = standings[`${round_index}:${match_index}`]?.my_vote || null;
    const position = { round_index, match_index };
    change("vote", { ...position, team }, `Picked ${team}.`, () => {
      change("vote", { ...position, team: previous }, "Last vote undone.");
    });
  });

  if (guestKey) {
    let draft;
    try { draft = JSON.parse(sessionStorage.getItem(draftKey)); } catch {}
    if (draft) {
      standings = draft;
      applyGuestPicks();
      if (!solo) showLocalNotice();
    }
  }

  // A filled share should include every pick made before copying.
  board.waitForVotes = () => pending;

  if (resetBtn && resetModal && cancelResetBtn && confirmResetBtn) {
    resetBtn.addEventListener("click", () => {
      resetModal.showModal();
    });

    cancelResetBtn.addEventListener("click", () => {
      resetModal.close();
    });

    confirmResetBtn.addEventListener("click", async () => {
      resetModal.close();
      change("reset", {}, "All votes cleared.");
    });
  }

  renderRounds(board, rounds, standings);
  setupBoardDragPan(board);
  setupBoardZoomControls(board, () => {
    drawConnectors(board);
  });
  // Web fonts change match heights, so redraw the lines once they load.
  document.fonts?.ready.then(() => drawConnectors(board));
  window.addEventListener("resize", () => {
    drawConnectors(board);
  });
}

function setupShareButton() {
  const buttons = Array.from(document.querySelectorAll("#copy-share, .copy-share-btn"));
  if (buttons.length === 0) return;

  buttons.forEach((btn) => {
    if (!btn.dataset.defaultLabel) btn.dataset.defaultLabel = btn.textContent;
  });

  buttons.forEach((btn) => {
    btn.addEventListener("click", async () => {
      const bracketId = btn.dataset.bracketId;
      await document.getElementById("rounds-board")?.waitForVotes?.();
      if (btn.disabled) return;
      const modeSelect = document.getElementById("share-mode");
      const mode = modeSelect ? modeSelect.value : "filled";

      const { ok, data } = await postJson(`/api/brackets/${bracketId}/share`, { mode });

      if (!ok) {
        setFeedback(data.error || "Unable to create share link.", "error");
        return;
      }

      try {
        await navigator.clipboard.writeText(data.share_url);
        btn.textContent = "Link Copied";
        setFeedback("Share link copied.", "success");
        window.setTimeout(() => {
          btn.textContent = btn.dataset.defaultLabel || "Copy Share Link";
        }, 1600);
      } catch (_err) {
        prompt("Copy this share URL:", data.share_url);
      }
    });
  });
}

function setupInviteButton() {
  const inviteBtn = document.getElementById("send-invite");
  const inviteEmail = document.getElementById("invite-email");
  if (!inviteBtn || !inviteEmail) return;

  inviteBtn.addEventListener("click", async () => {
    const email = inviteEmail.value.trim();
    if (!email) {
      setFeedback("Enter an email to invite.", "error");
      return;
    }

    const bracketId = inviteBtn.dataset.bracketId;
    const { ok, data } = await postJson(`/api/brackets/${bracketId}/invite`, { email });

    if (!ok) {
      setFeedback(data.error || "Could not send invite.", "error");
      return;
    }

    inviteEmail.value = "";
    if (data.email_sent) {
      setFeedback("Invite sent via email.", "success");
    } else {
      setFeedback(`Invite created, but the email couldn't be sent. Send them this link: ${data.invite_url}`, "info");
    }
  });
}

setupGuestList();
setupByePreparation();
setupBracketInteractions();
setupShareButton();
setupInviteButton();
