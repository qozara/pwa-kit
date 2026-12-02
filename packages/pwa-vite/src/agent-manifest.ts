export type LaunchHandlerClientMode =
  | 'auto'
  | 'focus-existing'
  | 'navigate-existing'
  | 'navigate-new';

export interface AgentShareTargetParams {
  title: string;
  text: string;
  url: string;
}

export interface AgentShareTargetConfig {
  action: string;
  method: 'GET';
  enctype: 'application/x-www-form-urlencoded';
  params: AgentShareTargetParams;
}

export interface AgentManifestFields {
  share_target: AgentShareTargetConfig;
  launch_handler: {
    client_mode: LaunchHandlerClientMode;
  };
}

export interface CreateAgentManifestOptions {
  /** Target GET route receiving shared OS payloads. Defaults to `'/'`. */
  actionPath?: string;
  /** Query parameter names mapped from OS share payloads. */
  paramNames?: Partial<AgentShareTargetParams>;
  /** Launch handler client mode for installed WebAPKs / desktop PWAs. Defaults to `'navigate-existing'`. */
  clientMode?: LaunchHandlerClientMode;
}

/**
 * Generates standardized Web App Manifest fields (`share_target` and `launch_handler`)
 * so installed Android WebAPKs and desktop PWAs can receive structured commands from
 * external AI assistants (Gemini, ChatGPT, Claude) via the native OS Share Sheet.
 */
export function createAgentManifestFields(
  options: CreateAgentManifestOptions = {}
): AgentManifestFields {
  const { actionPath = '/', paramNames, clientMode = 'navigate-existing' } = options;

  return {
    share_target: {
      action: actionPath,
      method: 'GET',
      enctype: 'application/x-www-form-urlencoded',
      params: {
        title: paramNames?.title ?? 'qozara_share_title',
        text: paramNames?.text ?? 'qozara_share_text',
        url: paramNames?.url ?? 'qozara_share_url',
      },
    },
    launch_handler: {
      client_mode: clientMode,
    },
  };
}
