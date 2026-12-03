import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = 'Ocurrió un problema inesperado al mostrar la aplicación.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string };
      if (parsed?.error) {
        if (parsed.error.toLowerCase().includes('permission')) {
          message =
            'No tienes permisos para acceder o modificar esta información en Firestore. Verifica que hayas iniciado sesión con tu cuenta correcta.';
        } else {
          message = `Error de sincronización con la base de datos: ${parsed.error}`;
        }
      }
    } catch {
      if (error.message) {
        message = error.message;
      }
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary capturó un error:', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F8F5] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#DCE4DA] rounded-2xl p-8 text-center">
            <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto mb-5">
              <AlertTriangle className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-bold text-[#142018] mb-2">
              Algo no salió como esperábamos
            </h1>
            <p className="text-[15px] text-[#55665B] leading-relaxed mb-6">{this.state.message}</p>
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#1B6B42] text-white font-semibold hover:bg-[#145332] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B42] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Recargar página</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
