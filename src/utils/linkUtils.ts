/**
 * Detecta se o dispositivo é iOS (iPhone, iPad, iPod)
 */
export const isIOS = (): boolean => {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream
}

/**
 * Detecta se o dispositivo é Android
 */
export const isAndroid = (): boolean => {
  return /android/i.test(navigator.userAgent)
}

/**
 * Detecta se o dispositivo é mobile (iOS, Android, Windows Phone)
 */
export const isMobile = (): boolean => {
  return /android|iphone|ipad|ipod|windows phone/i.test(navigator.userAgent)
}

/**
 * Detecta se o dispositivo é desktop/laptop
 */
export const isDesktop = (): boolean => {
  return !isMobile()
}

/**
 * Detecta se o app está rodando em modo PWA (standalone)
 */
export const isPWAMode = (): boolean => {
  // Verifica se está em modo standalone (PWA instalado)
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches

  // iOS Safari adiciona navigator.standalone quando em modo PWA
  const isIOSStandalone = 'standalone' in window.navigator && (window.navigator as any).standalone === true

  return isStandalone || isIOSStandalone
}

/**
 * Abre um link externo de forma compatível com PWA e navegadores normais
 *
 * Em modo PWA, usa window.location.href para permitir que o sistema operacional
 * intercepte protocolos como wa.me (WhatsApp), tel: (telefone), etc.
 *
 * Em navegadores normais, usa window.open para abrir em nova aba.
 *
 * @param url - URL completa a ser aberta
 * @param fallbackToAnchor - Se true, usa elemento anchor como fallback adicional
 */
export const openExternalLink = (url: string, fallbackToAnchor: boolean = false): void => {
  try {
    if (isPWAMode()) {
      // Em modo PWA, usa location.href para permitir interceptação do sistema
      window.location.href = url
    } else {
      // Em navegador normal, abre em nova aba
      const opened = window.open(url, '_blank', 'noopener,noreferrer')

      // Se window.open foi bloqueado e fallback está ativo, usa anchor
      if (!opened && fallbackToAnchor) {
        const anchor = document.createElement('a')
        anchor.href = url
        anchor.target = '_blank'
        anchor.rel = 'noopener noreferrer'
        anchor.click()
      }
    }
  } catch (error) {
    console.error('Erro ao abrir link externo:', error)

    // Fallback: tenta criar um anchor element
    if (fallbackToAnchor) {
      try {
        const anchor = document.createElement('a')
        anchor.href = url
        anchor.target = '_blank'
        anchor.rel = 'noopener noreferrer'
        document.body.appendChild(anchor)
        anchor.click()
        document.body.removeChild(anchor)
      } catch (anchorError) {
        console.error('Fallback com anchor também falhou:', anchorError)
      }
    }
  }
}

/**
 * Abre o WhatsApp com um número de telefone e mensagem opcional
 *
 * Estratégia otimizada por tipo de dispositivo:
 * - Desktop: Abre WhatsApp Web diretamente (web.whatsapp.com)
 * - iOS + PWA: Usa deep link para app nativo (whatsapp://)
 * - Mobile + PWA: Usa wa.me via location.href (sistema escolhe app ou web)
 * - Mobile + Browser: Usa wa.me via window.open (nova aba)
 *
 * @param phone - Número de telefone (será limpo automaticamente)
 * @param message - Mensagem opcional a ser enviada
 */
export const openWhatsApp = (phone: string, message?: string): void => {
  const cleanPhone = phone.replace(/\D/g, '')
  const encodedMessage = message ? encodeURIComponent(message) : ''

  // iOS em modo PWA precisa usar deep link whatsapp:// para abrir o app nativo
  if (isIOS() && isPWAMode()) {
    const deepLinkUrl = encodedMessage
      ? `whatsapp://send?phone=${cleanPhone}&text=${encodedMessage}`
      : `whatsapp://send?phone=${cleanPhone}`

    try {
      // Cria anchor element invisível para iOS PWA
      const anchor = document.createElement('a')
      anchor.href = deepLinkUrl
      anchor.style.display = 'none'
      document.body.appendChild(anchor)
      anchor.click()
      document.body.removeChild(anchor)

      // Fallback: se o WhatsApp não abrir em 2 segundos, mostra mensagem
      setTimeout(() => {
        if (document.hasFocus()) {
          console.warn('WhatsApp app não foi aberto. Certifique-se de que o WhatsApp está instalado.')
        }
      }, 2000)
    } catch (error) {
      console.error('Erro ao abrir WhatsApp via deep link:', error)
      // Fallback para URL web
      const webUrl = encodedMessage
        ? `https://wa.me/${cleanPhone}?text=${encodedMessage}`
        : `https://wa.me/${cleanPhone}`
      openExternalLink(webUrl, true)
    }
    return
  }

  // Desktop: usa WhatsApp Web diretamente (mais rápido, sem redirect)
  if (isDesktop() && !isPWAMode()) {
    const webWhatsAppUrl = encodedMessage
      ? `https://web.whatsapp.com/send?phone=${cleanPhone}&text=${encodedMessage}`
      : `https://web.whatsapp.com/send?phone=${cleanPhone}`

    try {
      const opened = window.open(webWhatsAppUrl, '_blank', 'noopener,noreferrer')

      // Se window.open foi bloqueado, usa fallback com anchor
      if (!opened) {
        console.warn('window.open foi bloqueado. Usando fallback com anchor element.')
        const anchor = document.createElement('a')
        anchor.href = webWhatsAppUrl
        anchor.target = '_blank'
        anchor.rel = 'noopener noreferrer'
        document.body.appendChild(anchor)
        anchor.click()
        document.body.removeChild(anchor)
      }
    } catch (error) {
      console.error('Erro ao abrir WhatsApp Web:', error)
      // Fallback final: usa wa.me
      const fallbackUrl = encodedMessage
        ? `https://wa.me/${cleanPhone}?text=${encodedMessage}`
        : `https://wa.me/${cleanPhone}`
      openExternalLink(fallbackUrl, true)
    }
    return
  }

  // Mobile ou outros casos: usa wa.me (permite sistema escolher app ou web)
  const url = encodedMessage
    ? `https://wa.me/${cleanPhone}?text=${encodedMessage}`
    : `https://wa.me/${cleanPhone}`
  openExternalLink(url, true)
}
