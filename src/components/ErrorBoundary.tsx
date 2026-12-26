// Shown instead of a blank page if something in the app crashes. Saved data is not touched.

import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryState {
  failed: boolean;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('The app crashed while rendering.', error, info.componentStack);
  }

  render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="min-h-dvh flex items-center justify-center p-6 bg-[#f8f6f0] text-[#231942]">
        <div
          role="alert"
          className="w-full max-w-sm rounded-2xl bg-white border-2 border-[#231942] shadow-[6px_6px_0_#231942] p-6 text-center"
        >
          <h1 className="font-editorial text-2xl font-bold">Something tore the page.</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#5a5075]">
            Your board is still saved in this browser. Reload to pick up where you left off.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 min-h-[44px] px-5 rounded-lg bg-[#ffd166] border-2 border-[#231942] text-sm font-bold"
          >
            Reload the page
          </button>
        </div>
      </main>
    );
  }
}
