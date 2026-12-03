import type { AgentBridgeLabels } from './types.js';

export const AGENT_BRIDGE_EN: AgentBridgeLabels = {
  wizardTitle: 'External AI Agents & Shortcuts',
  wizardSubtitle:
    'Trigger local-first actions from your preferred AI assistant or OS workflow without sending your database to external servers.',
  recommendedBadge: 'Recommended for your device',
  channelAppleTitle: 'Apple Intelligence & Siri Shortcuts',
  channelAppleDesc:
    'Run on-device Apple Intelligence on iOS / macOS and hand off structured actions privately into your installed app.',
  channelGeminiTitle: 'Google Gemini',
  channelGeminiDesc:
    'Create a Gemini Gem or ask Gemini on Android, then tap the Action Link or Share directly into your installed app.',
  channelChatTitle: 'ChatGPT & Claude',
  channelChatDesc:
    'Paste the skill instructions into a Custom GPT or Claude Project to extract actions from text, voice, or photos.',
  channelWebMcpTitle: 'Browser AI (WebMCP)',
  channelWebMcpDesc:
    'Exposes local structured tools via document.modelContext to built-in 2026 browser AI assistants.',
  iosInstallPwaNotice:
    'Tip: On iPhone/iPad, tap Share -> Add to Home Screen first so your local database persists in standalone mode.',
  iosInstallShortcutBtn: 'Install Signed Apple Shortcut',
  iosManualStepsTitle: 'Apple Shortcut Setup (3 Quick Steps)',
  iosStep1:
    '1. Copy the Apple Intelligence prompt below and add "Ask for Input" + "Use Model" in the Shortcuts app.',
  iosStep2:
    '2. Add "Copy to Clipboard" (passing Model Output) followed by "Open App" targeting this installed Home Screen app.',
  iosStep3:
    '3. Enable the 1-tap ✨ Paste button below to review incoming Shortcut commands without unsolicited iOS paste popups.',
  iosClipboardToggleLabel: 'Show 1-tap ✨ Paste from Agent button',
  iosClipboardToggleHint:
    'Reads the clipboard only when you tap ✨, avoiding unwanted iOS "Allow Paste" prompts.',
  androidHowItWorksTitle: 'How to Use with Google Gemini on Android',
  androidStep1:
    '1. Copy the Gemini instructions below and paste them into a Gemini Gem (or start a chat).',
  androidStep2:
    '2. Tap the generated Action Link or tap Android Share -> select this app from the Share Sheet.',
  chatHowItWorksTitle: 'How to Use with ChatGPT or Claude',
  chatStep1:
    '1. Copy the Skill Prompt below into a ChatGPT Custom GPT, Project, or Claude Project instructions.',
  chatStep2:
    '2. Chat or upload a photo/receipt, then tap the Action Link, Share to this app (Android), or Copy & tap ✨ (iOS).',
  webMcpActiveBadge: 'WebMCP Active in This Browser',
  webMcpInactiveHint:
    'Your current browser has not exposed document.modelContext yet. Tools will activate automatically in WebMCP-enabled browsers.',
  registeredActionsLabel: 'Registered Local Actions',
  copyPromptBtn: 'Copy AI Instructions',
  copiedPromptBtn: 'Copied to Clipboard!',
  selfTestSectionTitle: 'Verify Integration (Self-Test)',
  selfTestSectionDesc:
    'Simulate an incoming structured AI command right now to preview the local review sheet.',
  selfTestRunBtn: 'Try Sample Action',
  pasteButtonLabel: 'Paste AI Command',
  pasteEmptyFeedback: 'Clipboard is empty.',
  pasteInvalidFeedback: 'No valid AI command found on clipboard.',
  pasteDeniedFeedback: 'Clipboard access was declined.',
  pasteReplayedFeedback: 'This AI command was already imported.',
  handoffBannerTitle: 'AI Shortcut command ready on clipboard',
  handoffBannerAction: 'Review Command',
  dismissLabel: 'Dismiss',
};

