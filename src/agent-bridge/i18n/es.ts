import type { AgentBridgeLabels } from '../types/i18n.js';

export const AGENT_BRIDGE_ES: AgentBridgeLabels = {
  common: {
    wizardTitle: 'Agentes de IA Externos y Atajos',
    wizardSubtitle:
      'Ejecuta acciones locales desde tu asistente de IA favorito o flujo del sistema sin exponer tu base de datos.',
    channelSelectorLabel: 'Asistente de IA / Plataforma',
    pasteToggleLabel: 'Mostrar botón de pegar IA en la cabecera',
    pasteToggleDesc:
      'Muestra un acceso rápido en la cabecera principal para importar comandos de IA con un toque.',
    recommendedBadge: 'Recomendado para tu dispositivo',
    copyPromptBtn: 'Copiar Instrucciones de IA',
    copiedPromptBtn: '¡Copiado al portapapeles!',
    copyFailedFallbackHint:
      'El portapapeles fue bloqueado. Seleccionamos las instrucciones para que puedas copiarlas manualmente.',
    selfTestSectionTitle: 'Verificar Integración (Autoprueba)',
    selfTestSectionDesc:
      'Simula un comando estructurado de IA ahora mismo para abrir la vista previa local.',
    selfTestRunBtn: 'Probar Acción de Ejemplo',
    dismissLabel: 'Cerrar',
  },
  channels: {
    appleTitle: 'Apple Intelligence y Atajos de Siri',
    appleDesc:
      'Ejecuta Apple Intelligence en tu iPhone / Mac y transfiere acciones estructuradas a tu app instalada.',
    geminiTitle: 'Google Gemini',
    geminiDesc:
      'Crea un Gem en Gemini o pídele a Gemini en Android y toca el enlace o Compartir hacia la app instalada.',
    chatTitle: 'ChatGPT y Claude',
    chatDesc:
      'Pega estas instrucciones en un Custom GPT o Proyecto de Claude para extraer acciones desde texto, voz o fotos.',
    webMcpTitle: 'IA del Navegador (WebMCP)',
    webMcpDesc:
      'Expone herramientas locales mediante document.modelContext para navegadores con agentes integrados.',
  },
  ios: {
    installPwaNotice:
      'Consejo: En iPhone/iPad, toca Compartir -> Agregar a inicio primero para usar el almacenamiento aislado de la app.',
    shortcutReadyDesc:
      'Instala el Atajo de Apple firmado aquí abajo. Como iOS bloquea lecturas automáticas sin un toque, toca "Pegar Comando IA" al abrir la app (o configura Ajustes de iOS -> Apps -> Pegar desde otras apps -> Permitir).',
    installShortcutBtn: 'Instalar Atajo Firmado de Apple',
    manualStepsTitle: 'Configuración en Atajos de Apple (3 Pasos)',
    step1:
      '1. Copia el prompt inferior y agrega "Solicitar entrada" + "Usar modelo" en la app Atajos.',
    step2:
      '2. Agrega "Copiar al portapapeles" seguido de "Abrir URLs" (webapp://... para abrir esta app instalada o https://.../#qozara_cmd= en Safari sin toques).',
    step3:
      '3. Al abrir la app instalada, toca "Pegar Comando IA" una vez para revisar el comando (activa Ajustes -> Pegar desde otras apps -> Permitir para evitar avisos).',
  },
  android: {
    installWebApkNotice:
      'Consejo: Instala esta aplicación desde el menú del navegador para que aparezca en Compartir de Android desde Gemini.',
    howItWorksTitle: 'Cómo usar con Google Gemini en Android',
    step1:
      '1. Copia las instrucciones inferiores y pégalas en un Gem de Gemini (o en un chat).',
    step2:
      '2. Toca el enlace generado o usa Compartir de Android -> selecciona esta aplicación.',
  },
  chat: {
    howItWorksTitle: 'Cómo usar con ChatGPT o Claude',
    step1:
      '1. Copia el Prompt de Habilidad en un Custom GPT o en las instrucciones de un Proyecto de Claude.',
    step2:
      '2. Conversa o sube una foto/recibo y toca el enlace, Compartir (Android) o Copiar y Pegar (iOS).',
  },
  webmcp: {
    activeBadge: 'WebMCP Activo en Este Navegador',
    inactiveHint:
      'Tu navegador actual aún no expone document.modelContext. Se activará automáticamente en navegadores compatibles.',
    registeredActionsLabel: 'Acciones Locales Registradas',
  },
  paste: {
    buttonLabel: 'Pegar Comando IA',
    appliedFeedback: 'Comando listo para revisar',
    emptyFeedback: 'El portapapeles está vacío.',
    invalidFeedback: 'No se encontró un comando de IA válido en el portapapeles.',
    deniedFeedback: 'Se denegó el acceso al portapapeles.',
    unavailableFeedback: 'La lectura del portapapeles no está disponible en este contexto.',
    replayedFeedback: 'Este comando de IA ya fue procesado.',
  },
  banner: {
    handoffTitle: 'Comando de Atajo de IA listo en el portapapeles',
    handoffAction: 'Revisar Comando',
    detailsToggle: 'Detalles técnicos',
  },
  errors: {
    appMismatch: 'Este comando de IA fue creado para "{targetApp}", no para "{appName}".',
    unknownAction: 'Acción de IA no compatible "{action}" para {appName}.',
    schemaInvalid: 'El comando de IA no cumplió con los campos esperados por {appName}.',
    malformedCommand: 'No se pudo leer el comando de IA porque su formato no es válido.',
    replayedCommand: 'Este comando de IA ya había sido procesado.',
    executionFailed: 'Ocurrió un error al preparar el borrador del comando de IA.',
    payloadTooLarge: 'El comando de IA supera el tamaño máximo permitido.',
  },
  diagnostics: {
    drawerTitle: 'Diagnóstico y Actividad Reciente (Debug)',
    emptyState: 'Aún no se registraron eventos del puente en esta sesión.',
    copyReportBtn: 'Copiar JSON de Diagnóstico',
    copiedReportBtn: '¡JSON de Diagnóstico Copiado!',
    clearBtn: 'Limpiar',
    platformLabel: 'Plataforma detectada',
  },
};
