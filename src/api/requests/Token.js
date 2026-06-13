import Api from '../Api';
import { WALLET_STORAGE_KEY } from '../../wallet/constants';
import { isManuallyDisconnected, loadPersistedWalletState } from '../../wallet/walletUtils';

export const WALLET_REQUIRED_FOR_NFT_MESSAGE =
  'Please connect your MetaMask wallet before creating or updating NFTs.';

export const getConnectedWalletAddress = () => {
  if (isManuallyDisconnected()) {
    return null;
  }

  const wallet = loadPersistedWalletState(WALLET_STORAGE_KEY);
  return wallet?.address || null;
};

export const isWalletConnected = () => Boolean(getConnectedWalletAddress());

export const getNftAnalytics = async (walletAddress) =>
  await Api.http({
    method: 'get',
    url: '/token/nft-analytics',
    query: { walletAddress },
  });

export const recordNftAnalytics = async ({
  walletAddress,
  name,
  symbol,
  action,
  nftId,
}) =>
  await Api.http({
    method: 'post',
    url: '/token/nft-analytics',
    body: {
      walletAddress,
      name,
      symbol,
      action,
      nftId,
    },
  });
