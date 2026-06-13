import React, { useContext } from 'react';

import { ToastContext } from '../../context/ToastContext';
import { useWallet, WALLET_ERROR_CODES, WALLET_STATUS } from '../../context/WalletContext';

const MetaMaskConnect = ({
  buttonLabel = 'Connect Wallet',
  disconnectLabel = 'Disconnect',
  className = '',
  onConnected,
  onDisconnected,
}) => {
  const { handleToast } = useContext(ToastContext);
  const {
    status,
    error,
    isRestoring,
    isConnected,
    isMetaMaskAvailable,
    connect,
    disconnect,
    clearError,
    clearNetworkSwitch,
  } = useWallet();

  const handleConnect = async () => {
    clearError();
    clearNetworkSwitch();

    if (!isMetaMaskAvailable) {
      handleToast(
        'No Ethereum wallet detected. Please install MetaMask extension.',
        'error'
      );
      return;
    }

    try {
      const state = await connect();
      handleToast('Wallet connected successfully.', 'success');
      onConnected?.(state);
    } catch (err) {
      if (err.code === WALLET_ERROR_CODES.USER_REJECTED) {
        handleToast('Connection request was rejected.', 'warning');
      } else if (err.code === WALLET_ERROR_CODES.NOT_INSTALLED) {
        handleToast(err.message, 'error');
      } else {
        handleToast(err.message || 'Failed to connect wallet.', 'error');
      }
    }
  };

  const handleDisconnect = async () => {
    try {
      await disconnect();
      handleToast('Wallet disconnected.', 'info');
      onDisconnected?.();
    } catch {
      handleToast('Failed to disconnect wallet.', 'error');
    }
  };

  if (isRestoring) {
    return (
      <div className={`metamask-connect ${className}`} data-testid="metamask-connect">
        <p className="wallet-status-text">Loading wallet...</p>
      </div>
    );
  }

  return (
    <div className={`metamask-connect ${className}`} data-testid="metamask-connect">
      {!isMetaMaskAvailable && (
        <div className="wallet-alert wallet-alert--error" data-testid="wallet-not-installed">
          <p>
            MetaMask is not installed.{' '}
            <a
              href="https://metamask.io/download/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Install MetaMask
            </a>
          </p>
        </div>
      )}

      {error && (
        <div className="wallet-alert wallet-alert--error" data-testid="wallet-error">
          <p>{error.message}</p>
        </div>
      )}

      {isConnected ? (
        <button
          type="button"
          className="btn btn-primary btn-custom wallet-disconnect-btn"
          data-testid="wallet-disconnect-btn"
          onClick={handleDisconnect}
        >
          {disconnectLabel}
        </button>
      ) : (
        <button
          type="button"
          className="btn btn-primary btn-custom wallet-connect-btn"
          data-testid="wallet-connect-btn"
          disabled={status === WALLET_STATUS.CONNECTING}
          onClick={handleConnect}
        >
          {status === WALLET_STATUS.CONNECTING ? 'Connecting...' : buttonLabel}
        </button>
      )}
    </div>
  );
};

export default MetaMaskConnect;
