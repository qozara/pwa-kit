// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import {
  SettingsShell,
  SettingsSection,
  UserIdentityCard,
  AppearanceLanguageSection,
  AboutUpdatesSection,
  PwaErrorBoundary,
  ConfirmDialogProvider,
  useConfirmDialog,
  OnlineRequiredDialog,
} from '@qozara/pwa-kit/shell';

afterEach(() => {
  cleanup();
});

function CrashComponent({ message }: { message: string }): never {
  throw new Error(message);
}

function ConfirmTestHarness({
  onResult,
}: {
  onResult: (value: boolean | 'alert-done') => void;
}) {
  const { confirm, alert } = useConfirmDialog();
  return (
    <div>
      <button
        type="button"
        onClick={() => {
          void confirm({
            title: 'Delete item?',
            description: 'This cannot be undone.',
            variant: 'danger',
          }).then(onResult);
        }}
      >
        Open Confirm
      </button>
      <button
        type="button"
        onClick={() => {
          void alert({
            title: 'Heads up',
            description: 'Saved locally.',
          }).then(() => onResult('alert-done'));
        }}
      >
        Open Alert
      </button>
    </div>
  );
}

describe('Core shell components', () => {
  it('renders SettingsShell variants (modal, drawer, page) and closes on Escape', () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <SettingsShell variant="modal" isOpen={true} onClose={onClose} title="Settings">
        <p>Body content</p>
      </SettingsShell>,
    );

    expect(screen.getByTestId('qzs-settings-shell').getAttribute('data-variant')).toBe('modal');
    expect(screen.getByRole('dialog')).toBeTruthy();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(
      <SettingsShell variant="drawer" isOpen={true} onClose={onClose} title="Settings">
        <p>Drawer content</p>
      </SettingsShell>,
    );
    expect(screen.getByTestId('qzs-settings-shell').getAttribute('data-variant')).toBe('drawer');

    rerender(
      <SettingsShell variant="page" title="Profile">
        <p>Page content</p>
      </SettingsShell>,
    );
    expect(screen.getByTestId('qzs-settings-shell').getAttribute('data-variant')).toBe('page');
    expect(screen.getByRole('region')).toBeTruthy();
  });

  it('toggles collapsible SettingsSection', () => {
    render(
      <SettingsSection
        title="Advanced"
        description="Extra options"
        collapsible
        defaultOpen={false}
        testId="adv-sec"
      >
        <p>Hidden initially</p>
      </SettingsSection>,
    );

    expect(screen.queryByText('Hidden initially')).toBeNull();
    fireEvent.click(screen.getByText('Extra options'));
    expect(screen.getByText('Hidden initially')).toBeTruthy();
    fireEvent.click(screen.getByTestId('adv-sec-toggle'));
    expect(screen.queryByText('Hidden initially')).toBeNull();
  });

  it('renders UserIdentityCard with safe avatar URL and sign-in/out actions', () => {
    const onSignOut = vi.fn();
    const onSignIn = vi.fn();
    const { rerender } = render(
      <UserIdentityCard
        name="Ada Lovelace"
        email="ada@example.com"
        avatarUrl="javascript:alert(1)"
        isConnected={true}
        onSignOut={onSignOut}
      />,
    );

    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText('AL')).toBeTruthy();
    fireEvent.click(screen.getByTestId('qzs-user-identity-card-signout'));
    expect(onSignOut).toHaveBeenCalledTimes(1);

    rerender(<UserIdentityCard isConnected={false} onSignIn={onSignIn} />);
    fireEvent.click(screen.getByTestId('qzs-user-identity-card-signin'));
    expect(onSignIn).toHaveBeenCalledTimes(1);
  });

  it('updates theme and language in AppearanceLanguageSection', () => {
    const onThemeChange = vi.fn();
    const onLocaleChange = vi.fn();
    render(
      <AppearanceLanguageSection
        theme="dark"
        onThemeChange={onThemeChange}
        locale="en"
        onLocaleChange={onLocaleChange}
      />,
    );

    fireEvent.click(screen.getByTestId('qzs-appearance-section-theme-light'));
    expect(onThemeChange).toHaveBeenCalledWith('light');

    fireEvent.change(screen.getByTestId('qzs-appearance-section-locale'), {
      target: { value: 'es' },
    });
    expect(onLocaleChange).toHaveBeenCalledWith('es');
  });

  it('sanitizes links and renders updateControl slot in AboutUpdatesSection', () => {
    render(
      <AboutUpdatesSection
        appName="Quodo"
        appId="quodo"
        version="1.2.3"
        supportEmail="help@qozara.org"
        licenseUrl="javascript:alert(1)"
        updateControl={<button type="button">Check Update</button>}
      />,
    );

    expect(screen.getByText('Quodo')).toBeTruthy();
    expect(screen.getByText('Version 1.2.3')).toBeTruthy();
    expect(screen.getByText('Check Update')).toBeTruthy();
    expect(screen.getByText('Privacy Policy').getAttribute('href')).toBe(
      'https://qozara.org/legal/quodo/privacy.html',
    );
    expect(screen.getByText('Terms of Service').getAttribute('href')).toBe(
      'https://qozara.org/legal/quodo/tos.html',
    );
    expect(screen.getByText('Support').getAttribute('href')).toBe('mailto:help@qozara.org');
    expect(screen.queryByText('License')).toBeNull();
  });

  it('distinguishes auth reset vs generic reload in PwaErrorBoundary', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onAuthErrorReset = vi.fn();
    const onReload = vi.fn();

    const { rerender } = render(
      <PwaErrorBoundary onAuthErrorReset={onAuthErrorReset} onReload={onReload}>
        <CrashComponent message="401 invalid token" />
      </PwaErrorBoundary>,
    );

    expect(screen.getByTestId('qzs-error-boundary-reset-auth')).toBeTruthy();
    fireEvent.click(screen.getByTestId('qzs-error-boundary-reset-auth'));
    expect(onAuthErrorReset).toHaveBeenCalledTimes(1);

    rerender(
      <PwaErrorBoundary key="generic" onAuthErrorReset={onAuthErrorReset} onReload={onReload}>
        <CrashComponent message="boom" />
      </PwaErrorBoundary>,
    );
    fireEvent.click(screen.getByTestId('qzs-error-boundary-reload'));
    expect(onReload).toHaveBeenCalledTimes(1);
    consoleErrorSpy.mockRestore();
  });

  it('resolves ConfirmDialogProvider confirm(true/false) and alert()', async () => {
    const onResult = vi.fn();
    render(
      <ConfirmDialogProvider>
        <ConfirmTestHarness onResult={onResult} />
      </ConfirmDialogProvider>,
    );

    fireEvent.click(screen.getByText('Open Confirm'));
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    fireEvent.click(screen.getByTestId('qzs-confirm-accept'));
    await waitFor(() => expect(onResult).toHaveBeenCalledWith(true));

    fireEvent.click(screen.getByText('Open Confirm'));
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(onResult).toHaveBeenCalledWith(false));

    fireEvent.click(screen.getByText('Open Alert'));
    fireEvent.click(screen.getByTestId('qzs-confirm-accept'));
    await waitFor(() => expect(onResult).toHaveBeenCalledWith('alert-done'));
  });

  it('handles arrow-key navigation on AppearanceLanguageSection radiogroup', () => {
    const onThemeChange = vi.fn();
    render(
      <AppearanceLanguageSection
        theme="system"
        onThemeChange={onThemeChange}
        locale="en"
        onLocaleChange={vi.fn()}
      />,
    );

    const sysRadio = screen.getByTestId('qzs-appearance-section-theme-system');
    fireEvent.keyDown(sysRadio, { key: 'ArrowRight' });
    expect(onThemeChange).toHaveBeenCalledWith('light');
    fireEvent.keyDown(sysRadio, { key: 'End' });
    expect(onThemeChange).toHaveBeenCalledWith('dark');
  });

  it('closes only the topmost overlay when Escape is pressed on nested dialogs', async () => {
    const onSettingsClose = vi.fn();
    function NestedTrigger() {
      const { confirm } = useConfirmDialog();
      return (
        <button
          type="button"
          onClick={() => {
            void confirm({ title: 'Confirm?', description: 'Nested dialog' });
          }}
        >
          Trigger Nested
        </button>
      );
    }

    render(
      <ConfirmDialogProvider>
        <SettingsShell variant="modal" isOpen={true} onClose={onSettingsClose} title="Settings">
          <NestedTrigger />
        </SettingsShell>
      </ConfirmDialogProvider>,
    );

    fireEvent.click(screen.getByText('Trigger Nested'));
    expect(screen.getByTestId('qzs-confirm-dialog')).toBeTruthy();

    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('qzs-confirm-dialog')).toBeNull());
    expect(onSettingsClose).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onSettingsClose).toHaveBeenCalledTimes(1);
  });

  it('rejects whitespace supportEmail and traversal appId in AboutUpdatesSection', () => {
    render(
      <AboutUpdatesSection
        appName="Quodo"
        appId=".."
        supportEmail="   "
      />,
    );
    expect(screen.queryByText('Support')).toBeNull();
    expect(screen.queryByText('Privacy Policy')).toBeNull();
    expect(screen.queryByText('Terms of Service')).toBeNull();
  });

  it('renders and dismisses OnlineRequiredDialog', () => {
    const onClose = vi.fn();
    render(<OnlineRequiredDialog isOpen={true} onClose={onClose} />);
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    fireEvent.click(screen.getByTestId('qzs-online-required-dialog-ok'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
