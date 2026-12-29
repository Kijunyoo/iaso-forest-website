(function () {
  "use strict";

  if (window.__BUPHYUN_CHAT_MOUNTED__) {
    return;
  }
  window.__BUPHYUN_CHAT_MOUNTED__ = true;

  var scriptEl = document.currentScript;
  var apiBase =
    (scriptEl && scriptEl.getAttribute("data-api-base")) ||
    window.BUPHYUN_CHAT_API_BASE ||
    "http://100.126.135.40:18800";
  apiBase = apiBase.replace(/\/+$/, "");

  var RECOMMENDED_CHIPS = [
    "요금제가 어떻게 되나요?",
    "무료와 유료 AI 차이는?",
    "어쏘 월급제 vs 배분제?"
  ];

  var root = document.createElement("div");
  root.className = "bh-chat-root";

  var fab = document.createElement("button");
  fab.type = "button";
  fab.className = "bh-chat-fab";
  fab.setAttribute("aria-expanded", "false");
  fab.setAttribute("aria-label", "궁금한 점 물어보기");

  var iconSpan = document.createElement("span");
  iconSpan.className = "bh-chat-fab-icon";
  iconSpan.innerHTML =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
    '<path d="M12 3C6.48 3 2 6.58 2 11c0 2.74 1.74 5.15 4.38 6.58l-.92 3.35c-.09.32.27.58.55.39l3.92-2.61c.67.1 1.36.15 2.07.15 5.52 0 10-3.58 10-8s-4.48-8-10-8z"/>' +
    "</svg>";

  var fabLabel = document.createElement("span");
  fabLabel.textContent = "궁금한 점 물어보기";
  fab.appendChild(iconSpan);
  fab.appendChild(fabLabel);

  var panel = document.createElement("section");
  panel.className = "bh-chat-panel";
  panel.setAttribute("aria-label", "법현 서비스 안내 대화창");
  panel.hidden = true;

  var header = document.createElement("div");
  header.className = "bh-chat-header";

  var titleBox = document.createElement("div");
  titleBox.className = "bh-chat-header-title";
  var titleStrong = document.createElement("strong");
  titleStrong.textContent = "법현 안내 대화창";
  var titleSub = document.createElement("span");
  titleSub.textContent = "기획서 근거 + 일반 용어 안내";
  titleBox.appendChild(titleStrong);
  titleBox.appendChild(titleSub);

  var closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "bh-chat-close";
  closeBtn.setAttribute("aria-label", "대화창 닫기");
  closeBtn.textContent = "X";

  header.appendChild(titleBox);
  header.appendChild(closeBtn);

  var chipsWrap = document.createElement("div");
  chipsWrap.className = "bh-chat-chips";
  RECOMMENDED_CHIPS.forEach(function (q) {
    var chip = document.createElement("button");
    chip.type = "button";
    chip.className = "bh-chat-chip";
    chip.textContent = q;
    chip.addEventListener("click", function () {
      sendQuestion(q);
    });
    chipsWrap.appendChild(chip);
  });

  var body = document.createElement("div");
  body.className = "bh-chat-body";

  var form = document.createElement("form");
  form.className = "bh-chat-form";

  var input = document.createElement("input");
  input.type = "text";
  input.className = "bh-chat-input";
  input.placeholder = "질문을 입력하세요";
  input.setAttribute("aria-label", "질문 입력");
  input.maxLength = 300;

  var sendBtn = document.createElement("button");
  sendBtn.type = "submit";
  sendBtn.className = "bh-chat-send";
  sendBtn.textContent = "전송";

  form.appendChild(input);
  form.appendChild(sendBtn);

  panel.appendChild(header);
  panel.appendChild(chipsWrap);
  panel.appendChild(body);
  panel.appendChild(form);

  root.appendChild(panel);
  root.appendChild(fab);
  document.body.appendChild(root);

  function addMessage(role, text, meta) {
    var msg = document.createElement("div");
    msg.className = "bh-msg bh-msg--" + role;
    if (meta && meta.blocked) {
      msg.className += " bh-msg--blocked";
    }

    var bubble = document.createElement("div");
    bubble.className = "bh-bubble";
    bubble.textContent = text;
    msg.appendChild(bubble);

    if (role === "bot" && meta && meta.source_tier) {
      var row = document.createElement("div");
      row.className = "bh-source-row";

      var badge = document.createElement("span");
      badge.className = "bh-tier-badge";
      if (meta.source_tier === "internal_rag") {
        badge.className += " bh-tier--internal";
        badge.textContent = "내부 기획서 근거";
      } else if (meta.source_tier === "blocked") {
        badge.className += " bh-tier--blocked";
        badge.textContent = "비공개 안내 제한";
      } else {
        badge.className += " bh-tier--fallback";
        badge.textContent = "일반 용어 안내";
      }
      row.appendChild(badge);

      if (Array.isArray(meta.sources)) {
        meta.sources.slice(0, 2).forEach(function (src) {
          if (!src || !src.doc) {
            return;
          }
          var sChip = document.createElement("span");
          sChip.className = "bh-source-chip";
          sChip.textContent = src.section ? src.doc + " / " + src.section : src.doc;
          row.appendChild(sChip);
        });
      }
      msg.appendChild(row);
    }

    body.appendChild(msg);
    body.scrollTop = body.scrollHeight;
    return msg;
  }

  addMessage("bot", "법현 서비스 요금과 운영 방식이 궁금하시면 추천 질문을 누르거나 직접 입력해 주세요.", {
    source_tier: "internal_rag",
    sources: [{ doc: "공개 안내 시작", section: "추천 질문 선택 가능" }]
  });

  var inFlight = false;

  function sendQuestion(rawText) {
    var q = (rawText || "").trim();
    if (!q || inFlight) {
      return;
    }
    inFlight = true;
    sendBtn.disabled = true;
    input.value = "";

    addMessage("user", q, null);
    var pendingEl = addMessage("bot", "답변을 확인 중입니다...", null);

    fetch(apiBase + "/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: q })
    })
      .then(function (res) {
        if (!res.ok) {
          throw new Error("HTTP " + res.status);
        }
        return res.json();
      })
      .then(function (data) {
        if (pendingEl && pendingEl.parentNode) {
          pendingEl.parentNode.removeChild(pendingEl);
        }
        addMessage("bot", data.answer || "응답을 받지 못했습니다.", {
          blocked: Boolean(data.blocked),
          source_tier: data.source_tier || "general_fallback",
          sources: data.sources || []
        });
      })
      .catch(function (err) {
        if (pendingEl && pendingEl.parentNode) {
          pendingEl.parentNode.removeChild(pendingEl);
        }
        addMessage("bot", "안내 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요. (" + err.message + ")", {
          source_tier: "general_fallback",
          sources: [{ doc: "연결 오류", section: apiBase }]
        });
      })
      .finally(function () {
        inFlight = false;
        sendBtn.disabled = false;
        input.focus();
      });
  }

  function togglePanel(forceOpen) {
    var willOpen = typeof forceOpen === "boolean" ? forceOpen : panel.hidden;
    panel.hidden = !willOpen;
    fab.setAttribute("aria-expanded", willOpen ? "true" : "false");
    if (willOpen) {
      input.focus();
    }
  }

  fab.addEventListener("click", function () {
    togglePanel();
  });

  closeBtn.addEventListener("click", function () {
    togglePanel(false);
  });

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    sendQuestion(input.value);
  });
})();
