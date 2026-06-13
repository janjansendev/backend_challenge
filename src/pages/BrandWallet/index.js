import React, { useContext, useState } from 'react';

import { MetaMaskConnect } from '../../components/Wallet';
import WalletBalanceDisplay from '../../components/Wallet/WalletBalanceDisplay';
import { PageHeader } from '../../components/PageHeader';
import { ToastContext } from '../../context/ToastContext';
import { useWallet } from '../../context/WalletContext';
import { getNftAnalytics, getConnectedWalletAddress, isWalletConnected, WALLET_REQUIRED_FOR_NFT_MESSAGE } from '../../api/requests/Token';

const getAnalyticsErrorMessage = (error) => {
  if (!error) {
    return 'Failed to load NFT analytics.';
  }

  if (typeof error === 'string') {
    return error;
  }

  if (error.message) {
    return error.message;
  }

  if (error.error && typeof error.error === 'string') {
    return error.error;
  }

  return 'Failed to load NFT analytics.';
};

const BrandWallet = () => {
  const { handleToast } = useContext(ToastContext);
  const { isConnected, formattedAddress, network, chainId } = useWallet();
  const [analytics, setAnalytics] = useState(null);
  const [isLoadingAnalytics, setIsLoadingAnalytics] = useState(false);
  const [analyticsError, setAnalyticsError] = useState(null);

  const handleLoadNftAnalytics = async () => {
    if (!isWalletConnected()) {
      const message = WALLET_REQUIRED_FOR_NFT_MESSAGE;
      setAnalytics(null);
      setAnalyticsError(message);
      handleToast(message, 'warning');
      return;
    }

    setIsLoadingAnalytics(true);
    setAnalyticsError(null);

    try {
      const response = await getNftAnalytics(getConnectedWalletAddress());

      if (response?.error) {
        const message = response.message || 'Failed to load NFT analytics.';
        setAnalytics(null);
        setAnalyticsError(message);
        handleToast(message, 'error');
        return;
      }

      setAnalytics(response.data || null);
      handleToast('NFT analytics loaded.', 'success');
    } catch (error) {
      const message = getAnalyticsErrorMessage(error);
      setAnalytics(null);
      setAnalyticsError(message);
      handleToast(message, 'error');
    } finally {
      setIsLoadingAnalytics(false);
    }
  };

  return (
    <main className="main">
      <PageHeader
        tabs={false}
        currentTab={'My Wallet'}
        title={'My Wallet'}
        description={'Connect your MetaMask wallet to manage your brand assets.'}
      />

      <div className={'nft-content'}>
        <div className="container">
          <div className="brand-wallet-panel">
            <MetaMaskConnect buttonLabel="Connect Wallet" />

            {isConnected && (
              <div className="brand-wallet-summary" data-testid="brand-wallet-summary">
                <ul>
                  <li>
                    <span>Address</span>
                    <strong>{formattedAddress}</strong>
                  </li>
                  <li>
                    <span>Network</span>
                    <strong data-testid="brand-wallet-network">
                      {network?.name || `Chain ${chainId}`}
                    </strong>
                  </li>
                  <li>
                    <span>Chain ID</span>
                    <strong data-testid="brand-wallet-chain-id">{chainId}</strong>
                  </li>
                  <li>
                    <span>Balance</span>
                    <WalletBalanceDisplay variant="inline" testId="brand-wallet-balance" />
                  </li>
                </ul>
              </div>
            )}

            <div className="brand-wallet-analytics">
              <button
                type="button"
                className="btn btn-primary btn-custom brand-wallet-analytics-btn"
                data-testid="brand-wallet-nft-analytics-btn"
                disabled={isLoadingAnalytics}
                onClick={handleLoadNftAnalytics}
              >
                {isLoadingAnalytics ? 'Loading NFT Analytics...' : 'View NFT Analytics'}
              </button>

              {analyticsError && (
                <div className="wallet-alert wallet-alert--error" data-testid="brand-wallet-nft-analytics-error">
                  <p>{analyticsError}</p>
                </div>
              )}

              {analytics && (
                <div className="brand-wallet-summary brand-wallet-analytics-results" data-testid="brand-wallet-nft-analytics">
                  <h4>NFT Analytics</h4>
                  <ul>
                    <li>
                      <span>Total NFTs</span>
                      <strong data-testid="brand-wallet-total-nfts">{analytics.totalNFTs}</strong>
                    </li>
                    <li>
                      <span>Wallet Address</span>
                      <strong data-testid="brand-wallet-user-address">
                        {Array.isArray(analytics.walletAddresses) &&
                        analytics.walletAddresses.length
                          ? analytics.walletAddresses.join(', ')
                          : formattedAddress || getConnectedWalletAddress() || '—'}
                      </strong>
                    </li>
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};

export default BrandWallet;
