"use client";

/**
 * Keeps a crash inside the website customizer from taking down the whole
 * Website Management page: shows what failed and lets the admin reopen it.
 * Saved drafts are on the server, so nothing saved is lost.
 */

import React from "react";

interface Props {
  onClose: () => void;
  children: React.ReactNode;
}

interface State {
  error: Error | null;
  attempt: number;
}

export class CustomizerErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null, attempt: 0 };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("Website customizer crashed:", error, info?.componentStack);
  }

  render() {
    const { error, attempt } = this.state;
    if (!error) return <React.Fragment key={attempt}>{this.props.children}</React.Fragment>;
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
          <h3 className="text-sm font-bold text-slate-900">The customizer ran into a problem</h3>
          <p className="mt-1.5 text-xs text-slate-600">
            Your saved draft is safe. Changes that were not applied yet may be lost. Try again, or close and reopen the
            customizer.
          </p>
          <pre className="mt-3 max-h-32 overflow-auto rounded-lg bg-slate-100 p-2.5 text-[11px] text-rose-700 whitespace-pre-wrap">
            {error.message || String(error)}
          </pre>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={this.props.onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => this.setState({ error: null, attempt: attempt + 1 })}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer"
            >
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }
}
