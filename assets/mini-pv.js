/**
 * Lógica da Página Mini-VSL + Mini-PV — Regra das 2 Colheres
 * - Sanitização estrita de variáveis dinâmicas (anti-XSS via textContent)
 * - Delay inteligente sincronizado com player + localStorage + ?preview=1
 * - Repasse automático de cupom e UTMs para todos os CTAs
 * - Telemetria Meta Pixel / GA4 blindada (LGPD: zero envio de dados sensíveis)
 */
(function () {
  "use strict";

  var CFG = window.R2C_MINI_PV_CONFIG || {};
  var DELAY_SEGUNDOS = typeof CFG.DELAY_SEGUNDOS === "number" ? CFG.DELAY_SEGUNDOS : 255;
  var SAZONAL_FIM_DE_ANO = Boolean(CFG.SAZONAL_FIM_DE_ANO);
  var CUPOM_PADRAO = String(CFG.CUPOM_PADRAO || "2COLHERES").trim() || "2COLHERES";
  var CHECKOUT_URL = String(CFG.CHECKOUT_URL || "[INSERIR URL DO CHECKOUT]").trim();
  var CUPOM_PARAM_CHECKOUT = String(CFG.CUPOM_PARAM_CHECKOUT || "cupom").trim() || "cupom";
  var PARCELAMENTO_TEXTO = typeof CFG.PARCELAMENTO_TEXTO === "string" ? CFG.PARCELAMENTO_TEXTO.trim() : "";
  var VIDEO_SRC = typeof CFG.VIDEO_SRC === "string" ? CFG.VIDEO_SRC.trim() : "";
  var PRECO_FRONT_END = typeof CFG.PRECO_FRONT_END === "number" ? CFG.PRECO_FRONT_END : 47.0;

  var UNLOCK_STORAGE_KEY = "r2c_pv_unlocked";
  var UTM_KEYS = [
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_content",
    "utm_term",
    "fbclid",
    "src",
    "sck"
  ];

  var params = new URLSearchParams(window.location.search);
  var pvUnlocked = false;
  var vslPlayTracked = false;

  /* ---------- Helpers seguros de storage e sanitização ---------- */
  function safeStorageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function safeStorageSet(key, val) {
    try {
      window.localStorage.setItem(key, val);
    } catch (_) {
      // Silencioso em modo privado restrito
    }
  }

  function readQuizStorageObject() {
    var candidates = ["r2c_quiz_state", "r2c_quiz_data", "r2c_quiz", "quiz_state"];
    for (var i = 0; i < candidates.length; i++) {
      var raw = safeStorageGet(candidates[i]);
      if (!raw) continue;
      try {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") return parsed;
      } catch (_) {
        // Ignora JSON inválido
      }
    }
    return {};
  }

  function sanitizeFirstName(raw) {
    if (!raw || typeof raw !== "string") return "";
    // Rejeita qualquer entrada com tags HTML, scripts ou caracteres suspeitos
    if (/[<>()\/=;:"\\]/.test(raw)) return "";
    var cleaned = raw
      .replace(/[^\p{L}\s'-]/gu, "")
      .trim()
      .split(/\s+/)[0] || "";
    if (cleaned.length < 2 || cleaned.length > 30) return "";
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
  }

  function formatIdadePhrase(raw) {
    if (!raw || typeof raw !== "string") return "acima de 35 anos";
    var norm = raw
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();

    if (norm.indexOf("menos de 35") !== -1 || norm === "<35" || norm === "menos_35") {
      return "com menos de 35 anos";
    }
    if ((norm.indexOf("35") !== -1 && norm.indexOf("44") !== -1) || norm === "35-44") {
      return "de 35 a 44 anos";
    }
    if ((norm.indexOf("45") !== -1 && norm.indexOf("54") !== -1) || norm === "45-54") {
      return "de 45 a 54 anos";
    }
    if (norm.indexOf("55") !== -1 || norm === "55+") {
      return "de 55 anos ou mais";
    }
    return "acima de 35 anos";
  }

  function sanitizeCoupon(raw) {
    if (!raw || typeof raw !== "string") return CUPOM_PADRAO;
    var cleaned = raw.replace(/[^A-Za-z0-9_-]/g, "").toUpperCase().slice(0, 24);
    return cleaned || CUPOM_PADRAO;
  }

  /* ---------- Coleta de Variáveis Dinâmicas & UTMs ---------- */
  var quizStore = readQuizStorageObject();

  var leadName = sanitizeFirstName(
    params.get("nome") ||
      quizStore.nome ||
      safeStorageGet("r2c_nome") ||
      safeStorageGet("nome") ||
      ""
  );

  var leadAgePhrase = formatIdadePhrase(
    params.get("idade") ||
      quizStore.idade ||
      safeStorageGet("r2c_idade") ||
      safeStorageGet("idade") ||
      ""
  );

  var activeCoupon = sanitizeCoupon(
    params.get("cupom") ||
      quizStore.cupom ||
      safeStorageGet("r2c_cupom") ||
      CUPOM_PADRAO
  );

  function collectUtms() {
    var storedRaw = safeStorageGet("r2c_utms");
    var utms = {};
    if (storedRaw) {
      try {
        var parsed = JSON.parse(storedRaw);
        if (parsed && typeof parsed === "object") utms = parsed;
      } catch (_) {
        utms = {};
      }
    }
    var changed = false;
    UTM_KEYS.forEach(function (key) {
      var val = params.get(key);
      if (val && val.trim() !== "") {
        utms[key] = val.trim();
        changed = true;
      }
    });
    if (changed) {
      safeStorageSet("r2c_utms", JSON.stringify(utms));
    }
    return utms;
  }

  var sessionUtms = collectUtms();

  /* ---------- Telemetria Segura (Zero dados sensíveis / LGPD) ---------- */
  function trackEvent(eventName, payload) {
    try {
      if (typeof window.fbq === "function") {
        if (eventName === "PageView" || eventName === "InitiateCheckout") {
          window.fbq("track", eventName, payload || {});
        } else {
          window.fbq("trackCustom", eventName, payload || {});
        }
      }
    } catch (_) {
      // Ignora bloqueadores de anúncio
    }

    try {
      if (typeof window.gtag === "function") {
        if (eventName === "InitiateCheckout") {
          window.gtag("event", "begin_checkout", {
            currency: "BRL",
            value: PRECO_FRONT_END
          });
        } else {
          window.gtag("event", eventName, payload || {});
        }
      }
    } catch (_) {
      // Ignora bloqueadores de anúncio
    }
  }

  /* ---------- Aplicação Segura das Variáveis na Página ---------- */
  function applyDynamicCopy() {
    // 1. Chamada acima do vídeo
    var vslHeadlineEl = document.getElementById("vsl-headline");
    if (vslHeadlineEl) {
      vslHeadlineEl.textContent = "";
      if (leadName) {
        var nameSpan = document.createElement("span");
        nameSpan.className = "lead-name";
        nameSpan.textContent = leadName;
        vslHeadlineEl.appendChild(nameSpan);
        vslHeadlineEl.appendChild(
          document.createTextNode(", aperte o play e assista à explicação preparada para o seu perfil")
        );
      } else {
        vslHeadlineEl.textContent = "Aperte o play e assista à explicação preparada para o seu perfil";
      }
    }

    // 2. Faixa dinâmica da Seção 1 ([idade])
    var ageTarget = document.getElementById("dynamic-age-phrase");
    if (ageTarget) {
      ageTarget.textContent = leadAgePhrase;
    }

    // 3. Badge Sazonal Modular
    var seasonalEl = document.getElementById("seasonal-badge");
    if (seasonalEl) {
      seasonalEl.hidden = !SAZONAL_FIM_DE_ANO;
    }

    // 4. Headline principal da Seção 1 ([Nome])
    var pvHeadlineEl = document.getElementById("pv-headline");
    if (pvHeadlineEl) {
      pvHeadlineEl.textContent = "";
      if (leadName) {
        var sName = document.createElement("span");
        sName.className = "lead-name";
        sName.textContent = leadName;
        pvHeadlineEl.appendChild(sName);
        pvHeadlineEl.appendChild(document.createTextNode(", a sua "));
      } else {
        pvHeadlineEl.appendChild(document.createTextNode("A sua "));
      }
      var strongBrand = document.createElement("strong");
      strongBrand.textContent = "Regra das 2 Colheres";
      pvHeadlineEl.appendChild(strongBrand);
      pvHeadlineEl.appendChild(document.createTextNode(" de 21 dias está pronta para começar hoje"));
    }

    // 5. Título do Contraste Final na Seção 9 ([Nome])
    var contrastTitleEl = document.getElementById("contrast-title");
    if (contrastTitleEl) {
      contrastTitleEl.textContent = "";
      if (leadName) {
        var cName = document.createElement("span");
        cName.className = "lead-name";
        cName.textContent = leadName;
        contrastTitleEl.appendChild(cName);
        contrastTitleEl.appendChild(
          document.createTextNode(", daqui a 14 dias você pode olhar no espelho de dois jeitos:")
        );
      } else {
        contrastTitleEl.textContent = "Daqui a 14 dias você pode olhar no espelho de dois jeitos:";
      }
    }

    // 6. Cupom dinâmico em todos os pontos da página
    document.querySelectorAll("[data-coupon-code]").forEach(function (el) {
      el.textContent = activeCoupon;
    });

    // 7. Linha de parcelamento na Seção 6
    var installmentsEl = document.getElementById("price-installments");
    if (installmentsEl) {
      if (PARCELAMENTO_TEXTO) {
        installmentsEl.textContent = PARCELAMENTO_TEXTO;
        installmentsEl.hidden = false;
      } else {
        installmentsEl.hidden = true;
      }
    }
  }

  /* ---------- Desbloqueio do Delay (#mini-pv-delayed) ---------- */
  function updateTopBarUnlocked() {
    var topBarText = document.getElementById("top-coupon-text");
    if (!topBarText) return;
    topBarText.textContent = "";
    topBarText.appendChild(document.createTextNode("Cupom "));
    var badge = document.createElement("span");
    badge.className = "coupon-inline";
    badge.setAttribute("data-coupon-code", "");
    badge.textContent = activeCoupon;
    topBarText.appendChild(badge);
    topBarText.appendChild(document.createTextNode(" ativo · Oferta liberada abaixo do vídeo"));
  }

  function unlockMiniPv(source) {
    if (pvUnlocked) return;
    pvUnlocked = true;

    var container = document.getElementById("mini-pv-delayed");
    if (!container) return;

    container.classList.add("is-visible");
    container.setAttribute("aria-hidden", "false");
    updateTopBarUnlocked();

    // Duplo rAF garante transição suave opacity 0 -> 1 sem rolar a tela à força
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        container.classList.add("is-revealed");
      });
    });

    if (source !== "preview" && source !== "nodelay") {
      safeStorageSet(UNLOCK_STORAGE_KEY, "true");
    }

    if (source === "delay") {
      trackEvent("VSLPitchReached", { delay_seconds: DELAY_SEGUNDOS });
    }
  }

  // API global para sincronização com embeds externos (VturB / Panda / Smartplayer)
  window.R2C_onVideoPlay = function () {
    if (!vslPlayTracked) {
      vslPlayTracked = true;
      trackEvent("VSLPlay");
    }
  };

  window.R2C_onVideoTimeUpdate = function (currentSeconds) {
    if (typeof currentSeconds === "number" && currentSeconds >= DELAY_SEGUNDOS) {
      unlockMiniPv("delay");
    }
  };

  /* ---------- Player da Mini-VSL (Embed externo, Vídeo MP4 ou Preview) ---------- */
  function initVideoPlayer() {
    var slot = document.getElementById("vsl-player-slot");
    if (!slot) return;

    // 1. Se o dono já colou um embed externo (iframe / smartplayer) dentro do slot, escuta eventos
    var existingVideo = slot.querySelector("video");
    var existingEmbed = slot.querySelector("iframe, vturb-smartplayer, [id*='vid_']");

    if (existingVideo) {
      bindNativeVideo(existingVideo);
      return;
    }

    if (existingEmbed) {
      listenExternalPlayerMessages();
      return;
    }

    // 2. Se VIDEO_SRC foi preenchido no config.js, monta <video> nativo responsivo
    if (VIDEO_SRC) {
      var videoEl = document.createElement("video");
      videoEl.src = VIDEO_SRC;
      videoEl.controls = true;
      videoEl.playsInline = true;
      videoEl.preload = "metadata";
      slot.textContent = "";
      slot.appendChild(videoEl);
      bindNativeVideo(videoEl);
      return;
    }

    // 3. Fallback limpo de preview (permite testar play + delay localmente antes do embed)
    var playBtn = document.getElementById("vsl-fallback-play");
    var progressFill = document.getElementById("vsl-fallback-progress");
    if (!playBtn) return;

    var isPlaying = false;
    var elapsed = 0;
    var tickTimer = null;

    function renderButtonIcon(playing) {
      playBtn.classList.toggle("is-playing", playing);
      playBtn.setAttribute("aria-label", playing ? "Pausar vídeo" : "Reproduzir vídeo");
      playBtn.innerHTML = playing
        ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"></rect><rect x="14" y="5" width="4" height="14" rx="1"></rect></svg>'
        : '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6,4 20,12 6,20"></polygon></svg>';
    }

    playBtn.addEventListener("click", function () {
      isPlaying = !isPlaying;
      renderButtonIcon(isPlaying);

      if (isPlaying) {
        window.R2C_onVideoPlay();
        tickTimer = window.setInterval(function () {
          elapsed += 1;
          if (progressFill) {
            var pct = Math.min(100, (elapsed / Math.max(DELAY_SEGUNDOS, 1)) * 100);
            progressFill.style.width = pct.toFixed(1) + "%";
          }
          window.R2C_onVideoTimeUpdate(elapsed);
        }, 1000);
      } else if (tickTimer) {
        window.clearInterval(tickTimer);
        tickTimer = null;
      }
    });
  }

  function bindNativeVideo(videoEl) {
    videoEl.addEventListener("play", function () {
      window.R2C_onVideoPlay();
    });
    videoEl.addEventListener("timeupdate", function () {
      window.R2C_onVideoTimeUpdate(videoEl.currentTime);
    });
  }

  function listenExternalPlayerMessages() {
    // Suporta eventos postMessage de Panda Video e players compatíveis
    window.addEventListener("message", function (event) {
      if (!event || !event.data) return;
      var data = event.data;
      if (typeof data === "string") {
        try {
          data = JSON.parse(data);
        } catch (_) {
          return;
        }
      }
      if (!data || typeof data !== "object") return;

      if (data.message === "panda_play" || data.event === "play") {
        window.R2C_onVideoPlay();
      }
      if (typeof data.currentTime === "number") {
        window.R2C_onVideoTimeUpdate(data.currentTime);
      } else if (data.message === "panda_timeupdate" && typeof data.playerTime === "number") {
        window.R2C_onVideoTimeUpdate(data.playerTime);
      }
    });
  }

  /* ---------- Checkout & Repasse de Cupom + UTMs ---------- */
  function buildCheckoutHref() {
    if (!CHECKOUT_URL || CHECKOUT_URL.indexOf("[INSERIR") !== -1) {
      return "#oferta";
    }
    try {
      var url = new URL(CHECKOUT_URL, window.location.href);
      if (url.protocol !== "https:" && url.protocol !== "http:") {
        return "#oferta";
      }
      if (!url.searchParams.has(CUPOM_PARAM_CHECKOUT)) {
        url.searchParams.set(CUPOM_PARAM_CHECKOUT, activeCoupon);
      }
      UTM_KEYS.forEach(function (key) {
        if (sessionUtms[key] && !url.searchParams.has(key)) {
          url.searchParams.set(key, sessionUtms[key]);
        }
      });
      return url.toString();
    } catch (_) {
      return "#oferta";
    }
  }

  function initCheckoutButtons() {
    var finalHref = buildCheckoutHref();
    var isConfigured = finalHref !== "#oferta";

    document.querySelectorAll("[data-cta-checkout]").forEach(function (btn) {
      btn.setAttribute("href", finalHref);
      if (isConfigured) {
        btn.setAttribute("rel", "noopener noreferrer");
      }

      btn.addEventListener("click", function (ev) {
        trackEvent("InitiateCheckout", {
          value: PRECO_FRONT_END,
          currency: "BRL"
        });

        if (!isConfigured) {
          ev.preventDefault();
          // eslint-disable-next-line no-console
          console.info(
            "[Regra das 2 Colheres] Configure CHECKOUT_URL em assets/mini-pv-config.js antes de publicar."
          );
        }
      });
    });
  }

  /* ---------- Animação de entrada dos 2 celulares (IntersectionObserver) ---------- */
  function initMockupEntrance() {
    var showcase = document.getElementById("mockup-showcase");
    if (!showcase) return;

    if (typeof window.IntersectionObserver !== "function") {
      showcase.classList.add("is-inview");
      return;
    }

    var observer = new window.IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            showcase.classList.add("is-inview");
            observer.disconnect();
          }
        });
      },
      { threshold: 0.25 }
    );
    observer.observe(showcase);
  }

  /* ---------- Inicialização ---------- */
  function init() {
    applyDynamicCopy();
    initCheckoutButtons();
    initVideoPlayer();
    initMockupEntrance();

    var isPreview = params.get("preview") === "1";
    var wasUnlocked = safeStorageGet(UNLOCK_STORAGE_KEY) === "true";

    if (DELAY_SEGUNDOS <= 0) {
      unlockMiniPv("nodelay");
    } else if (isPreview) {
      unlockMiniPv("preview");
    } else if (wasUnlocked) {
      unlockMiniPv("storage");
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
