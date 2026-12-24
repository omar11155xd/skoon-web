(() => {
  const navButtons = document.querySelectorAll(".nav-btn");
  const views = document.querySelectorAll(".view");
  const goButtons = document.querySelectorAll("[data-go]");
  const toastEl = document.getElementById("toast");

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("show");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => toastEl.classList.remove("show"), 2600);
  }

  function navigate(targetId) {
    views.forEach((v) => v.classList.toggle("active", v.id === targetId));
    navButtons.forEach((b) => b.classList.toggle("active", b.dataset.target === targetId));
    if (window.location.hash !== "#" + targetId) {
      window.location.hash = targetId;
    }
  }

  navButtons.forEach((btn) => btn.addEventListener("click", () => navigate(btn.dataset.target)));
  goButtons.forEach((btn) => btn.addEventListener("click", () => navigate(btn.dataset.go)));
  window.addEventListener("hashchange", () => {
    const hash = window.location.hash.replace("#", "") || "home";
    if (document.getElementById(hash)) navigate(hash);
  });

  // --- Tic-Tac-Toe (X/O) ---
  const xoBoardEl = document.getElementById("xo-board");
  const xoStatusEl = document.getElementById("xo-status");
  const xoResetBtn = document.getElementById("xo-reset");
  const winPatterns = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ];
  let xoBoard = Array(9).fill("");
  let xoTurn = "X";
  let xoGameOver = false;

  function checkWinner() {
    for (const [a, b, c] of winPatterns) {
      if (xoBoard[a] && xoBoard[a] === xoBoard[b] && xoBoard[a] === xoBoard[c]) {
        return xoBoard[a];
      }
    }
    return xoBoard.includes("") ? null : "draw";
  }

  function renderXo() {
    xoBoardEl.innerHTML = "";
    xoBoard.forEach((val, idx) => {
      const cell = document.createElement("button");
      cell.className = "xo-cell";
      cell.type = "button";
      cell.textContent = val;
      cell.disabled = Boolean(val) || xoGameOver;
      cell.addEventListener("click", () => {
        if (xoBoard[idx] || xoGameOver) return;
        xoBoard[idx] = xoTurn;
        const result = checkWinner();
        if (result === "draw") {
          xoStatusEl.textContent = "تعادل!";
          xoGameOver = true;
        } else if (result) {
          xoStatusEl.textContent = "الفائز: " + result;
          xoGameOver = true;
        } else {
          xoTurn = xoTurn === "X" ? "O" : "X";
          xoStatusEl.textContent = "دور اللاعب: " + xoTurn;
        }
        renderXo();
      });
      xoBoardEl.appendChild(cell);
    });
  }

  xoResetBtn.addEventListener("click", () => {
    xoBoard = Array(9).fill("");
    xoTurn = "X";
    xoGameOver = false;
    xoStatusEl.textContent = "دور اللاعب: X";
    renderXo();
  });
  renderXo();

  // --- Reaction Time Game ---
  const reactionBox = document.getElementById("reaction-box");
  const reactionStatus = document.getElementById("reaction-status");
  const reactionBestEl = document.getElementById("reaction-best");
  let reactionState = "idle"; // idle | waiting | ready
  let reactionTimer = null;
  let startTime = 0;
  let bestTime = null;

  reactionBox.addEventListener("click", () => {
    if (reactionState === "idle") {
      reactionState = "waiting";
      reactionBox.className = "reaction-box waiting";
      reactionBox.textContent = "انتظر اللون الأخضر...";
      reactionStatus.textContent = "لا تضغط الآن.";
      const delay = 1200 + Math.random() * 2500;
      reactionTimer = setTimeout(() => {
        reactionState = "ready";
        startTime = performance.now();
        reactionBox.className = "reaction-box ready";
        reactionBox.textContent = "اضغط الآن!";
      }, delay);
    } else if (reactionState === "waiting") {
      clearTimeout(reactionTimer);
      reactionState = "idle";
      reactionBox.className = "reaction-box";
      reactionBox.textContent = "مبكر جدًا! حاول مجددًا";
      reactionStatus.textContent = "اضغط للبدء من جديد.";
    } else if (reactionState === "ready") {
      const elapsed = Math.round(performance.now() - startTime);
      reactionState = "idle";
      reactionBox.className = "reaction-box";
      reactionBox.textContent = "النتيجة: " + elapsed + " مللي ثانية";
      reactionStatus.textContent = "اضغط للعب جولة أخرى.";
      if (bestTime === null || elapsed < bestTime) {
        bestTime = elapsed;
        reactionBestEl.textContent = String(bestTime);
      }
    }
  });

  // --- Room / Link Sync via BroadcastChannel (ready for WebSocket upgrade) ---
  const statusPill = document.getElementById("connection-status");
  const playerNameInput = document.getElementById("player-name");
  const roomCodeInput = document.getElementById("room-code");
  const chatLog = document.getElementById("chat-log");
  const chatInput = document.getElementById("chat-input");

  let activeRoom = null;
  let channel = null;

  function appendLog(sender, text) {
    const item = document.createElement("div");
    item.className = "chat-item";
    item.textContent = sender + ": " + text;
    chatLog.appendChild(item);
    chatLog.scrollTop = chatLog.scrollHeight;
  }

  function connectRoom(code) {
    if (channel) channel.close();
    activeRoom = code.trim().toUpperCase();
    if (!activeRoom) {
      showToast("يرجى إدخال رمز الغرفة.");
      return;
    }
    const name = playerNameInput.value.trim() || "مستخدم";
    channel = "BroadcastChannel" in window ? new BroadcastChannel("skoon-live-" + activeRoom) : null;
    if (channel) {
      channel.onmessage = (event) => {
        const data = event.data || {};
        if (data.type === "message") {
          appendLog(data.sender || "ضيف", data.text || "");
        }
      };
      channel.postMessage({ type: "message", sender: "النظام", text: name + " انضم إلى الغرفة." });
    }
    statusPill.textContent = "متصل: " + activeRoom;
    statusPill.classList.add("connected");
    appendLog("النظام", "تم الربط بالغرفة " + activeRoom + " (" + name + ").");
    showToast("تم الاتصال بالغرفة " + activeRoom);
  }

  document.getElementById("create-room").addEventListener("click", () => {
    const generated = "SKOON-" + Math.floor(100 + Math.random() * 900);
    roomCodeInput.value = generated;
    connectRoom(generated);
  });

  document.getElementById("join-room").addEventListener("click", () => {
    connectRoom(roomCodeInput.value);
  });

  document.getElementById("leave-room").addEventListener("click", () => {
    if (channel) {
      channel.close();
      channel = null;
    }
    activeRoom = null;
    statusPill.textContent = "غير متصل بغرفة";
    statusPill.classList.remove("connected");
    appendLog("النظام", "تمت مغادرة الغرفة.");
    showToast("تم فصل الاتصال.");
  });

  document.getElementById("send-msg").addEventListener("click", () => {
    const text = chatInput.value.trim();
    if (!text) return;
    if (!activeRoom) {
      showToast("انضم إلى غرفة أولًا.");
      return;
    }
    const sender = playerNameInput.value.trim() || "أنت";
    appendLog(sender, text);
    if (channel) {
      channel.postMessage({ type: "message", sender, text });
    }
    chatInput.value = "";
  });

  // Load initial hash route
  const initialHash = window.location.hash.replace("#", "");
  if (initialHash && document.getElementById(initialHash)) {
    navigate(initialHash);
  }
})();
