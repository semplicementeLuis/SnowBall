import { Component, type ErrorInfo, type ReactNode } from 'react';
import { FestiveButton, FestiveCard } from './FestiveUI';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Snowglobe UI error caught by ErrorBoundary:', error, info.componentStack);
  }

  override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b1c48] p-4">
        <FestiveCard className="w-full max-w-md text-center" hollyPosition="right">
          <div className="px-6 pb-6 pt-3">
            <h1 className="font-display text-2xl font-bold text-[#381E11]">
              The snowglobe shook too hard
            </h1>
            <p className="mt-2 text-xs font-bold leading-relaxed text-[#7C4E32]">
              Something interrupted the winter scene. Reload to reset cleanly.
            </p>
            <FestiveButton
              type="button"
              variant="primary"
              onClick={() => window.location.reload()}
              className="mt-5 w-full py-3 text-base"
            >
              Reload Snowglobe
            </FestiveButton>
          </div>
        </FestiveCard>
      </div>
    );
  }
}
