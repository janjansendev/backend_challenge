const { Token } = require('../models');
const { ethers } = require('ethers');

module.exports = {
  list(req, res) {
    Token.findAll({})
      .then((tokens) =>
        res.status(201).json({
          error: false,
          data: tokens,
        })
      )
      .catch((error) =>
        res.json({
          error: true,
          message: error,
        })
      );
  },

  add(req, res) {
    const { name, symbol, address } = req.body;

    Token.create({
      name: name,
      symbol: symbol,
      address: address,
    });
  },

  delete(req, res) {
    const { address } = req.body;

    console.log(req.body);

    Token.destroy({
      where: {
        address: address,
      },
    })
      .then((status) =>
        res.status(201).json({
          error: false,
          message: 'token has been deleted',
        })
      )
      .catch((error) =>
        res.json({
          error: true,
          error: error,
        })
      );
  },
  // Returns total NFT count and unique valid Ethereum wallet addresses
  nftAnalytics(req, res) {
    Token.findAll({})
      .then((tokens) => {
        const validAddresses = tokens
          .map((token) => token.address)
          .filter((address) => address && ethers.utils.isAddress(address));

        const uniqueAddresses = [...new Set(validAddresses)];

        res.status(200).json({
          error: false,
          data: {
            totalNFTs: tokens.length,
            walletAddresses: uniqueAddresses,
          },
        });
      })
      .catch((error) =>
        res.status(500).json({
          error: true,
          message: error.message,
        })
      );
  },
};
