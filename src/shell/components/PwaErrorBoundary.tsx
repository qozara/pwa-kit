import { Component, type ErrorInfo, type ReactNode } from 'react';
import { PWA_SHELL_EN, type PwaShellLabels } from '../i18n/en.js';
import { joinClassNames, type SlotClassNames } from '../types.js';

export type PwaErrorBoundaryClassNames = SlotClassNames<'root' | 'card' | 'title' | 'description' | 'button'>;

export interface PwaErrorBoundaryProps {
  children: ReactNode;
  isAuthError?: (error: Error) => boolean;
  onAuthErrorReset?: () => void;
  onError?: (error: Error, info: ErrorInfo) => void;
  onReload?: () => void;
  fallback?: ReactNode | ((error: Error, reset: () => void) => ReactNode);
  labels?: Partial<PwaShellLabels['errorBoundary']>;
  classNames?: PwaErrorBoundaryClassNames;
}

interface PwaErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

function defaultIsAuthError(error: Error): boolean {
  const message = error.message.toLowerCase();
  return message.includes('401') || message.includes('unauthorized') || message.includes('token');
}

export class PwaErrorBoundary extends Component<PwaErrorBoundaryProps, PwaErrorBoundaryState> {
  public state: PwaErrorBoundaryState = { hasError: false, error: null };

  public static getDerivedStateFromError(error: Error): PwaErrorBoundaryState {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    this.props.onError?.(error, info);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, error: null });
  };

  private handleReload = (): void => {
    if (this.props.onReload) {
      this.props.onReload();
      return;
    }
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  public render(): ReactNode {
    if (!this.state.hasError || !this.state.error) {
      return this.props.children;
    }

    if (typeof this.props.fallback === 'function') {
      return this.props.fallback(this.state.error, this.handleReset);
    }
    if (this.props.fallback !== undefined) {
      return this.props.fallback;
    }

    const copy = { ...PWA_SHELL_EN.errorBoundary, ...this.props.labels };
    const matcher = this.props.isAuthError ?? defaultIsAuthError;
    const authFailure = matcher(this.state.error) && Boolean(this.props.onAuthErrorReset);

    return (
      <div
        role="alert"
        data-testid="qzs-error-boundary"
        className={joinClassNames('qzs-recovery', this.props.classNames?.root)}
      >
        <div className={joinClassNames('qzs-recovery-card', this.props.classNames?.card)}>
          <h1 className={joinClassNames('qzs-dialog-title', this.props.classNames?.title)}>
            {authFailure ? copy.authTitle : copy.title}
          </h1>
          <p className={joinClassNames('qzs-dialog-desc', this.props.classNames?.description)}>
            {authFailure ? copy.authDescription : copy.description}
          </p>
          <div className="qzs-dialog-actions">
            {authFailure ? (
              <button
                type="button"
                data-testid="qzs-error-boundary-reset-auth"
                onClick={() => {
                  this.props.onAuthErrorReset?.();
                  this.handleReset();
                }}
                className={joinClassNames('qzs-btn qzs-btn-primary', this.props.classNames?.button)}
              >
                {copy.resetAuthButton}
              </button>
            ) : (
              <button
                type="button"
                data-testid="qzs-error-boundary-reload"
                onClick={this.handleReload}
                className={joinClassNames('qzs-btn qzs-btn-primary', this.props.classNames?.button)}
              >
                {copy.reloadButton}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}
