import React from 'react';

import { useWallet } from '../../context/WalletContext';

const WalletBalanceDisplay = ({
  testId = 'wallet-balance',
  prefix = '',
  className = '',
  variant = 'block',
}) => {
  const { formattedBalance, nativeSymbol, isLoadingBalance } = useWallet();

  const text =
    formattedBalance != null
      ? `${formattedBalance} ${nativeSymbol}`
      : isLoadingBalance
        ? 'Loading...'
        : `-- ${nativeSymbol}`;

  if (variant === 'inline') {
    return (
      <strong className={className} data-testid={testId}>
        {text}
      </strong>
    );
  }

  return (
    <p className={`wallet-balance ${className}`.trim()} data-testid={testId}>
      {prefix}
      {text}
    </p>
  );
};

export default WalletBalanceDisplay;
