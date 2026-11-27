import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) {
          friendly = `${parsed.error} (${parsed.operationType || 'operation'} on ${parsed.path || 'database'})`;
        }
      } catch {
        // non-json error
      }
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FFFDF8] text-[#1F1A16] p-6">
          <div className="max-w-md w-full bg-[#F3EBDD] border border-black/10 rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold">Something went wrong</h2>
            <p className="text-sm text-[#6B5E52] break-words">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2.5 text-sm font-medium rounded-lg bg-[#7A4E2D] text-[#FFFDF8] hover:opacity-90 transition-opacity"
            >
              Reload DHR Bazar
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
