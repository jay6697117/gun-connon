import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected runtime error',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('GATEFRONT ErrorBoundary caught:', error);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 bg-[#081738] text-white flex items-center justify-center p-6">
          <div className="w-full max-w-[440px] rounded-2xl bg-[#10285c] border-[3px] border-[#061026] shadow-[0_8px_0_#061026] p-6 text-center">
            <h1 className="font-display font-black text-2xl text-amber-300 royal-text-stroke">
              系统通信异常 / Connection Notice
            </h1>
            <p className="mt-3 text-xs text-sky-100/90 leading-relaxed break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 px-6 py-3 rounded-xl bg-[#facc15] text-[#0b1838] font-display font-black text-sm border-[3px] border-[#061026] shadow-[0_4px_0_#b45309] cursor-pointer"
            >
              重新加载 / Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
