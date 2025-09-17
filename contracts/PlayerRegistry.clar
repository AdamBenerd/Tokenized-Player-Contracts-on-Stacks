;; player-registry.clar

(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-MAX-VALUE u101)
(define-constant ERR-INVALID-CONTRACT-DURATION u102)
(define-constant ERR-INVALID-POSITION u103)
(define-constant ERR-INVALID-PERFORMANCE-RATING u104)
(define-constant ERR-INVALID-AGE u105)
(define-constant ERR-PLAYER-ALREADY-EXISTS u106)
(define-constant ERR-PLAYER-NOT-FOUND u107)
(define-constant ERR-INVALID-TIMESTAMP u108)
(define-constant ERR-AUTHORITY-NOT-VERIFIED u109)
(define-constant ERR-INVALID-MIN-VALUE u110)
(define-constant ERR-INVALID-TRANSFER-FEE u111)
(define-constant ERR-PLAYER-UPDATE-NOT-ALLOWED u112)
(define-constant ERR-INVALID-UPDATE-PARAM u113)
(define-constant ERR-MAX-PLAYERS-EXCEEDED u114)
(define-constant ERR-INVALID-PLAYER-TYPE u115)
(define-constant ERR-INVALID-INJURY-RISK u116)
(define-constant ERR-INVALID-CONTRACT-STATUS u117)
(define-constant ERR-INVALID-NATIONALITY u118)
(define-constant ERR-INVALID-CURRENCY u119)
(define-constant ERR-INVALID-STATUS u120)

(define-data-var next-player-id uint u0)
(define-data-var max-players uint u1000)
(define-data-var registration-fee uint u1000)
(define-data-var authority-contract (optional principal) none)

(define-map players
  uint
  {
    name: (string-utf8 100),
    club: principal,
    contract-duration: uint,
    position: (string-utf8 50),
    performance-rating: uint,
    age: uint,
    timestamp: uint,
    registrant: principal,
    player-type: (string-utf8 50),
    injury-risk: uint,
    contract-status: (string-utf8 50),
    nationality: (string-utf8 100),
    currency: (string-utf8 20),
    status: bool,
    min-value: uint,
    transfer-fee: uint,
    total-supply: uint,
    tokenized-value: uint
  }
)

(define-map players-by-name
  (string-utf8 100)
  uint)

(define-map player-updates
  uint
  {
    update-name: (string-utf8 100),
    update-contract-duration: uint,
    update-performance-rating: uint,
    update-timestamp: uint,
    updater: principal
  }
)

(define-read-only (get-player (id uint))
  (map-get? players id)
)

(define-read-only (get-player-updates (id uint))
  (map-get? player-updates id)
)

(define-read-only (is-player-registered (name (string-utf8 100)))
  (is-some (map-get? players-by-name name))
)

(define-private (validate-name (name (string-utf8 100)))
  (if (and (> (len name) u0) (<= (len name) u100))
      (ok true)
      (err ERR-INVALID-UPDATE-PARAM))
)

(define-private (validate-contract-duration (duration uint))
  (if (and (> duration u0) (<= duration u10))
      (ok true)
      (err ERR-INVALID-CONTRACT-DURATION))
)

(define-private (validate-position (pos (string-utf8 50)))
  (if (or (is-eq pos "forward") (is-eq pos "midfielder") (is-eq pos "defender") (is-eq pos "goalkeeper"))
      (ok true)
      (err ERR-INVALID-POSITION))
)

(define-private (validate-performance-rating (rating uint))
  (if (and (>= rating u0) (<= rating u100))
      (ok true)
      (err ERR-INVALID-PERFORMANCE-RATING))
)

(define-private (validate-age (age uint))
  (if (and (>= age u16) (<= age u40))
      (ok true)
      (err ERR-INVALID-AGE))
)

(define-private (validate-timestamp (ts uint))
  (if (>= ts block-height)
      (ok true)
      (err ERR-INVALID-TIMESTAMP))
)

(define-private (validate-player-type (type (string-utf8 50)))
  (if (or (is-eq type "professional") (is-eq type "amateur") (is-eq type "youth"))
      (ok true)
      (err ERR-INVALID-PLAYER-TYPE))
)

(define-private (validate-injury-risk (risk uint))
  (if (<= risk u50)
      (ok true)
      (err ERR-INVALID-INJURY-RISK))
)

(define-private (validate-contract-status (status (string-utf8 50)))
  (if (or (is-eq status "active") (is-eq status "expired") (is-eq status "suspended"))
      (ok true)
      (err ERR-INVALID-CONTRACT-STATUS))
)

(define-private (validate-nationality (nat (string-utf8 100)))
  (if (and (> (len nat) u0) (<= (len nat) u100))
      (ok true)
      (err ERR-INVALID-NATIONALITY))
)

(define-private (validate-currency (cur (string-utf8 20)))
  (if (or (is-eq cur "STX") (is-eq cur "USD") (is-eq cur "BTC"))
      (ok true)
      (err ERR-INVALID-CURRENCY))
)

(define-private (validate-min-value (min uint))
  (if (> min u0)
      (ok true)
      (err ERR-INVALID-MIN-VALUE))
)

(define-private (validate-transfer-fee (fee uint))
  (if (>= fee u0)
      (ok true)
      (err ERR-INVALID-TRANSFER-FEE))
)

