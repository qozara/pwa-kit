import { useEffect, useId, useState, type ReactNode } from 'react';
import { SettingsSection } from '../components/SettingsSection.js';
import { PWA_SHELL_EN, type PwaShellLabels } from '../i18n/en.js';
import { joinClassNames, type IconSlot, type SlotClassNames } from '../types.js';
import { sanitizeExternalUrl } from '../utils/url.js';

export type AiProviderMode =
  | 'auto'
  | 'cloud'
  | 'byok'
  | 'local-browser'
  | 'local'
  | 'disabled';

export interface ByokProviderOption {
  id: string;
  label: string;
}

export interface AiGoogleAccountState {
  isSignedIn: boolean;
  email?: string | null;
  name?: string | null;
  isBusy?: boolean;
  onSignIn: () => void;
  onRefresh?: () => void;
  onSignOut: () => void;
}

export type AiIntelligenceSectionClassNames = SlotClassNames<
  'root' | 'select' | 'input' | 'card' | 'button' | 'setupMessage'
>;

export interface AiIntelligenceSectionProps {
  /** Optional master switch value (`undefined` hides the toggle). */
  enabled?: boolean;
  onEnabledChange?: (enabled: boolean) => void;
  provider: AiProviderMode;
  onProviderChange: (provider: AiProviderMode) => void;
  availableProviders?: readonly AiProviderMode[];
  /** Optional setup/status hint (e.g., from `AiProviderFactory.getSetupMessage()`). */
  setupMessage?: string | null;
  isOnline?: boolean;
  /** Decoupled Qozara Cloud AI Google identity session state. */
  googleAccount?: AiGoogleAccountState;
  /** BYOK encrypted API key configuration. */
  byokProviders?: readonly ByokProviderOption[];
  byokProvider?: string;
  onByokProviderChange?: (providerId: string) => void;
  hasByokKey?: boolean;
  onSaveByokKey?: (providerId: string, apiKey: string) => Promise<void> | void;
  onClearByokKey?: (providerId: string) => Promise<void> | void;
  /** Local network (Ollama) server configuration. */
  allowLocalNetwork?: boolean;
  onAllowLocalNetworkChange?: (allowed: boolean) => void;
  ollamaUrl?: string;
  ollamaModel?: string;
  onSaveOllama?: (config: { url: string; model: string }) => Promise<void> | void;
  extraContent?: ReactNode;
  collapsible?: boolean;
  defaultOpen?: boolean;
  icon?: IconSlot;
  labels?: Partial<PwaShellLabels['ai']>;
  classNames?: AiIntelligenceSectionClassNames;
  testId?: string;
}

const DEFAULT_PROVIDERS: readonly AiProviderMode[] = [
  'auto',
  'cloud',
  'byok',
  'local-browser',
  'local',
  'disabled',
];

const DEFAULT_BYOK_PROVIDERS: readonly ByokProviderOption[] = [
  { id: 'google', label: 'Google Gemini' },
  { id: 'openai', label: 'OpenAI' },
];

