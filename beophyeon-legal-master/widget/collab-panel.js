(function () {
  "use strict";

  if (window.__BUPHYUN_COLLAB_MOUNTED__) {
    return;
  }
  window.__BUPHYUN_COLLAB_MOUNTED__ = true;

  var scriptEl = document.currentScript;
  var apiBase =
    (scriptEl && scriptEl.getAttribute("data-api-base")) ||
    window.BUPHYUN_COLLAB_API_BASE ||
    "https://buphyun.com/collab-api";
  apiBase = apiBase.replace(/\/+$/, "");

  var TOKEN_SESSION_KEY = "bh_collab_token";
  var VISITOR_KEY = "bh_visitor_id";
  var VISITOR_SECRET_KEY = "bh_visitor_secret";
  var ASKER_KEY = "bh_asker_name";
  var POLL_INTERVAL_MS = 30000;

  function safeSessionGet(key) {
    try {
      return window.sessionStorage.getItem(key) || "";
    } catch (_err) {
      return "";
    }
  }

  function safeSessionSet(key, value) {
    try {
      window.sessionStorage.setItem(key, value);
    } catch (_err) {
      // ignore storage errors
    }
  }

  function safeLocalGet(key) {
    try {
      return window.localStorage.getItem(key) || "";
    } catch (_err) {
      return "";
    }
  }

  function safeLocalSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (_err) {
      // ignore storage errors
    }
  }

  function extractTokenFromHashAndScrub() {
    var rawHash = window.location.hash || "";
    if (!rawHash || rawHash.length < 2) {
      return "";
    }
    var body = rawHash.slice(1);
    var parts = body.split("&");
    var foundToken = "";
    var keptParts = [];

    for (var i = 0; i < parts.length; i += 1) {
      var part = parts[i];
      if (!part) {
        continue;
      }
      if (part.indexOf("k=") === 0) {
        var candidate = part.slice(2);
        try {
          candidate = decodeURIComponent(candidate);
        } catch (_err) {
          // keep raw candidate if malformed encoding
        }
        candidate = candidate.trim();
        if (candidate && !foundToken) {
          foundToken = candidate;
        }
      } else {
        keptParts.push(part);
      }
    }

    if (foundToken) {
      safeSessionSet(TOKEN_SESSION_KEY, foundToken);
      var newHash = keptParts.length ? "#" + keptParts.join("&") : "";
      var cleanUrl = window.location.pathname + window.location.search + newHash;
      try {
        window.history.replaceState(null, "", cleanUrl);
      } catch (_err) {
        // ignore history API errors in restricted contexts
      }
    }
    return foundToken;
  }

  var hashToken = extractTokenFromHashAndScrub();
  var collabToken = (hashToken || safeSessionGet(TOKEN_SESSION_KEY)).trim();

  // If no collaboration token is present, keep collaboration panel completely hidden.
  if (!collabToken) {
    return;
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

  var visitorId = safeLocalGet(VISITOR_KEY).trim();
  if (!/^[A-Za-z0-9._-]{1,64}$/.test(visitorId)) {
    visitorId = "visitor-" + randomHex(8);
    safeLocalSet(VISITOR_KEY, visitorId);
  }

  var visitorSecret = safeLocalGet(VISITOR_SECRET_KEY).trim();
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(visitorSecret)) {
    visitorSecret = randomHex(32);
    safeLocalSet(VISITOR_SECRET_KEY, visitorSecret);
  }

  var askerName = safeLocalGet(ASKER_KEY).trim().slice(0, 40);

  function getCleanPageUrl() {
    try {
      return window.location.origin + window.location.pathname;
    } catch (_err) {
      return "";
    }
  }

  function detectBoard() {
    var explicit = scriptEl && scriptEl.getAttribute("data-board");
    if (explicit) {
      return explicit.trim();
    }
    var p = (window.location.pathname || "/").replace(/\/+$/, "");
    if (!p || p === "/index.html") {
      return "index";
    }
    var marker = "/beophyeon-legal-master";
    var idx = p.indexOf(marker);
    var rel = idx >= 0 ? p.slice(idx + marker.length) : p;
    rel = rel.replace(/^\/+/, "");
    if (!rel || rel === "index.html") {
      return "index";
    }
    if (rel === "beophyeon-data-rag/explorer.html") {
      return "beophyeon-data-rag/explorer";
    }
    rel = rel.replace(/\/index\.html$/, "").replace(/\.html$/, "");
    return rel || "index";
  }

  var board = detectBoard();

  var NOTE_TYPE_LABELS = {
    comment: "의견",
    edit_suggestion: "수정 제안",
    pin: "핀 메모",
    question: "질문"
  };

  function getNoteTypeLabel(type) {
    return NOTE_TYPE_LABELS[type] || "의견";
  }

  function formatTime(iso) {
    if (!iso) {
      return "";
    }
    try {
      var d = new Date(iso);
      if (isNaN(d.getTime())) {
        return "";
      }
      var mm = ("0" + (d.getMonth() + 1)).slice(-2);
      var dd = ("0" + d.getDate()).slice(-2);
      var hh = ("0" + d.getHours()).slice(-2);
      var mi = ("0" + d.getMinutes()).slice(-2);
      return mm + "-" + dd + " " + hh + ":" + mi;
    } catch (_err) {
      return "";
    }
  }

  function buildHeaders(hasJsonBody) {
    var h = {
      "X-Collab-Token": collabToken
    };
    if (visitorSecret) {
      h["X-Visitor-Secret"] = visitorSecret;
    }
    if (hasJsonBody) {
      h["Content-Type"] = "application/json";
    }
    return h;
  }

  var root = document.createElement("div");
  root.className = "bh-collab-root";

  var fab = document.createElement("button");
  fab.type = "button";
  fab.className = "bh-collab-fab";
  fab.setAttribute("aria-expanded", "false");
  fab.setAttribute("aria-label", "협업 메모 열기");

  var fabText = document.createElement("span");
  fabText.textContent = "협업 메모";
  var fabCount = document.createElement("span");
  fabCount.className = "bh-collab-badge";
  fabCount.textContent = "0";
  fab.appendChild(fabText);
  fab.appendChild(fabCount);

  var panel = document.createElement("section");
  panel.className = "bh-collab-panel";
  panel.setAttribute("aria-label", "법현 공동 협업 메모");
  panel.hidden = true;

  var header = document.createElement("div");
  header.className = "bh-collab-header";

  var headerTitle = document.createElement("div");
  headerTitle.className = "bh-collab-header-title";
  var strongTitle = document.createElement("strong");
  strongTitle.textContent = "협업 메모 (" + board + ")";
  var subTitle = document.createElement("span");
  subTitle.textContent = "30초 자동 동기화 · L2 최종승인은 별도 로그인";
  headerTitle.appendChild(strongTitle);
  headerTitle.appendChild(subTitle);

  var headerActions = document.createElement("div");
  headerActions.className = "bh-collab-header-actions";

  var refreshBtn = document.createElement("button");
  refreshBtn.type = "button";
  refreshBtn.className = "bh-collab-icon-btn";
  refreshBtn.textContent = "새로고침";

  var closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "bh-collab-icon-btn";
  closeBtn.setAttribute("aria-label", "협업 패널 닫기");
  closeBtn.textContent = "X";

  headerActions.appendChild(refreshBtn);
  headerActions.appendChild(closeBtn);
  header.appendChild(headerTitle);
  header.appendChild(headerActions);

  var statusBar = document.createElement("div");
  statusBar.className = "bh-collab-status";
  statusBar.textContent = "동기화 대기 중...";

  var alertBar = document.createElement("div");
  alertBar.className = "bh-collab-alert";
  alertBar.hidden = true;

  var listEl = document.createElement("div");
  listEl.className = "bh-collab-list";

  var form = document.createElement("form");
  form.className = "bh-collab-form";

  var metaRow = document.createElement("div");
  metaRow.className = "bh-collab-meta-row";

  var typeSelect = document.createElement("select");
  typeSelect.className = "bh-collab-select";
  typeSelect.setAttribute("aria-label", "메모 유형");
  [
    ["comment", "의견"],
    ["edit_suggestion", "수정 제안"],
    ["pin", "핀 메모"],
    ["question", "질문"]
  ].forEach(function (pair) {
    var opt = document.createElement("option");
    opt.value = pair[0];
    opt.textContent = pair[1];
    typeSelect.appendChild(opt);
  });

  var nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.className = "bh-collab-input";
  nameInput.placeholder = "이름/소속 (예: 김변)";
  nameInput.maxLength = 40;
  nameInput.value = askerName;
  nameInput.addEventListener("input", function () {
    askerName = nameInput.value.trim().slice(0, 40);
    safeLocalSet(ASKER_KEY, askerName);
  });

  metaRow.appendChild(typeSelect);
  metaRow.appendChild(nameInput);

  var anchorInput = document.createElement("input");
  anchorInput.type = "text";
  anchorInput.className = "bh-collab-input";
  anchorInput.placeholder = "섹션/위치 표시 (선택, 예: 가격표 2행)";
  anchorInput.maxLength = 120;

  var textInput = document.createElement("textarea");
  textInput.className = "bh-collab-textarea";
  textInput.placeholder = "의견, 수정 제안, 질문을 입력하세요.";
  textInput.maxLength = 2000;
  textInput.rows = 3;

  var notice = document.createElement("div");
  notice.className = "bh-collab-notice";
  notice.textContent = "주민번호, 연락처, 사건당사자 실명, 사건번호(예: 2026가합1234)는 입력하지 마세요. 사건번호는 자동 차단됩니다.";

  var submitRow = document.createElement("div");
  submitRow.className = "bh-collab-submit-row";
  var submitBtn = document.createElement("button");
  submitBtn.type = "submit";
  submitBtn.className = "bh-collab-submit";
  submitBtn.textContent = "메모 저장";
  submitRow.appendChild(submitBtn);

  form.appendChild(metaRow);
  form.appendChild(anchorInput);
  form.appendChild(textInput);
  form.appendChild(notice);
  form.appendChild(submitRow);

  panel.appendChild(header);
  panel.appendChild(statusBar);
  panel.appendChild(alertBar);
  panel.appendChild(listEl);
  panel.appendChild(form);

  root.appendChild(panel);
  root.appendChild(fab);
  document.body.appendChild(root);

  var notes = [];
  var editingNoteId = null;
  var loading = false;
  var submitting = false;
  var authFailed = false;
  var pollTimer = null;

  function showAlert(msg, kind) {
    if (!msg) {
      alertBar.hidden = true;
      alertBar.textContent = "";
      alertBar.className = "bh-collab-alert";
      return;
    }
    alertBar.hidden = false;
    alertBar.textContent = msg;
    alertBar.className = "bh-collab-alert" + (kind ? " bh-collab-alert--" + kind : "");
  }

  function updateStatus(msg) {
    statusBar.textContent = msg;
  }

  function stopPolling() {
    if (pollTimer !== null) {
      window.clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  function renderNotes() {
    while (listEl.firstChild) {
      listEl.removeChild(listEl.firstChild);
    }
    var visible = notes.filter(function (n) {
      return n && !n.deleted;
    });
    fabCount.textContent = String(visible.length);

    if (!visible.length) {
      var empty = document.createElement("div");
      empty.className = "bh-collab-empty";
      empty.textContent = "아직 등록된 협업 메모가 없습니다.";
      listEl.appendChild(empty);
      return;
    }

    visible.forEach(function (note) {
      var card = document.createElement("article");
      card.className = "bh-collab-card";
      if (note.status === "resolved") {
        card.className += " bh-collab-card--resolved";
      }

      var top = document.createElement("div");
      top.className = "bh-collab-card-top";

      var typeBadge = document.createElement("span");
      typeBadge.className = "bh-collab-type bh-collab-type--" + (note.note_type || "comment");
      typeBadge.textContent = getNoteTypeLabel(note.note_type);

      var revSpan = document.createElement("span");
      revSpan.className = "bh-collab-meta";
      revSpan.textContent = "rev " + String(note.rev || 1);

      var statusBadge = document.createElement("span");
      statusBadge.className = "bh-collab-meta";
      statusBadge.textContent = note.status === "resolved" ? "해결됨" : "열림";

      top.appendChild(typeBadge);
      top.appendChild(statusBadge);
      top.appendChild(revSpan);
      card.appendChild(top);

      if (note.anchor_id) {
        var anchorEl = document.createElement("div");
        anchorEl.className = "bh-collab-anchor";
        anchorEl.textContent = "위치: " + note.anchor_id;
        card.appendChild(anchorEl);
      }

      if (editingNoteId === note.note_id) {
        var editArea = document.createElement("textarea");
        editArea.className = "bh-collab-textarea";
        editArea.rows = 3;
        editArea.maxLength = 2000;
        editArea.value = note.text || "";

        var editActions = document.createElement("div");
        editActions.className = "bh-collab-card-actions";

        var saveEditBtn = document.createElement("button");
        saveEditBtn.type = "button";
        saveEditBtn.className = "bh-collab-btn bh-collab-btn--primary";
        saveEditBtn.textContent = "저장";
        saveEditBtn.addEventListener("click", function () {
          patchNote(note, { text: editArea.value.trim() }, function () {
            editingNoteId = null;
          });
        });

        var cancelEditBtn = document.createElement("button");
        cancelEditBtn.type = "button";
        cancelEditBtn.className = "bh-collab-btn";
        cancelEditBtn.textContent = "취소";
        cancelEditBtn.addEventListener("click", function () {
          editingNoteId = null;
          renderNotes();
        });

        editActions.appendChild(saveEditBtn);
        editActions.appendChild(cancelEditBtn);
        card.appendChild(editArea);
        card.appendChild(editActions);
      } else {
        var bodyEl = document.createElement("div");
        bodyEl.className = "bh-collab-text";
        bodyEl.textContent = note.text || "";
        card.appendChild(bodyEl);
      }

      var footer = document.createElement("div");
      footer.className = "bh-collab-card-footer";

      var authorSpan = document.createElement("span");
      authorSpan.className = "bh-collab-meta";
      var authorLabel = note.asker_name || note.visitor_id || "익명";
      var timeLabel = formatTime(note.updated_at || note.created_at);
      authorSpan.textContent = timeLabel ? authorLabel + " · " + timeLabel : authorLabel;
      footer.appendChild(authorSpan);

      var actions = document.createElement("div");
      actions.className = "bh-collab-card-actions";

      var resolveBtn = document.createElement("button");
      resolveBtn.type = "button";
      resolveBtn.className = "bh-collab-btn";
      resolveBtn.textContent = note.status === "resolved" ? "다시 열기" : "해결";
      resolveBtn.addEventListener("click", function () {
        var nextStatus = note.status === "resolved" ? "open" : "resolved";
        patchNote(note, { status: nextStatus });
      });
      actions.appendChild(resolveBtn);

      if (note.visitor_id === visitorId) {
        var editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "bh-collab-btn";
        editBtn.textContent = "수정";
        editBtn.addEventListener("click", function () {
          editingNoteId = note.note_id;
          renderNotes();
        });
        actions.appendChild(editBtn);

        var delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "bh-collab-btn bh-collab-btn--danger";
        delBtn.textContent = "삭제";
        delBtn.addEventListener("click", function () {
          patchNote(note, { deleted: true });
        });
        actions.appendChild(delBtn);
      }

      footer.appendChild(actions);
      card.appendChild(footer);
      listEl.appendChild(card);
    });
  }

  function loadNotes() {
    if (loading || authFailed) {
      return;
    }
    loading = true;
    var url = apiBase + "/notes?board=" + encodeURIComponent(board);

    fetch(url, {
      method: "GET",
      cache: "no-store",
      headers: buildHeaders(false)
    })
      .then(function (res) {
        if (res.status === 401 || res.status === 403) {
          authFailed = true;
          stopPolling();
          submitBtn.disabled = true;
          showAlert("공유 토큰이 유효하지 않거나 만료되었습니다.", "error");
          updateStatus("인증 실패");
          return null;
        }
        if (res.status === 429) {
          showAlert("요청이 너무 많습니다. 잠시 후 자동으로 다시 동기화합니다.", "warn");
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
        notes = Array.isArray(data.notes) ? data.notes : (Array.isArray(data) ? data : []);
        renderNotes();
        var now = new Date();
        var hh = ("0" + now.getHours()).slice(-2);
        var mi = ("0" + now.getMinutes()).slice(-2);
        var ss = ("0" + now.getSeconds()).slice(-2);
        updateStatus("마지막 동기화 " + hh + ":" + mi + ":" + ss);
      })
      .catch(function (err) {
        updateStatus("동기화 오류 (" + err.message + ")");
      })
      .finally(function () {
        loading = false;
      });
  }

  function createNote() {
    if (submitting || authFailed) {
      return;
    }
    var text = textInput.value.trim();
    if (!text) {
      showAlert("메모 내용을 입력해 주세요.", "warn");
      return;
    }
    askerName = nameInput.value.trim().slice(0, 40) || "익명";
    safeLocalSet(ASKER_KEY, askerName === "익명" ? "" : askerName);

    submitting = true;
    submitBtn.disabled = true;
    showAlert("", "");

    fetch(apiBase + "/notes", {
      method: "POST",
      headers: buildHeaders(true),
      body: JSON.stringify({
        board: board,
        anchor_id: anchorInput.value.trim().slice(0, 120),
        note_type: typeSelect.value || "comment",
        text: text.slice(0, 2000),
        visitor_id: visitorId,
        asker_name: askerName,
        page_url: getCleanPageUrl()
      })
    })
      .then(function (res) {
        if (res.status === 401 || res.status === 403) {
          authFailed = true;
          stopPolling();
          throw new Error("공유 토큰이 유효하지 않습니다.");
        }
        if (res.status === 422) {
          return res.json().catch(function () { return {}; }).then(function (d) {
            throw new Error(d.message || d.error || d.detail || "사건번호 또는 민감정보가 감지되어 저장이 거부되었습니다.");
          });
        }
        if (res.status === 429) {
          throw new Error("요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
        }
        if (!res.ok) {
          throw new Error("저장 실패 (HTTP " + res.status + ")");
        }
        return res.json();
      })
      .then(function (data) {
        if (data && typeof data.visitor_secret === "string" && /^[A-Za-z0-9_-]{32,128}$/.test(data.visitor_secret)) {
          visitorSecret = data.visitor_secret;
          safeLocalSet(VISITOR_SECRET_KEY, visitorSecret);
        }
        textInput.value = "";
        anchorInput.value = "";
        showAlert("메모가 저장되었습니다.", "ok");
        loadNotes();
      })
      .catch(function (err) {
        showAlert(err.message, "error");
      })
      .finally(function () {
        submitting = false;
        if (!authFailed) {
          submitBtn.disabled = false;
        }
      });
  }

  function patchNote(note, changes, onSuccess) {
    if (!note || !note.note_id || authFailed) {
      return;
    }
    var payload = {
      expected_rev: note.rev || 1,
      visitor_id: visitorId,
      asker_name: nameInput.value.trim().slice(0, 40) || "익명"
    };
    if (Object.prototype.hasOwnProperty.call(changes, "text")) {
      if (!changes.text) {
        showAlert("수정 내용을 입력해 주세요.", "warn");
        return;
      }
      payload.text = changes.text.slice(0, 2000);
    }
    if (Object.prototype.hasOwnProperty.call(changes, "status")) {
      payload.status = changes.status;
    }
    if (Object.prototype.hasOwnProperty.call(changes, "deleted")) {
      payload.deleted = Boolean(changes.deleted);
    }

    showAlert("", "");
    fetch(apiBase + "/notes/" + encodeURIComponent(note.note_id), {
      method: "PATCH",
      headers: buildHeaders(true),
      body: JSON.stringify(payload)
    })
      .then(function (res) {
        if (res.status === 409) {
          showAlert("다른 참여자가 먼저 수정했습니다. 최신 목록을 다시 불러왔습니다.", "warn");
          loadNotes();
          return null;
        }
        if (res.status === 401 || res.status === 403) {
          throw new Error("권한이 없거나 토큰이 유효하지 않습니다.");
        }
        if (res.status === 422) {
          return res.json().catch(function () { return {}; }).then(function (d) {
            throw new Error(d.message || d.error || d.detail || "사건번호 또는 민감정보가 감지되어 수정이 거부되었습니다.");
          });
        }
        if (res.status === 429) {
          throw new Error("요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
        }
        if (!res.ok) {
          throw new Error("수정 실패 (HTTP " + res.status + ")");
        }
        return res.json();
      })
      .then(function (data) {
        if (!data) {
          return;
        }
        if (typeof onSuccess === "function") {
          onSuccess();
        }
        loadNotes();
      })
      .catch(function (err) {
        showAlert(err.message, "error");
      });
  }

  function togglePanel(forceOpen) {
    var willOpen = typeof forceOpen === "boolean" ? forceOpen : panel.hidden;
    panel.hidden = !willOpen;
    fab.setAttribute("aria-expanded", willOpen ? "true" : "false");
    if (willOpen) {
      loadNotes();
    }
  }

  fab.addEventListener("click", function () {
    togglePanel();
  });

  closeBtn.addEventListener("click", function () {
    togglePanel(false);
  });

  refreshBtn.addEventListener("click", function () {
    loadNotes();
  });

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    createNote();
  });

  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && !authFailed) {
      loadNotes();
    }
  });

  loadNotes();
  pollTimer = window.setInterval(function () {
    if (!document.hidden && !authFailed) {
      loadNotes();
    }
  }, POLL_INTERVAL_MS);
})();