(define-private (validate-principal (p principal))
  (if (not (is-eq p 'SP000000000000000000002Q6VF78))
      (ok true)
      (err ERR-NOT-AUTHORIZED))
)

(define-public (set-authority-contract (contract-principal principal))
  (begin
    (try! (validate-principal contract-principal))
    (asserts! (is-none (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set authority-contract (some contract-principal))
    (ok true)
  )
)

(define-public (set-max-players (new-max uint))
  (begin
    (asserts! (> new-max u0) (err ERR-MAX-PLAYERS-EXCEEDED))
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set max-players new-max)
    (ok true)
  )
)

(define-public (set-registration-fee (new-fee uint))
  (begin
    (asserts! (>= new-fee u0) (err ERR-INVALID-UPDATE-PARAM))
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set registration-fee new-fee)
    (ok true)
  )
)

(define-public (register-player
  (player-name (string-utf8 100))
  (club principal)
  (contract-duration uint)
  (position (string-utf8 50))
  (performance-rating uint)
  (age uint)
  (player-type (string-utf8 50))
  (injury-risk uint)
  (contract-status (string-utf8 50))
  (nationality (string-utf8 100))
  (currency (string-utf8 20))
  (min-value uint)
  (transfer-fee uint)
  (total-supply uint)
  (tokenized-value uint)
)
  (let (
        (next-id (var-get next-player-id))
        (current-max (var-get max-players))
        (authority (var-get authority-contract))
      )
    (asserts! (< next-id current-max) (err ERR-MAX-PLAYERS-EXCEEDED))
    (try! (validate-name player-name))
    (try! (validate-contract-duration contract-duration))
    (try! (validate-position position))
    (try! (validate-performance-rating performance-rating))
    (try! (validate-age age))
    (try! (validate-player-type player-type))
    (try! (validate-injury-risk injury-risk))
    (try! (validate-contract-status contract-status))
    (try! (validate-nationality nationality))
    (try! (validate-currency currency))
    (try! (validate-min-value min-value))
    (try! (validate-transfer-fee transfer-fee))
    (asserts! (is-none (map-get? players-by-name player-name)) (err ERR-PLAYER-ALREADY-EXISTS))
    (let ((authority-recipient (unwrap! authority (err ERR-AUTHORITY-NOT-VERIFIED))))
      (try! (stx-transfer? (var-get registration-fee) tx-sender authority-recipient))
    )
    (map-set players next-id
      {
        name: player-name,
        club: club,
        contract-duration: contract-duration,
        position: position,
        performance-rating: performance-rating,
        age: age,
        timestamp: block-height,
        registrant: tx-sender,
        player-type: player-type,
        injury-risk: injury-risk,
        contract-status: contract-status,
        nationality: nationality,
        currency: currency,
        status: true,
        min-value: min-value,
        transfer-fee: transfer-fee,
        total-supply: total-supply,
        tokenized-value: tokenized-value
      }
    )
    (map-set players-by-name player-name next-id)
    (var-set next-player-id (+ next-id u1))
    (print { event: "player-registered", id: next-id })
    (ok next-id)
  )
)

(define-public (update-player
  (player-id uint)
  (update-name (string-utf8 100))
  (update-contract-duration uint)
  (update-performance-rating uint)
)
  (let ((player (map-get? players player-id)))
    (match player
      p
        (begin
          (asserts! (is-eq (get registrant p) tx-sender) (err ERR-NOT-AUTHORIZED))
          (try! (validate-name update-name))
          (try! (validate-contract-duration update-contract-duration))
          (try! (validate-performance-rating update-performance-rating))
          (let ((existing (map-get? players-by-name update-name)))
            (match existing
              existing-id
                (asserts! (is-eq existing-id player-id) (err ERR-PLAYER-ALREADY-EXISTS))
              (begin true)
            )
          )
          (let ((old-name (get name p)))
            (if (is-eq old-name update-name)
                (ok true)
                (begin
                  (map-delete players-by-name old-name)
                  (map-set players-by-name update-name player-id)
                  (ok true)
                )
            )
          )
          (map-set players player-id
            {
              name: update-name,
              club: (get club p),
              contract-duration: update-contract-duration,
              position: (get position p),
              performance-rating: update-performance-rating,
              age: (get age p),
              timestamp: block-height,
              registrant: (get registrant p),
              player-type: (get player-type p),
              injury-risk: (get injury-risk p),
              contract-status: (get contract-status p),
              nationality: (get nationality p),
              currency: (get currency p),
              status: (get status p),
              min-value: (get min-value p),
              transfer-fee: (get transfer-fee p),
              total-supply: (get total-supply p),
              tokenized-value: (get tokenized-value p)
            }
          )
          (map-set player-updates player-id
            {
              update-name: update-name,
              update-contract-duration: update-contract-duration,
              update-performance-rating: update-performance-rating,
              update-timestamp: block-height,
              updater: tx-sender
            }
          )
          (print { event: "player-updated", id: player-id })
          (ok true)
        )
      (err ERR-PLAYER-NOT-FOUND)
    )
  )
)

(define-public (get-player-count)
  (ok (var-get next-player-id))
)

(define-public (check-player-existence (name (string-utf8 100)))
  (ok (is-player-registered name))
)