/**
 * Configuração central da oferta "Regra das 2 Colheres"
 * -------------------------------------------------------------------------
 * COMO TROCAR O DOMÍNIO DEPOIS:
 * Basta preencher `domain` abaixo (ex.: "regradas2colheres.com.br").
 * Se ficar vazio (""), em produção o script detecta automaticamente o
 * domínio atual via window.location.hostname; localmente exibe o placeholder.
 */
(function () {
  var SITE_CONFIG = {
    brandName: "Regra das 2 Colheres",
    ownerName: "João Vitor Fernandes Della Torre",
    documentLabel: "CPF",
    documentNumber: "526.735.818-55",
    supportEmail: "suporte@vyrno.com.br",
    // Preencha aqui quando registrar o domínio oficial (ex.: "regradas2colheres.com.br")
    domain: "",
    // Opcional (recomendado pelo Art. 2º, I do Decreto nº 7.962/2013):
    // Ex.: "Rua Exemplo, 123 — Cidade/UF — CEP 00000-000"
    physicalAddress: "",
    guaranteeDays: 21,
    dpoResponseBusinessDays: 5,
    lastUpdated: "20 de dezembro de 2026"
  };

  function resolveDomain() {
    if (SITE_CONFIG.domain && SITE_CONFIG.domain.trim() !== "") {
      return SITE_CONFIG.domain.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
    }
    if (
      typeof window !== "undefined" &&
      window.location &&
      window.location.hostname &&
      window.location.hostname !== "localhost" &&
      window.location.hostname !== "127.0.0.1" &&
      window.location.protocol !== "file:"
    ) {
      return window.location.hostname;
    }
    return "[INSERIR DOMÍNIO]";
  }

  function applyConfig() {
    var domain = resolveDomain();
    var fullUrl = domain === "[INSERIR DOMÍNIO]" ? "[INSERIR DOMÍNIO]" : "https://" + domain;

    document.querySelectorAll("[data-site-domain]").forEach(function (el) {
      el.textContent = domain;
    });
    document.querySelectorAll("[data-site-url]").forEach(function (el) {
      el.textContent = fullUrl;
      if (el.tagName === "A" && domain !== "[INSERIR DOMÍNIO]") {
        el.setAttribute("href", fullUrl);
      }
    });
    document.querySelectorAll("[data-owner-name]").forEach(function (el) {
      el.textContent = SITE_CONFIG.ownerName;
    });
    document.querySelectorAll("[data-owner-doc]").forEach(function (el) {
      el.textContent = SITE_CONFIG.documentLabel + ": " + SITE_CONFIG.documentNumber;
    });
    document.querySelectorAll("[data-support-email]").forEach(function (el) {
      el.textContent = SITE_CONFIG.supportEmail;
      if (el.tagName === "A") {
        el.setAttribute("href", "mailto:" + SITE_CONFIG.supportEmail);
      }
    });
    document.querySelectorAll("[data-last-updated]").forEach(function (el) {
      el.textContent = SITE_CONFIG.lastUpdated;
    });

    if (SITE_CONFIG.physicalAddress && SITE_CONFIG.physicalAddress.trim() !== "") {
      document.querySelectorAll("[data-physical-address-wrap]").forEach(function (el) {
        el.hidden = false;
      });
      document.querySelectorAll("[data-physical-address]").forEach(function (el) {
        el.textContent = SITE_CONFIG.physicalAddress;
      });
    }
  }

  window.R2C_SITE_CONFIG = SITE_CONFIG;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", applyConfig);
  } else {
    applyConfig();
  }
})();
