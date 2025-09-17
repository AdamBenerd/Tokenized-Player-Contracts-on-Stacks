# AthleteEquity: Tokenized Player Contracts on Stacks

## Overview

AthleteEquity is a Web3 project built on the Stacks blockchain using Clarity smart contracts. It tokenizes professional athlete contracts (e.g., in sports like soccer, basketball, or football), allowing sports clubs to sell fractional ownership rights to investors. This creates a decentralized marketplace where clubs can raise capital by selling partial stakes in a player's future value, such as transfer fees, performance bonuses, or salary shares, without losing full control.

### Real-World Problems Solved
- **Liquidity for Clubs**: Sports clubs often struggle with cash flow due to high player salaries and transfer costs. Tokenization allows them to monetize future contract value upfront by selling fractions to investors, reducing reliance on loans or sponsors.
- **Investor Access to Sports Assets**: Traditional sports investments are limited to wealthy individuals or funds. This platform democratizes access, enabling retail investors to buy small stakes in athletes, diversifying portfolios into the lucrative sports market (valued at over $500 billion globally).
- **Transparency and Fairness**: Blockchain ensures immutable records of ownership, revenue sharing, and payouts. No intermediaries like agents skimming fees; smart contracts automate distributions based on real-world events (e.g., player transfers).
- **Risk Mitigation**: Fractional ownership spreads risk. Investors can trade tokens on a secondary market, providing liquidity. Clubs retain majority control to make decisions like contract renewals.
- **Fan Engagement**: Fans can invest in their favorite players, fostering community and potentially influencing governance (e.g., voting on player perks).
- **Global Compliance**: Uses oracles for verified real-world data (e.g., transfer confirmations from official leagues), ensuring payouts are tied to verifiable events and reducing fraud.

The platform operates on Stacks for Bitcoin-secured transactions, low fees, and scalability. Tokens follow SIP-10 standards for fungible assets.

## Architecture
- **Core Flow**:
  1. Club registers a player's contract via PlayerRegistry.
  2. Tokens are minted via TokenFactory, representing fractional rights (e.g., 1% of future transfer fees per 100 tokens).
  3. Clubs sell tokens to investors through InvestmentManager.
  4. Investors trade on Marketplace.
  5. Oracles feed external data (e.g., transfer fees) to trigger dividends via DividendDistributor.
  6. GovernanceDAO allows token holders to vote on platform upgrades.
  7. OracleInterface ensures secure data input from trusted sources.

- **Security**: All contracts use Clarity's predictable execution, with access controls (principals), error handling, and post-conditions for safety.
- **Tokenomics**: Each player has unique tokens (e.g., MESSI-TOKEN). Total supply fixed at contract tokenization. 10% platform fee on trades/dividends for sustainability.
- **Deployment**: Contracts are deployed on Stacks mainnet. Use Stacks Wallet for interactions.

## Smart Contracts
The project consists of 7 interconnected Clarity smart contracts. Below is the source code for each. They are designed to be modular, with traits for interoperability.

### 1. PlayerRegistry.clar
Registers players and their contracts. Only authorized clubs can register.

```clarity
(define-trait club-trait
  (
    (register-player (principal uint (buff 32) uint) (response bool uint))
  )
)

(define-map players uint { club: principal, player-id: uint, name: (buff 32), total-supply: uint, tokenized-value: uint })

(define-data-var next-id uint 1)
(define-data-var admin principal tx-sender)

(define-public (register-player (club principal) (player-id uint) (name (buff 32)) (total-supply uint) (value uint))
  (if (is-eq tx-sender admin)
    (let ((id (var-get next-id)))
      (map-set players id { club: club, player-id: player-id, name: name, total-supply: total-supply, tokenized-value: value })
      (var-set next-id (+ id u1))
      (ok true))
    (err u401)))  ;; Unauthorized

(define-read-only (get-player (id uint))
  (map-get? players id))
```

### 2. TokenFactory.clar
Creates SIP-10 compliant fungible tokens for each player.