export function AiIntelligenceSection({
  enabled,
  onEnabledChange,
  provider,
  onProviderChange,
  availableProviders = DEFAULT_PROVIDERS,
  setupMessage,
  isOnline = true,
  googleAccount,
  byokProviders = DEFAULT_BYOK_PROVIDERS,
  byokProvider,
  onByokProviderChange,
  hasByokKey = false,
  onSaveByokKey,
  onClearByokKey,
  allowLocalNetwork,
  onAllowLocalNetworkChange,
  ollamaUrl = '',
  ollamaModel = '',
  onSaveOllama,
  extraContent,
  collapsible = false,
  defaultOpen = true,
  icon,
  labels,
  classNames,
  testId = 'qzs-ai-section',
}: AiIntelligenceSectionProps) {
  const copy: PwaShellLabels['ai'] = {
    ...PWA_SHELL_EN.ai,
    ...labels,
    providers: { ...PWA_SHELL_EN.ai.providers, ...labels?.providers },
  };

  const providerSelectId = useId();
  const byokProviderId = useId();
  const byokKeyId = useId();
  const ollamaUrlId = useId();
  const ollamaModelId = useId();

  const [selectedByok, setSelectedByok] = useState(byokProvider ?? byokProviders[0]?.id ?? 'google');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [isSavingKey, setIsSavingKey] = useState(false);

  const [draftOllamaUrl, setDraftOllamaUrl] = useState(ollamaUrl);
  const [draftOllamaModel, setDraftOllamaModel] = useState(ollamaModel);
  const [isSavingOllama, setIsSavingOllama] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    setDraftOllamaUrl(ollamaUrl);
  }, [ollamaUrl]);

  useEffect(() => {
    setDraftOllamaModel(ollamaModel);
  }, [ollamaModel]);

  const activeByokProvider = byokProvider ?? selectedByok;
  const masterOff = enabled === false;
  const showCloudCard = !masterOff && (provider === 'cloud' || provider === 'auto') && Boolean(googleAccount);
  const showByokCard = !masterOff && provider === 'byok' && Boolean(onSaveByokKey || onClearByokKey);
  const showOllamaCard = !masterOff && provider === 'local' && Boolean(onSaveOllama || onAllowLocalNetworkChange);

  const handleSaveKey = async () => {
    const trimmed = apiKeyInput.trim();
    if (!trimmed || !onSaveByokKey) return;
    setIsSavingKey(true);
    setActionError(null);
    try {
      await onSaveByokKey(activeByokProvider, trimmed);
      setApiKeyInput('');
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Failed to save API key.');
    } finally {
      setIsSavingKey(false);
    }
  };

  const handleClearKey = async () => {
    if (!onClearByokKey) return;
    setIsSavingKey(true);
    setActionError(null);
    try {
      await onClearByokKey(activeByokProvider);
      setApiKeyInput('');
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Failed to clear API key.');
    } finally {
      setIsSavingKey(false);
    }
  };

  const handleSaveOllama = async () => {
    if (!onSaveOllama) return;
    const safeUrl = sanitizeExternalUrl(draftOllamaUrl, ['http:', 'https:']);
    if (!safeUrl) {
      setActionError('Enter a valid http:// or https:// server URL.');
      return;
    }
    setIsSavingOllama(true);
    setActionError(null);
    try {
      await onSaveOllama({
        url: draftOllamaUrl.trim(),
        model: draftOllamaModel.trim(),
      });
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Failed to save server settings.');
    } finally {
      setIsSavingOllama(false);
    }
  };

  return (
    <SettingsSection
      title={copy.title}
      description={copy.description}
      icon={icon}
      collapsible={collapsible}
      defaultOpen={defaultOpen}
      testId={testId}
      classNames={{ root: classNames?.root }}
    >
      {typeof enabled === 'boolean' && onEnabledChange ? (
        <div className="qzs-switch-row">
          <div>
            <strong style={{ fontSize: '0.875rem' }}>{copy.masterToggleLabel}</strong>
            <p className="qzs-muted" style={{ margin: '0.1rem 0 0' }}>
              {copy.masterToggleDesc}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label={copy.masterToggleLabel}
            data-testid={`${testId}-master-toggle`}
            onClick={() => onEnabledChange(!enabled)}
            className="qzs-switch"
          >
            <span className="qzs-switch-thumb" />
          </button>
        </div>
      ) : null}

      {!isOnline ? (
        <div role="status" className="qzs-warning-box" data-testid={`${testId}-offline-notice`}>
          {copy.offlineNotice}
        </div>
      ) : null}

      {actionError ? (
        <div role="alert" className="qzs-error-box" data-testid={`${testId}-error`}>
          {actionError}
        </div>
      ) : null}

      {!masterOff ? (
        <div className="qzs-field">
          <label htmlFor={providerSelectId} className="qzs-label">
            {copy.providerLabel}
          </label>
          <select
            id={providerSelectId}
            value={provider}
            data-testid={`${testId}-provider`}
            onChange={(event) => onProviderChange(event.target.value as AiProviderMode)}
            className={joinClassNames('qzs-select', classNames?.select)}
          >
            {availableProviders.map((mode) => (
              <option key={mode} value={mode}>
                {copy.providers[mode]}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {!masterOff && setupMessage ? (
        <p className={joinClassNames('qzs-muted', classNames?.setupMessage)} style={{ margin: 0 }}>
          {setupMessage}
        </p>
      ) : null}

      {showCloudCard && googleAccount ? (
        <div
          data-testid={`${testId}-google-card`}
          className={joinClassNames('qzs-provider-card', classNames?.card)}
        >
          <div className="qzs-row">
            <div>
              <strong style={{ fontSize: '0.875rem' }}>{copy.googleCardTitle}</strong>
              <p className="qzs-muted" style={{ margin: '0.15rem 0 0' }}>
                {googleAccount.isSignedIn
                  ? googleAccount.email || googleAccount.name || copy.googleCardConnected
                  : copy.googleCardDisconnected}
              </p>
            </div>
            <span
              className={joinClassNames(
                'qzs-badge',
                googleAccount.isSignedIn ? 'qzs-badge-success' : undefined,
              )}
            >
              {googleAccount.isSignedIn ? copy.cloudBadge : copy.localBadge}
            </span>
          </div>
          <div className="qzs-actions">
            {googleAccount.isSignedIn ? (
              <>
                {googleAccount.onRefresh ? (
                  <button
                    type="button"
                    disabled={!isOnline || Boolean(googleAccount.isBusy)}
                    data-testid={`${testId}-google-refresh`}
                    onClick={googleAccount.onRefresh}
                    className={joinClassNames('qzs-btn qzs-btn-sm', classNames?.button)}
                  >
                    {copy.googleRefresh}
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={Boolean(googleAccount.isBusy)}
                  data-testid={`${testId}-google-signout`}
                  onClick={googleAccount.onSignOut}
                  className={joinClassNames('qzs-btn qzs-btn-sm', classNames?.button)}
                >
                  {copy.googleSignOut}
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={!isOnline || Boolean(googleAccount.isBusy)}
                data-testid={`${testId}-google-signin`}
                onClick={googleAccount.onSignIn}
                className={joinClassNames('qzs-btn qzs-btn-primary qzs-btn-sm', classNames?.button)}
              >
                {copy.googleSignIn}
              </button>
            )}
          </div>
        </div>
      ) : null}

      {showByokCard ? (
        <div
          data-testid={`${testId}-byok-card`}
          className={joinClassNames('qzs-provider-card', classNames?.card)}
        >
          <strong style={{ fontSize: '0.875rem' }}>{copy.byokTitle}</strong>
          <div className="qzs-field">
            <label htmlFor={byokProviderId} className="qzs-label">
              {copy.byokProviderLabel}
            </label>
            <select
              id={byokProviderId}
              value={activeByokProvider}
              data-testid={`${testId}-byok-provider`}
              onChange={(event) => {
                setSelectedByok(event.target.value);
                setApiKeyInput('');
                setActionError(null);
                onByokProviderChange?.(event.target.value);
              }}
              className={joinClassNames('qzs-select', classNames?.select)}
            >
              {byokProviders.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="qzs-field">
            <label htmlFor={byokKeyId} className="qzs-label">
              {copy.byokKeyLabel}
            </label>
            <input
              id={byokKeyId}
              type="password"
              autoComplete="new-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={apiKeyInput}
              placeholder={copy.byokKeyPlaceholder}
              data-testid={`${testId}-byok-input`}
              onChange={(event) => setApiKeyInput(event.target.value)}
              className={joinClassNames('qzs-input', classNames?.input)}
            />
            {hasByokKey ? (
              <p className="qzs-muted" style={{ margin: '0.2rem 0 0' }}>
                {copy.byokConfiguredHint}
              </p>
            ) : null}
          </div>
          <div className="qzs-actions">
            {onSaveByokKey ? (
              <button
                type="button"
                disabled={isSavingKey || !apiKeyInput.trim()}
                data-testid={`${testId}-byok-save`}
                onClick={() => void handleSaveKey()}
                className={joinClassNames('qzs-btn qzs-btn-primary qzs-btn-sm', classNames?.button)}
              >
                {copy.byokSaveButton}
              </button>
            ) : null}
            {hasByokKey && onClearByokKey ? (
              <button
                type="button"
                disabled={isSavingKey}
                data-testid={`${testId}-byok-clear`}
                onClick={() => void handleClearKey()}
                className={joinClassNames('qzs-btn qzs-btn-sm', classNames?.button)}
              >
                {copy.byokClearButton}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {showOllamaCard ? (
        <div
          data-testid={`${testId}-ollama-card`}
          className={joinClassNames('qzs-provider-card', classNames?.card)}
        >
          <strong style={{ fontSize: '0.875rem' }}>{copy.ollamaTitle}</strong>
          {typeof allowLocalNetwork === 'boolean' && onAllowLocalNetworkChange ? (
            <div className="qzs-switch-row">
              <span style={{ fontSize: '0.8125rem' }}>{copy.localNetworkToggleLabel}</span>
              <button
                type="button"
                role="switch"
                aria-checked={allowLocalNetwork}
                aria-label={copy.localNetworkToggleLabel}
                data-testid={`${testId}-local-network-toggle`}
                onClick={() => onAllowLocalNetworkChange(!allowLocalNetwork)}
                className="qzs-switch"
              >
                <span className="qzs-switch-thumb" />
              </button>
            </div>
          ) : null}
          {onSaveOllama ? (
            <>
              <div className="qzs-field">
                <label htmlFor={ollamaUrlId} className="qzs-label">
                  {copy.ollamaUrlLabel}
                </label>
                <input
                  id={ollamaUrlId}
                  type="url"
                  value={draftOllamaUrl}
                  placeholder="http://localhost:11434"
                  data-testid={`${testId}-ollama-url`}
                  onChange={(event) => setDraftOllamaUrl(event.target.value)}
                  className={joinClassNames('qzs-input', classNames?.input)}
                />
              </div>
              <div className="qzs-field">
                <label htmlFor={ollamaModelId} className="qzs-label">
                  {copy.ollamaModelLabel}
                </label>
                <input
                  id={ollamaModelId}
                  type="text"
                  value={draftOllamaModel}
                  placeholder="llama3.2"
                  data-testid={`${testId}-ollama-model`}
                  onChange={(event) => setDraftOllamaModel(event.target.value)}
                  className={joinClassNames('qzs-input', classNames?.input)}
                />
              </div>
              <div className="qzs-actions">
                <button
                  type="button"
                  disabled={isSavingOllama || !draftOllamaUrl.trim()}
                  data-testid={`${testId}-ollama-save`}
                  onClick={() => void handleSaveOllama()}
                  className={joinClassNames('qzs-btn qzs-btn-primary qzs-btn-sm', classNames?.button)}
                >
                  {copy.ollamaSaveButton}
                </button>
              </div>
            </>
          ) : null}
        </div>
      ) : null}

      {extraContent}
    </SettingsSection>
  );
}
