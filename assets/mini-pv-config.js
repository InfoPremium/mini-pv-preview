/**
 * Configuração da Página Mini-VSL + Mini-PV — Regra das 2 Colheres
 * -------------------------------------------------------------------------
 * Edite apenas este arquivo para atualizar delay, sazonalidade, checkout,
 * parcelamento ou URL direta de vídeo.
 * Para embeds VturB / Panda Video / Smartplayer, cole o snippet no bloco
 * marcado com <!-- EMBED DO PLAYER --> dentro de index.html.
 */
window.R2C_MINI_PV_CONFIG = {
  // Segundo exato do vídeo em que a Dra. Beatriz começa a dizer:
  // "Nos primeiros dias, você já sente a barriga mais leve..."
  // Temporariamente 0 (sem delay para revisão); voltar para 255 (4:15) antes de subir tráfego.
  DELAY_SEGUNDOS: 0,

  // Flag sazonal modular (true em dezembro / false em janeiro em diante)
  SAZONAL_FIM_DE_ANO: false,

  // Cupom padrão (destravado na Tela 21 do Quiz)
  CUPOM_PADRAO: "2COLHERES",

  // URL oficial do checkout (substitua antes de subir tráfego)
  CHECKOUT_URL: "[INSERIR URL DO CHECKOUT]",

  // Nome do parâmetro de cupom aceito pela sua plataforma de checkout
  CUPOM_PARAM_CHECKOUT: "cupom",

  // Espelhe EXATAMENTE o valor de parcelamento exibido no seu checkout
  // (deixe "" se quiser ocultar a linha de parcelamento)
  PARCELAMENTO_TEXTO: "ou [Xx de R$ Y,YY no cartão]",

  // Opcional: URL de vídeo MP4/WebM direto (deixe "" se usar embed VturB/Panda/Smartplayer no index.html)
  VIDEO_SRC: "",

  // Valor do produto front-end para evento InitiateCheckout (em reais, apenas telemetria)
  PRECO_FRONT_END: 47.0
};
