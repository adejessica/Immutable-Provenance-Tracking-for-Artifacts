(define-constant ERR_NOT_AUTHORIZED u100)
(define-constant ERR_INVALID_ARTIFACT_ID u101)
(define-constant ERR_EVENT_LIMIT_EXCEEDED u102)
(define-constant ERR_INVALID_EVENT_TYPE u103)
(define-constant ERR_INVALID_DETAILS u104)
(define-constant ERR_INVALID_TIMESTAMP u105)
(define-constant ERR_AUTHORITY_NOT_VERIFIED u106)
(define-constant ERR_INVALID_CALLER u107)
(define-constant ERR_ARTIFACT_NOT_FOUND u108)
(define-constant ERR_INVALID_EVENT_INDEX u109)
(define-constant ERR_MAX_EVENTS_EXCEEDED u110)

(define-data-var next-event-id uint u0)
(define-data-var max-events uint u10000)
(define-data-var authority-contract (optional principal) none)

(define-map ProvenanceEvents
  { artifact-id: (buff 32), event-id: uint }
  { event-type: (string-ascii 50), timestamp: uint, actor: principal, details: (string-ascii 256) })

(define-map ArtifactEventCount
  { artifact-id: (buff 32) }
  { count: uint })

(define-map EventIndex
  { artifact-id: (buff 32) }
  { events: (list 1000 uint) })

(define-read-only (get-event (artifact-id (buff 32)) (event-id uint))
  (map-get? ProvenanceEvents { artifact-id: artifact-id, event-id: event-id }))

(define-read-only (get-event-count (artifact-id (buff 32)))
  (default-to { count: u0 } (map-get? ArtifactEventCount { artifact-id: artifact-id })))

(define-read-only (get-event-list (artifact-id (buff 32)))
  (default-to { events: (list ) } (map-get? EventIndex { artifact-id: artifact-id })))

(define-private (validate-event-type (event-type (string-ascii 50)))
  (if (or (is-eq event-type "registration") (is-eq event-type "transfer") (is-eq event-type "verification") (is-eq event-type "blacklist") (is-eq event-type "dispute"))
      (ok true)
      (err ERR_INVALID_EVENT_TYPE)))

(define-private (validate-details (details (string-ascii 256)))
  (if (and (> (len details) u0) (<= (len details) u256))
      (ok true)
      (err ERR_INVALID_DETAILS)))

(define-private (validate-timestamp (ts uint))
  (if (>= ts block-height)
      (ok true)
      (err ERR_INVALID_TIMESTAMP)))

(define-private (validate-artifact-id (artifact-id (buff 32)))
  (if (> (len artifact-id) u0)
      (ok true)
      (err ERR_INVALID_ARTIFACT_ID)))

(define-private (validate-caller (caller principal))
  (if (not (is-eq caller 'SP000000000000000000002Q6VF78))
      (ok true)
      (err ERR_INVALID_CALLER)))

(define-public (set-authority-contract (contract-principal principal))
  (begin
    (try! (validate-caller contract-principal))
    (asserts! (is-none (var-get authority-contract)) (err ERR_AUTHORITY_NOT_VERIFIED))
    (var-set authority-contract (some contract-principal))
    (ok true)))

(define-public (log-event (artifact-id (buff 32)) (event-type (string-ascii 50)) (details (string-ascii 256)))
  (let ((event-id (var-get next-event-id))
        (event-count (get count (get-event-count artifact-id)))
        (event-list (get events (get-event-list artifact-id))))
    (asserts! (< event-count u1000) (err ERR_EVENT_LIMIT_EXCEEDED))
    (asserts! (< (var-get next-event-id) (var-get max-events)) (err ERR_MAX_EVENTS_EXCEEDED))
    (try! (validate-artifact-id artifact-id))
    (try! (validate-event-type event-type))
    (try! (validate-details details))
    (try! (validate-timestamp block-height))
    (asserts! (is-some (var-get authority-contract)) (err ERR_AUTHORITY_NOT_VERIFIED))
    (asserts! (not (is-eq contract-caller 'SP000000000000000000002Q6VF78)) (err ERR_INVALID_CALLER))
    (map-set ProvenanceEvents
      { artifact-id: artifact-id, event-id: event-id }
      { event-type: event-type, timestamp: block-height, actor: contract-caller, details: details })
    (map-set ArtifactEventCount
      { artifact-id: artifact-id }
      { count: (+ event-count u1) })
    (map-set EventIndex
      { artifact-id: artifact-id }
      { events: (unwrap! (as-max-len? (append event-list event-id) u1000) (err ERR_EVENT_LIMIT_EXCEEDED)) })
    (var-set next-event-id (+ event-id u1))
    (print { event: "provenance-logged", artifact-id: artifact-id, event-id: event-id })
    (ok event-id)))

(define-public (update-event-details (artifact-id (buff 32)) (event-id uint) (new-details (string-ascii 256)))
  (let ((event (map-get? ProvenanceEvents { artifact-id: artifact-id, event-id: event-id })))
    (match event
      e
      (begin
        (asserts! (is-eq (get actor e) contract-caller) (err ERR_NOT_AUTHORIZED))
        (try! (validate-details new-details))
        (try! (validate-timestamp block-height))
        (map-set ProvenanceEvents
          { artifact-id: artifact-id, event-id: event-id }
          { event-type: (get event-type e), timestamp: block-height, actor: (get actor e), details: new-details })
        (print { event: "event-updated", artifact-id: artifact-id, event-id: event-id })
        (ok true))
      (err ERR_INVALID_EVENT_INDEX))))

(define-public (get-total-events)
  (ok (var-get next-event-id)))

(define-public (set-max-events (new-max uint))
  (begin
    (asserts! (> new-max u0) (err ERR_MAX_EVENTS_EXCEEDED))
    (asserts! (is-some (var-get authority-contract)) (err ERR_AUTHORITY_NOT_VERIFIED))
    (var-set max-events new-max)
    (ok true)))