(define-constant ERR-INVALID-CAMPAIGN u100)
(define-constant ERR-INSUFFICIENT-AMOUNT u101)
(define-constant ERR-DONATION-FAILED u102)
(define-constant ERR-NOT-AUTHORIZED u103)
(define-constant ERR-DONATION-NOT-FOUND u104)
(define-constant ERR-INVALID-STATUS u105)
(define-constant ERR-REFUND-NOT-ALLOWED u106)
(define-constant ERR-INVALID-TIMESTAMP u107)
(define-constant ERR-AUTHORITY-NOT-VERIFIED u108)
(define-constant ERR-INVALID-MIN-DONATION u109)
(define-constant ERR-INVALID-MAX-DONATION u110)
(define-constant ERR-DONATION-UPDATE-NOT-ALLOWED u111)
(define-constant ERR-INVALID-UPDATE-PARAM u112)
(define-constant ERR-MAX-DONATIONS-EXCEEDED u113)
(define-constant ERR-INVALID-DONATION-TYPE u114)
(define-constant ERR-INVALID-CURRENCY u115)
(define-constant ERR-INVALID-MEMO-LENGTH u116)
(define-constant ERR-INVALID-RECURRENCE u117)
(define-constant ERR-INVALID-ANONYMOUS-STATUS u118)
(define-constant ERR-INVALID-REFUND-PERCENT u119)
(define-constant ERR-INVALID-LOCATION u120)
(define-constant ERR-INVALID-DONOR u121)
(define-constant ERR-CAMPAIGN-PAUSED u122)
(define-constant ERR-DONATION-ALREADY-REFUNDED u123)
(define-constant ERR-INSUFFICIENT-BALANCE u124)
(define-constant ERR-TRANSFER-FAILED u125)

(define-data-var next-donation-id uint u0)
(define-data-var max-donations uint u100000)
(define-data-var min-donation uint u1)
(define-data-var max-donation uint u1000000000)
(define-data-var authority-contract (optional principal) none)
(define-data-var donation-fee-percent uint u1)
(define-data-var total-donated uint u0)
(define-data-var total-refunded uint u0)
(define-data-var paused bool false)

(define-map donations
  uint
  {
    donor: principal,
    campaign-id: uint,
    amount: uint,
    timestamp: uint,
    status: (string-ascii 20),
    donation-type: (string-ascii 20),
    currency: (string-ascii 10),
    memo: (string-utf8 256),
    recurrence: uint,
    anonymous: bool,
    refund-percent: uint,
    location: (string-utf8 100)
  }
)

(define-map donations-by-donor
  principal
  (list 100 uint))

(define-map donation-updates
  uint
  {
    update-amount: uint,
    update-status: (string-ascii 20),
    update-timestamp: uint,
    updater: principal
  }
)

(define-read-only (get-donation (id uint))
  (map-get? donations id)
)

(define-read-only (get-donation-updates (id uint))
  (map-get? donation-updates id)
)

(define-read-only (get-donations-by-donor (donor principal))
  (default-to (list) (map-get? donations-by-donor donor))
)

(define-read-only (get-total-donated)
  (ok (var-get total-donated))
)

(define-read-only (get-total-refunded)
  (ok (var-get total-refunded))
)

(define-read-only (is-paused)
  (ok (var-get paused))
)

(define-private (validate-campaign (campaign-id uint))
  (match (contract-call? .campaign-registry get-campaign campaign-id)
    some-campaign (ok true)
    (err ERR-INVALID-CAMPAIGN))
)

(define-private (validate-amount (amount uint))
  (let ((min (var-get min-donation)) (max (var-get max-donation)))
    (if (and (>= amount min) (<= amount max))
        (ok true)
        (err ERR-INSUFFICIENT-AMOUNT)))
)

(define-private (validate-status (status (string-ascii 20)))
  (if (or (is-eq status "active") (is-eq status "refunded") (is-eq status "pending"))
      (ok true)
      (err ERR-INVALID-STATUS))
)

(define-private (validate-donation-type (type (string-ascii 20)))
  (if (or (is-eq type "one-time") (is-eq type "recurring"))
      (ok true)
      (err ERR-INVALID-DONATION-TYPE))
)

(define-private (validate-currency (cur (string-ascii 10)))
  (if (or (is-eq cur "STX") (is-eq cur "BTC"))
      (ok true)
      (err ERR-INVALID-CURRENCY))
)

(define-private (validate-memo (memo (string-utf8 256)))
  (if (<= (len memo) u256)
      (ok true)
      (err ERR-INVALID-MEMO-LENGTH))
)

(define-private (validate-recurrence (rec uint))
  (if (or (is-eq rec u0) (and (> rec u0) (<= rec u365)))
      (ok true)
      (err ERR-INVALID-RECURRENCE))
)

(define-private (validate-anonymous (anon bool))
  (ok true)
)

(define-private (validate-refund-percent (percent uint))
  (if (<= percent u100)
      (ok true)
      (err ERR-INVALID-REFUND-PERCENT))
)

(define-private (validate-location (loc (string-utf8 100)))
  (if (<= (len loc) u100)
      (ok true)
      (err ERR-INVALID-LOCATION))
)

