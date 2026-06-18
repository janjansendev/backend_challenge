import { ethers } from 'ethers';

describe('MetaMask Wallet Connection', () => {
  // Reset window.ethereum mock before each test
  beforeEach(() => {
    window.ethereum = undefined;
  });

  // MetaMask injects window.ethereum into the browser when installed
  it('detects MetaMask when window.ethereum is available', () => {
    window.ethereum = { isMetaMask: true };
    expect(window.ethereum).toBeDefined();
    expect(window.ethereum.isMetaMask).toBe(true);
  });

  // If MetaMask is not installed, window.ethereum will be undefined
  it('handles MetaMask not being installed', () => {
    expect(window.ethereum).toBeUndefined();
  });

  // Simulate a successful wallet connection returning an address
  it('retrieves wallet address on successful connection', async () => {
    const mockAddress = '0x71C7656EC7ab88b098defB751B7401B5f6d8976F';
    window.ethereum = {
      isMetaMask: true,
      // eth_requestAccounts is the MetaMask method that triggers the connect popup
      request: jest.fn().mockResolvedValue([mockAddress]),
    };

    const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
    expect(accounts[0]).toBe(mockAddress);
    expect(ethers.utils.isAddress(accounts[0])).toBe(true);
  });

  // Simulate user clicking "Reject" on the MetaMask popup
  it('handles user rejecting the connection request', async () => {
    window.ethereum = {
      isMetaMask: true,
      request: jest.fn().mockRejectedValue({ code: 4001, message: 'User rejected the request.' }),
    };

    try {
      await window.ethereum.request({ method: 'eth_requestAccounts' });
    } catch (error) {
      // Error code 4001 is MetaMask's standard rejection code
      expect(error.code).toBe(4001);
      expect(error.message).toBe('User rejected the request.');
    }
  });

  // Validate that returned addresses are proper Ethereum addresses
  it('validates wallet address format using ethers.js', () => {
    const validAddress = '0x71C7656EC7ab88b098defB751B7401B5f6d8976F';
    const invalidAddress = 'not-an-address';

    expect(ethers.utils.isAddress(validAddress)).toBe(true);
    expect(ethers.utils.isAddress(invalidAddress)).toBe(false);
  });

  // MetaMask fires accountsChanged when the user switches accounts
  it('detects account change event', () => {
    const mockHandler = jest.fn();
    window.ethereum = {
      isMetaMask: true,
      request: jest.fn(),
      on: jest.fn((event, handler) => {
        if (event === 'accountsChanged') mockHandler();
      }),
    };

    window.ethereum.on('accountsChanged', mockHandler);
    expect(mockHandler).toHaveBeenCalled();
  });
});
