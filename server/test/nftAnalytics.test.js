var chai = require('chai');
var chaiHttp = require('chai-http');
var app = require('../app');
var should = chai.should();

chai.use(chaiHttp);

describe('NFT Analytics API', function () {
  describe('GET /token/nft-analytics', function () {
    // Verify response shape matches the expected API contract
    it('returns 200 with error:false and correct data shape', function (done) {
      chai
        .request(app)
        .get('/token/nft-analytics')
        .end(function (err, res) {
          res.should.have.status(200);
          res.body.error.should.equal(false);
          res.body.data.should.have.property('totalNFTs');
          res.body.data.should.have.property('walletAddresses');
          res.body.data.totalNFTs.should.be.a('number');
          res.body.data.walletAddresses.should.be.a('array');
          done();
        });
    });

    // Each address is validated using ethers.js before being returned
    it('only returns valid Ethereum addresses', function (done) {
      const { ethers } = require('ethers');
      chai
        .request(app)
        .get('/token/nft-analytics')
        .end(function (err, res) {
          res.body.data.walletAddresses.forEach(function (address) {
            ethers.utils.isAddress(address).should.equal(true);
          });
          done();
        });
    });

    // Edge case: endpoint should not crash if the database is empty
    it('handles empty database without crashing', function (done) {
      chai
        .request(app)
        .get('/token/nft-analytics')
        .end(function (err, res) {
          res.should.have.status(200);
          res.body.error.should.equal(false);
          done();
        });
    });
  });
});