(define-private (validate-donor (donor principal))
  (if (not (is-eq donor 'SP000000000000000000002Q6VF78))
      (ok true)
      (err ERR-INVALID-DONOR))
)

(define-public (set-authority-contract (contract-principal principal))
  (begin
    (asserts! (is-none (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (try! (validate-donor contract-principal))
    (var-set authority-contract (some contract-principal))
    (ok true))
)

(define-public (set-min-donation (new-min uint))
  (begin
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (asserts! (> new-min u0) (err ERR-INVALID-MIN-DONATION))
    (var-set min-donation new-min)
    (ok true))
)

(define-public (set-max-donation (new-max uint))
  (begin
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (asserts! (> new-max (var-get min-donation)) (err ERR-INVALID-MAX-DONATION))
    (var-set max-donation new-max)
    (ok true))
)

(define-public (set-donation-fee-percent (new-percent uint))
  (begin
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (asserts! (<= new-percent u10) (err ERR-INVALID-REFUND-PERCENT))
    (var-set donation-fee-percent new-percent)
    (ok true))
)

(define-public (pause-contract)
  (begin
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set paused true)
    (ok true))
)

(define-public (unpause-contract)
  (begin
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set paused false)
    (ok true))
)

(define-public (donate
  (campaign-id uint)
  (amount uint)
  (donation-type (string-ascii 20))
  (currency (string-ascii 10))
  (memo (string-utf8 256))
  (recurrence uint)
  (anonymous bool)
  (refund-percent uint)
  (location (string-utf8 100)))
  (let ((next-id (var-get next-donation-id))
        (current-max (var-get max-donations))
        (authority (var-get authority-contract)))
    (asserts! (not (var-get paused)) (err ERR-CAMPAIGN-PAUSED))
    (asserts! (< next-id current-max) (err ERR-MAX-DONATIONS-EXCEEDED))
    (try! (validate-campaign campaign-id))
    (try! (validate-amount amount))
    (try! (validate-donation-type donation-type))
    (try! (validate-currency currency))
    (try! (validate-memo memo))
    (try! (validate-recurrence recurrence))
    (try! (validate-anonymous anonymous))
    (try! (validate-refund-percent refund-percent))
    (try! (validate-location location))
    (try! (validate-donor tx-sender))
    (asserts! (is-some authority) (err ERR-AUTHORITY-NOT-VERIFIED))
    (let ((fee (* amount (var-get donation-fee-percent) (/ u100)))
          (net-amount (- amount fee))
          (authority-recipient (unwrap! authority (err ERR-AUTHORITY-NOT-VERIFIED))))
      (try! (stx-transfer? fee tx-sender authority-recipient))
      (try! (as-contract (stx-transfer? net-amount tx-sender (as-contract tx-sender)))))
    (map-set donations next-id
      { donor: tx-sender,
        campaign-id: campaign-id,
        amount: amount,
        timestamp: block-height,
        status: "active",
        donation-type: donation-type,
        currency: currency,
        memo: memo,
        recurrence: recurrence,
        anonymous: anonymous,
        refund-percent: refund-percent,
        location: location })
    (let ((current-list (get-donations-by-donor tx-sender)))
      (map-set donations-by-donor tx-sender (unwrap-panic (as-max-len? (append current-list next-id) u100))))
    (var-set next-donation-id (+ next-id u1))
    (var-set total-donated (+ (var-get total-donated) amount))
    (try! (contract-call? .notification-system notify-donor tx-sender next-id campaign-id amount))
    (print { event: "donation-created", id: next-id })
    (ok next-id)))

(define-public (update-donation
  (donation-id uint)
  (update-amount uint)
  (update-status (string-ascii 20)))
  (let ((donation (map-get? donations donation-id)))
    (match donation
      d (begin
          (asserts! (is-eq (get donor d) tx-sender) (err ERR-NOT-AUTHORIZED))
          (try! (validate-amount update-amount))
          (try! (validate-status update-status))
          (map-set donations donation-id
            { donor: (get donor d),
              campaign-id: (get campaign-id d),
              amount: update-amount,
              timestamp: block-height,
              status: update-status,
              donation-type: (get donation-type d),
              currency: (get currency d),
              memo: (get memo d),
              recurrence: (get recurrence d),
              anonymous: (get anonymous d),
              refund-percent: (get refund-percent d),
              location: (get location d) })
          (map-set donation-updates donation-id
            { update-amount: update-amount,
              update-status: update-status,
              update-timestamp: block-height,
              updater: tx-sender })
          (print { event: "donation-updated", id: donation-id })
          (ok true))
      (err ERR-DONATION-NOT-FOUND))))

(define-public (refund-donation (donation-id uint))
  (let ((donation (map-get? donations donation-id)))
    (match donation
      d (begin
          (asserts! (is-eq (get donor d) tx-sender) (err ERR-NOT-AUTHORIZED))
          (asserts! (is-eq (get status d) "active") (err ERR-REFUND-NOT-ALLOWED))
          (asserts! (not (is-eq (get status d) "refunded")) (err ERR-DONATION-ALREADY-REFUNDED))
          (let ((amount (get amount d))
                (refund-amount (* amount (get refund-percent d) (/ u100))))
            (asserts! (> refund-amount u0) (err ERR-INSUFFICIENT-AMOUNT))
            (try! (as-contract (stx-transfer? refund-amount tx-sender (get donor d))))
            (map-set donations donation-id (merge d { status: "refunded" }))
            (var-set total-refunded (+ (var-get total-refunded) refund-amount))
            (print { event: "donation-refunded", id: donation-id, amount: refund-amount })
            (ok refund-amount)))
      (err ERR-DONATION-NOT-FOUND))))

(define-public (get-donation-count)
  (ok (var-get next-donation-id)))