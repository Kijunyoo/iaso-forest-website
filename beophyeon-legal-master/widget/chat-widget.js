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
    "https://buphyun.com/guide-api";
  apiBase = apiBase.replace(/\/+$/, "");

  function resolveEndpoint(subPath) {
    if (/\/guide-api$/.test(apiBase)) {
      return apiBase + subPath;
    }
    return apiBase + "/api" + subPath;
  }

  function getCleanPageUrl() {
    try {
      return window.location.origin + window.location.pathname;
    } catch (_err) {
      return "";
    }
  }

  var VISITOR_KEY = "bh_visitor_id";
  var VISITOR_SECRET_KEY = "bh_visitor_secret";
  var ASKER_KEY = "bh_asker_name";
  var HAS_HISTORY_KEY = "bh_has_chat_history";

  function safeStorageGet(key) {
    try {
      return window.localStorage.getItem(key) || "";
    } catch (_err) {
      return "";
    }
  }

  function safeStorageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (_err) {
      // ignore storage errors in restricted contexts
    }
  }

  function randomHex(byteCount) {
    var hex = "";
    var i;
    if (window.crypto && typeof window.crypto.getRandomValues === "function") {
      var bytes = new Uint8Array(byteCount);
      window.crypto.getRandomValues(bytes);
      for (i = 0; i < bytes.length; i += 1) {
        hex += ("0" + bytes[i].toString(16)).slice(-2);
      }
      return hex;
    }
    for (i = 0; i < byteCount; i += 1) {
      hex += ("0" + Math.floor(Math.random() * 256).toString(16)).slice(-2);
    }
    return hex;
  }

  function generateVisitorId() {
    return "visitor-" + randomHex(8);
  }

  function generateVisitorSecret() {
    return randomHex(32);
  }

  var visitorId = safeStorageGet(VISITOR_KEY).trim();
  if (!/^[A-Za-z0-9._-]{1,64}$/.test(visitorId)) {
    visitorId = generateVisitorId();
    safeStorageSet(VISITOR_KEY, visitorId);
  }

  var visitorSecret = safeStorageGet(VISITOR_SECRET_KEY).trim();
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(visitorSecret)) {
    visitorSecret = generateVisitorSecret();
    safeStorageSet(VISITOR_SECRET_KEY, visitorSecret);
  }

  var askerName = safeStorageGet(ASKER_KEY).trim().slice(0, 40);
  try {
    var params = new URLSearchParams(window.location.search || "");
    var userParam = (params.get("user") || "").trim();
    if (userParam) {
      askerName = userParam.slice(0, 40);
      safeStorageSet(ASKER_KEY, askerName);
    }
  } catch (_err) {
    // ignore URL parsing errors
  }

  var RECOMMENDED_CHIPS = [
    "요금제가 어떻게 되나요?",
    "무료와 유료 AI 차이는?",
    "어쏘 월급제 vs 배분제?"
  ];

  function createChatSvgIcon() {
    var svgNS = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", "18");
    svg.setAttribute("height", "18");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "currentColor");
    svg.setAttribute("aria-hidden", "true");
    var path = document.createElementNS(svgNS, "path");
    path.setAttribute(
      "d",
      "M12 3C6.48 3 2 6.58 2 11c0 2.74 1.74 5.15 4.38 6.58l-.92 3.35c-.09.32.27.58.55.39l3.92-2.61c.67.1 1.36.15 2.07.15 5.52 0 10-3.58 10-8s-4.48-8-10-8z"
    );
    svg.appendChild(path);
    return svg;
  }

  var root = document.createElement("div");
  root.className = "bh-chat-root";

  var fab = document.createElement("button");
  fab.type = "button";
  fab.className = "bh-chat-fab";
  fab.setAttribute("aria-expanded", "false");
  fab.setAttribute("aria-label", "궁금한 점 물어보기");

  var iconSpan = document.createElement("span");
  iconSpan.className = "bh-chat-fab-icon";
  iconSpan.appendChild(createChatSvgIcon());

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

  var identityRow = document.createElement("div");
  identityRow.className = "bh-chat-identity";

  var nameLabel = document.createElement("label");
  nameLabel.className = "bh-chat-name-label";
  nameLabel.textContent = "질문자";
  nameLabel.setAttribute("for", "bh-chat-asker-name");

  var nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.id = "bh-chat-asker-name";
  nameInput.className = "bh-chat-name-input";
  nameInput.placeholder = "이름/소속 (선택, 예: 김변)";
  nameInput.maxLength = 40;
  nameInput.value = askerName;
  nameInput.addEventListener("input", function () {
    askerName = nameInput.value.trim().slice(0, 40);
    safeStorageSet(ASKER_KEY, askerName);
  });

  identityRow.appendChild(nameLabel);
  identityRow.appendChild(nameInput);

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

  var piiNotice = document.createElement("div");
  piiNotice.className = "bh-chat-pii-notice";
  piiNotice.textContent = "주민번호, 연락처, 사건당사자 실명, 사건번호(예: 2026가합1234)는 입력하지 마세요.";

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
  panel.appendChild(identityRow);
  panel.appendChild(chipsWrap);
  panel.appendChild(body);
  panel.appendChild(piiNotice);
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

  var historyLoaded = false;
  var historyLoading = false;

  function loadHistory() {
    if (historyLoaded || historyLoading || !visitorId || !visitorSecret) {
      return;
    }
    if (safeStorageGet(HAS_HISTORY_KEY) !== "1") {
      return;
    }
    historyLoading = true;
    var url =
      resolveEndpoint("/chat/history") +
      "?visitor_id=" +
      encodeURIComponent(visitorId) +
      "&limit=50";

    fetch(url, {
      method: "GET",
      cache: "no-store",
      headers: {
        "X-Visitor-Secret": visitorSecret
      }
    })
      .then(function (res) {
        if (res.status === 401 || res.status === 403 || res.status === 404) {
          historyLoaded = true;
          if (res.status === 401 || res.status === 403) {
            safeStorageSet(HAS_HISTORY_KEY, "");
          }
          return null;
        }
        if (!res.ok) {
          throw new Error("HTTP " + res.status);
        }
        return res.json();
      })
      .then(function (data) {
        if (!data) {
          return;
        }
        historyLoaded = true;
        var items = Array.isArray(data && data.messages) ? data.messages : [];
        if (!items.length) {
          return;
        }
        items.forEach(function (item) {
          if (!item) {
            return;
          }
          if (item.question) {
            addMessage("user", item.question, null);
          }
          if (item.answer) {
            addMessage("bot", item.answer, {
              blocked: Boolean(item.blocked),
              source_tier: item.source_tier || "general_fallback",
              sources: Array.isArray(item.refs) ? item.refs : []
            });
          }
        });
      })
      .catch(function () {
        // leave historyLoaded false so opening panel can retry later
      })
      .finally(function () {
        historyLoading = false;
      });
  }

  loadHistory();

  var inFlight = false;

  function sendQuestion(rawText) {
    var q = (rawText || "").trim();
    if (!q || inFlight) {
      return;
    }
    askerName = nameInput.value.trim().slice(0, 40);
    safeStorageSet(ASKER_KEY, askerName);

    inFlight = true;
    sendBtn.disabled = true;
    input.value = "";

    addMessage("user", q, null);
    var pendingEl = addMessage("bot", "답변을 확인 중입니다...", null);

    fetch(resolveEndpoint("/chat"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Visitor-Secret": visitorSecret
      },
      body: JSON.stringify({
        query: q,
        visitor_id: visitorId,
        asker_name: askerName,
        page_url: getCleanPageUrl()
      })
    })
      .then(function (res) {
        if (res.status === 422) {
          return res.json().catch(function () { return {}; }).then(function (errData) {
            throw new Error(errData.error || errData.detail || "민감정보 또는 사건번호가 감지되어 차단되었습니다.");
          });
        }
        if (res.status === 429) {
          throw new Error("요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
        }
        if (!res.ok) {
          throw new Error("HTTP " + res.status);
        }
        return res.json();
      })
      .then(function (data) {
        if (pendingEl && pendingEl.parentNode) {
          pendingEl.parentNode.removeChild(pendingEl);
        }
        if (data && typeof data.visitor_secret === "string" && /^[A-Za-z0-9_-]{32,128}$/.test(data.visitor_secret)) {
          visitorSecret = data.visitor_secret;
          safeStorageSet(VISITOR_SECRET_KEY, visitorSecret);
        }
        safeStorageSet(HAS_HISTORY_KEY, "1");
        historyLoaded = true;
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
      loadHistory();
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
