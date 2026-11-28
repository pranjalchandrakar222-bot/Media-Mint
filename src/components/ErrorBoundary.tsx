import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'अप्रत्याशित त्रुटि हुई।',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('MediaMintNews UI Boundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F4F6FA] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 shadow-sm text-center">
            <h1 className="text-xl font-bold text-[#0D1B3E]">
              MediaMintNews — तकनीकी सूचना
            </h1>
            <p className="text-sm text-slate-600 mt-2">
              पृष्ठ लोड करने में अस्थायी समस्या आई है। कृपया पृष्ठ को पुनः लोड करें।
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 px-5 py-2.5 text-sm font-semibold bg-[#D90429] text-white rounded-lg hover:bg-[#B80322] transition-colors"
            >
              पुनः लोड करें
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