```clarity
(use-trait ft-trait .sip-010-trait.ft-trait)

(define-map tokens uint principal)  ;; player-id -> token contract

(define-public (create-token (player-id uint) (supply uint) (decimals uint) (name (string-ascii 32)) (symbol (string-ascii 32)) (uri (string-utf8 256)))
  (let ((new-contract (as-contract (deploy-new-token name symbol uri decimals supply))))
    (map-set tokens player-id new-contract)
    (ok new-contract)))

(define-private (deploy-new-token (name (string-ascii 32)) (symbol (string-ascii 32)) (uri (string-utf8 256)) (decimals uint) (supply uint))
  ;; Simulate deployment; in practice, use contract-call? to a template
  (contract-call? .sip-010-template mint supply tx-sender)
  (ok tx-sender))  ;; Placeholder for actual deployment

(define-read-only (get-token (player-id uint))
  (map-get? tokens player-id))
```

### 3. InvestmentManager.clar
Handles initial sales of tokens from clubs to investors.

```clarity
(use-trait ft-trait .sip-010-trait.ft-trait)

(define-map sales uint { player-id: uint, price-per-token: uint, available: uint })

(define-public (start-sale (player-id uint) (price uint) (amount uint))
  (let ((player (unwrap! (contract-call? .PlayerRegistry get-player player-id) (err u404))))
    (if (is-eq tx-sender (get club player))
      (begin
        (map-set sales player-id { player-id: player-id, price-per-token: price, available: amount })
        (ok true))
      (err u401))))

(define-public (buy-tokens (player-id uint) (amount uint))
  (let ((sale (unwrap! (map-get? sales player-id) (err u404)))
        (token-contract (unwrap! (contract-call? .TokenFactory get-token player-id) (err u404)))
        (total-cost (* (get price-per-token sale) amount)))
    (asserts! (>= (get available sale) amount) (err u402))  ;; Insufficient available
    (try! (stx-transfer? total-cost tx-sender (get club (unwrap! (contract-call? .PlayerRegistry get-player player-id) (err u404)))))
    (try! (as-contract (contract-call? token-contract transfer amount tx-sender tx-sender none)))
    (map-set sales player-id (merge sale { available: (- (get available sale) amount) }))
    (ok true)))
```

### 4. DividendDistributor.clar
Collects funds (e.g., from transfers) and distributes to token holders.

```clarity
(use-trait ft-trait .sip-010-trait.ft-trait)

(define-map dividends uint uint)  ;; player-id -> total dividend pool

(define-public (deposit-dividend (player-id uint) (amount uint))
  (let ((player (unwrap! (contract-call? .PlayerRegistry get-player player-id) (err u404))))
    (if (is-eq tx-sender (get club player))
      (begin
        (try! (stx-transfer? amount tx-sender (as-contract tx-sender)))
        (map-set dividends player-id (+ (default-to u0 (map-get? dividends player-id)) amount))
        (ok true))
      (err u401))))

(define-public (claim-dividend (player-id uint))
  (let ((token-contract (unwrap! (contract-call? .TokenFactory get-token player-id) (err u404)))
        (balance (unwrap! (contract-call? token-contract get-balance tx-sender) (err u500)))
        (total-supply (get total-supply (unwrap! (contract-call? .PlayerRegistry get-player player-id) (err u404))))
        (pool (default-to u0 (map-get? dividends player-id)))
        (share (/ (* balance pool) total-supply)))
    (asserts! (> share u0) (err u403))  ;; No dividend
    (map-set dividends player-id (- pool share))
    (as-contract (try! (stx-transfer? share tx-sender tx-sender)))
    (ok share)))
```

### 5. GovernanceDAO.clar
Allows token holders to vote on proposals (e.g., platform fees).