export const AGENT_BRIDGE_ES: AgentBridgeLabels = {
  wizardTitle: 'Agentes de IA Externos y Atajos',
  wizardSubtitle:
    'Ejecuta acciones locales desde tu asistente de IA favorito o flujo del sistema sin exponer tu base de datos.',
  recommendedBadge: 'Recomendado para tu dispositivo',
  channelAppleTitle: 'Apple Intelligence y Atajos de Siri',
  channelAppleDesc:
    'Ejecuta Apple Intelligence en tu iPhone / Mac y transfiere acciones estructuradas a tu app instalada.',
  channelGeminiTitle: 'Google Gemini',
  channelGeminiDesc:
    'Crea un Gem en Gemini o pídele a Gemini en Android y toca el enlace o Compartir hacia la app instalada.',
  channelChatTitle: 'ChatGPT y Claude',
  channelChatDesc:
    'Pega estas instrucciones en un Custom GPT o Proyecto de Claude para extraer acciones desde texto, voz o fotos.',
  channelWebMcpTitle: 'IA del Navegador (WebMCP)',
  channelWebMcpDesc:
    'Expone herramientas locales mediante document.modelContext para navegadores con agentes integrados.',
  iosInstallPwaNotice:
    'Consejo: En iPhone/iPad, toca Compartir -> Agregar a inicio primero para usar el almacenamiento aislado de la app.',
  iosInstallShortcutBtn: 'Instalar Atajo Firmado de Apple',
  iosManualStepsTitle: 'Configuración en Atajos de Apple (3 Pasos)',
  iosStep1:
    '1. Copia el prompt inferior y agrega "Solicitar entrada" + "Usar modelo" en la app Atajos.',
  iosStep2:
    '2. Agrega "Copiar al portapapeles" seguido de "Abrir app" seleccionando esta app en tu pantalla de inicio.',
  iosStep3:
    '3. Activa el botón ✨ Pegar abajo para revisar comandos entrantes sin avisos molestos de iOS.',
  iosClipboardToggleLabel: 'Mostrar botón ✨ Pegar desde Agente',
  iosClipboardToggleHint:
    'Lee el portapapeles solo cuando tocas ✨, evitando avisos automáticos de iOS.',
  androidHowItWorksTitle: 'Cómo usar con Google Gemini en Android',
  androidStep1:
    '1. Copia las instrucciones inferiores y pégalas en un Gem de Gemini (o en un chat).',
  androidStep2:
    '2. Toca el enlace generado o usa Compartir de Android -> selecciona esta aplicación.',
  chatHowItWorksTitle: 'Cómo usar con ChatGPT o Claude',
  chatStep1:
    '1. Copia el Prompt de Habilidad en un Custom GPT o en las instrucciones de un Proyecto de Claude.',
  chatStep2:
    '2. Conversa o sube una foto/recibo y toca el enlace, Compartir (Android) o Copiar y tocar ✨ (iOS).',
  webMcpActiveBadge: 'WebMCP Activo en Este Navegador',
  webMcpInactiveHint:
    'Tu navegador actual aún no expone document.modelContext. Se activará automáticamente en navegadores compatibles.',
  registeredActionsLabel: 'Acciones Locales Registradas',
  copyPromptBtn: 'Copiar Instrucciones de IA',
  copiedPromptBtn: '¡Copiado al portapapeles!',
  selfTestSectionTitle: 'Verificar Integración (Autoprueba)',
  selfTestSectionDesc:
    'Simula un comando estructurado de IA ahora mismo para abrir la vista previa local.',
  selfTestRunBtn: 'Probar Acción de Ejemplo',
  pasteButtonLabel: 'Pegar Comando IA',
  pasteEmptyFeedback: 'El portapapeles está vacío.',
  pasteInvalidFeedback: 'No se encontró un comando de IA válido en el portapapeles.',
  pasteDeniedFeedback: 'Se denegó el acceso al portapapeles.',
  pasteReplayedFeedback: 'Este comando de IA ya fue procesado.',
  handoffBannerTitle: 'Comando de Atajo de IA listo en el portapapeles',
  handoffBannerAction: 'Revisar Comando',
  dismissLabel: 'Cerrar',
};

export const AGENT_BRIDGE_LOCALES: Record<'en' | 'es', AgentBridgeLabels> = {
  en: AGENT_BRIDGE_EN,
  es: AGENT_BRIDGE_ES,
};
