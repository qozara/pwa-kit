// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { PWA_SHELL_ES } from '@qozara/pwa-kit/shell';
import { AiIntelligenceSection } from '@qozara/pwa-kit/ai';

afterEach(() => {
  cleanup();
});

describe('AiIntelligenceSection', () => {
  it('handles master toggle, cloud Google identity card, and offline disabling', () => {
    const onEnabledChange = vi.fn();
    const onProviderChange = vi.fn();
    const onSignIn = vi.fn();
    const onSignOut = vi.fn();

    const { rerender } = render(
      <AiIntelligenceSection
        enabled={true}
        onEnabledChange={onEnabledChange}
        provider="cloud"
        onProviderChange={onProviderChange}
        isOnline={true}
        googleAccount={{
          isSignedIn: false,
          onSignIn,
          onSignOut,
        }}
      />,
    );

    fireEvent.click(screen.getByTestId('qzs-ai-section-google-signin'));
    expect(onSignIn).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('qzs-ai-section-master-toggle'));
    expect(onEnabledChange).toHaveBeenCalledWith(false);

    rerender(
      <AiIntelligenceSection
        enabled={true}
        onEnabledChange={onEnabledChange}
        provider="cloud"
        onProviderChange={onProviderChange}
        isOnline={false}
        googleAccount={{
          isSignedIn: false,
          onSignIn,
          onSignOut,
        }}
      />,
    );

    expect(screen.getByTestId('qzs-ai-section-offline-notice')).toBeTruthy();
    expect(
      (screen.getByTestId('qzs-ai-section-google-signin') as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it('saves and clears BYOK API key cleanly', async () => {
    const onSaveByokKey = vi.fn().mockResolvedValue(undefined);
    const onClearByokKey = vi.fn().mockResolvedValue(undefined);

    render(
      <AiIntelligenceSection
        provider="byok"
        onProviderChange={vi.fn()}
        hasByokKey={true}
        onSaveByokKey={onSaveByokKey}
        onClearByokKey={onClearByokKey}
      />,
    );

    const input = screen.getByTestId('qzs-ai-section-byok-input') as HTMLInputElement;
    expect(input.type).toBe('password');

    fireEvent.change(input, { target: { value: 'sk-test-123' } });
    fireEvent.click(screen.getByTestId('qzs-ai-section-byok-save'));

    await waitFor(() => {
      expect(onSaveByokKey).toHaveBeenCalledWith('google', 'sk-test-123');
    });
    expect(input.value).toBe('');

    fireEvent.click(screen.getByTestId('qzs-ai-section-byok-clear'));
    await waitFor(() => {
      expect(onClearByokKey).toHaveBeenCalledWith('google');
    });
  });

  it('saves Ollama server settings and toggles local network permission', async () => {
    const onAllowLocalNetworkChange = vi.fn();
    const onSaveOllama = vi.fn().mockResolvedValue(undefined);

    render(
      <AiIntelligenceSection
        provider="local"
        onProviderChange={vi.fn()}
        allowLocalNetwork={false}
        onAllowLocalNetworkChange={onAllowLocalNetworkChange}
        ollamaUrl="http://localhost:11434"
        ollamaModel="llama3.2"
        onSaveOllama={onSaveOllama}
      />,
    );

    fireEvent.click(screen.getByTestId('qzs-ai-section-local-network-toggle'));
    expect(onAllowLocalNetworkChange).toHaveBeenCalledWith(true);

    fireEvent.change(screen.getByTestId('qzs-ai-section-ollama-model'), {
      target: { value: 'qwen2.5' },
    });
    fireEvent.click(screen.getByTestId('qzs-ai-section-ollama-save'));

    await waitFor(() => {
      expect(onSaveOllama).toHaveBeenCalledWith({
        url: 'http://localhost:11434',
        model: 'qwen2.5',
      });
    });
  });

  it('clears apiKeyInput when switching BYOK provider, validates Ollama URL, and renders Spanish badges', async () => {
    const { rerender } = render(
      <AiIntelligenceSection
        provider="byok"
        onProviderChange={vi.fn()}
        onSaveByokKey={vi.fn().mockRejectedValue(new Error('save failed'))}
        labels={PWA_SHELL_ES.ai}
      />,
    );

    const input = screen.getByTestId('qzs-ai-section-byok-input') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'gemini-secret' } });
    expect(input.value).toBe('gemini-secret');

    fireEvent.change(screen.getByTestId('qzs-ai-section-byok-provider'), {
      target: { value: 'openai' },
    });
    expect(input.value).toBe('');

    fireEvent.change(input, { target: { value: 'openai-secret' } });
    fireEvent.click(screen.getByTestId('qzs-ai-section-byok-save'));
    expect(await screen.findByText('save failed')).toBeTruthy();

    rerender(
      <AiIntelligenceSection
        provider="cloud"
        onProviderChange={vi.fn()}
        labels={PWA_SHELL_ES.ai}
        googleAccount={{ isSignedIn: true, onSignIn: vi.fn(), onSignOut: vi.fn() }}
      />,
    );
    expect(screen.getByText('Conectado a la nube')).toBeTruthy();

    rerender(
      <AiIntelligenceSection
        provider="local"
        onProviderChange={vi.fn()}
        ollamaUrl="javascript:alert(1)"
        onSaveOllama={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByTestId('qzs-ai-section-ollama-save'));
    expect(screen.getByTestId('qzs-ai-section-error')).toBeTruthy();
  });
});