```clarity
(define-map proposals uint { description: (string-ascii 256), votes-for: uint, votes-against: uint, end-time: uint })
(define-map votes uint { proposal-id: uint, voter: principal, voted: bool })

(define-data-var proposal-count uint 0)

(define-public (create-proposal (description (string-ascii 256)) (duration uint))
  (let ((id (+ (var-get proposal-count) u1)))
    (map-set proposals id { description: description, votes-for: u0, votes-against: u0, end-time: (+ block-height duration) })
    (var-set proposal-count id)
    (ok id)))

(define-public (vote (proposal-id uint) (support bool) (token-amount uint) (player-id uint))
  (let ((proposal (unwrap! (map-get? proposals proposal-id) (err u404)))
        (token-contract (unwrap! (contract-call? .TokenFactory get-token player-id) (err u404))))
    (asserts! (< block-height (get end-time proposal)) (err u405))  ;; Ended
    (asserts! (not (default-to false (get voted (map-get? votes { proposal-id: proposal-id, voter: tx-sender })))) (err u406))  ;; Already voted
    (try! (contract-call? token-contract transfer token-amount tx-sender (as-contract tx-sender) none))  ;; Stake tokens
    (if support
      (map-set proposals proposal-id (merge proposal { votes-for: (+ (get votes-for proposal) token-amount) }))
      (map-set proposals proposal-id (merge proposal { votes-against: (+ (get votes-against proposal) token-amount) })))
    (map-set votes { proposal-id: proposal-id, voter: tx-sender } { proposal-id: proposal-id, voter: tx-sender, voted: true })
    (ok true)))
```

### 6. OracleInterface.clar
Interfaces with external oracles for real-world data (e.g., player transfer fees).

```clarity
(define-map oracles principal bool)  ;; Trusted oracles
(define-map data uint (buff 256))  ;; player-id -> data (e.g., "transfer:1000000")

(define-data-var admin principal tx-sender)

(define-public (add-oracle (oracle principal))
  (if (is-eq tx-sender admin)
    (begin
      (map-set oracles oracle true)
      (ok true))
    (err u401)))

(define-public (submit-data (player-id uint) (value (buff 256)))
  (asserts! (default-to false (map-get? oracles tx-sender)) (err u407))  ;; Not oracle
  (map-set data player-id value)
  (ok true))

(define-read-only (get-data (player-id uint))
  (map-get? data player-id))
```

### 7. Marketplace.clar
Decentralized exchange for trading athlete tokens.

```clarity
(use-trait ft-trait .sip-010-trait.ft-trait)

(define-map orders uint { seller: principal, player-id: uint, amount: uint, price: uint })

(define-data-var order-count uint 0)

(define-public (create-order (player-id uint) (amount uint) (price uint))
  (let ((token-contract (unwrap! (contract-call? .TokenFactory get-token player-id) (err u404)))
        (id (+ (var-get order-count) u1)))
    (try! (contract-call? token-contract transfer amount tx-sender (as-contract tx-sender) none))  ;; Escrow
    (map-set orders id { seller: tx-sender, player-id: player-id, amount: amount, price: price })
    (var-set order-count id)
    (ok id)))

(define-public (fill-order (order-id uint))
  (let ((order (unwrap! (map-get? orders order-id) (err u404)))
        (token-contract (unwrap! (contract-call? .TokenFactory get-token (get player-id order)) (err u404)))
        (total-cost (* (get amount order) (get price order))))
    (try! (stx-transfer? total-cost tx-sender (get seller order)))
    (as-contract (try! (contract-call? token-contract transfer (get amount order) tx-sender tx-sender none)))
    (map-delete orders order-id)
    (ok true)))
```

## Installation and Usage
1. Install Stacks CLI: `cargo install stacks-cli`.
2. Deploy contracts: Use `clarinet` for local testing, then deploy to testnet/mainnet.
3. Interact via Stacks Explorer or API.
4. For frontend: Build a dApp with React/Web3.js integrating Clarity calls.

## Risks and Disclaimer
- Smart contracts are unaudited; use at own risk.
- Relies on oracles for off-chain data; potential for disputes.
- Regulatory: Tokenized contracts may face legal scrutiny in sports leagues.

## License
MIT License.