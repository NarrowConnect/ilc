import { Component, type ReactNode } from 'react';
import { reloadOnce } from '../fresh';

/**
 * Tela que quebrou não vira tela em branco. O caso comum é o app aberto durante uma atualização: a parte
 * que faltava baixar mudou de nome, e só recarregar resolve. Recarrega uma vez; se repetir, mostra o botão.
 */
export class Crash extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  /** Tela antiga com servidor novo também quebra assim: a primeira falha recarrega sozinha. */
  override componentDidCatch() {
    if (navigator.onLine) reloadOnce();
  }
  override render() {
    if (!this.state.broken) return this.props.children;
    return (
      <main className="center-page">
        <div className="load-fail" role="alert">
          <p>Esta tela não abriu. Confira a internet e tente de novo.</p>
          <button className="btn btn-secondary" onClick={() => location.reload()}>
            Tentar de novo
          </button>
        </div>
      </main>
    );
  }
}
