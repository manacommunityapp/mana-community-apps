# Mana delivery workflow: Meesho reference and Stitch specification

## Access note

The supplied Instagram Reel redirects to Instagram login, so its exact frames and narration were not available to inspect. This handoff uses Meesho’s public seller walkthrough and seller-support material for the operational pattern. If the Reel has a different workflow, attach the video or screenshots and the comparison can be updated screen by screen.

## What to carry over from Meesho

The useful pattern is the chain of custody: seller accepts an order, packs it, prints shipment paperwork, binds the shipping label’s AWB to a unique package QR, reconciles a pickup batch, records courier handover, follows tracking, and captures delivery or return exceptions. Meesho’s seller walkthrough documents the Pending → Ready to Ship → label → pickup → Shipped → delivery/RTO flow. Its seller support material describes the two scan inputs as AWB and packet QR, with mobile-browser and desktop 2D scanner flows documented. [Sell on Meesho: order processing walkthrough](https://www.youtube.com/watch?v=tNCV3dvLwPQ), [Meesho Agent Learning Center: Orders tab](https://sites.google.com/meesho.com/updated-alc/orders-tab), [Meesho branded-packet scan walkthrough](https://www.youtube.com/watch?v=UJ9HU-7CoVo).

Use those as workflow references, not as a policy to copy. Meesho’s packaging and label rules have changed across notices and time. Mana should use its own carrier, community, product-safety, and claims rules.

## What Mana already has

| Area | Existing code and flow | Gap for a complete dispatch workflow |
|---|---|---|
| Partner vendor queue | [Partner orders screen](../partner/app/home/orders.tsx) shows bookings, work orders, and Fresh delivery queue. [Fresh packing manifest](../packages/shared/app/vendor/fresh/packing-manifest.tsx) lists stops and items. | “Packed” checkboxes are local screen state. “Seal Crate” shows an alert. No shipping-label generation, AWB/package QR binding, manifest print, or pickup handover record. |
| Partner group-buying fulfillment | [Vendor fulfillment manifest](../packages/shared/app/vendor/deals/[id]/manifest.tsx) shows resident orders and a checklist, then shares a text manifest and confirms a clubhouse handoff. | This is a local/community batch handoff, not a carrier parcel manifest. No print-ready PDF or individual parcel scan reconciliation. |
| Field deliveries | [Field jobs](../field/app/home/jobs.tsx) lists delivery drops, service visits, and rides. [Fresh delivery run](../packages/shared/app/vendor/fresh/delivery-run.tsx) verifies resident OTP or accepts a QR token as text, and records failed attempts. [Field proof](../field/app/home/proof.tsx) routes to these handovers. | No AWB/package scan at dispatch or loading. The QR/OTP step is typed/manual in the delivery-run flow; there is no camera scan in this delivery screen. There is no carrier pickup reconciliation or label printing. |
| Daily basket | [Daily basket scanner](../packages/shared/app/daily-basket/scanner.tsx) does an order/QR-token lookup in a text field, then verifies a six-digit resident PIN. | The screen is named “scanner” but does not invoke the camera. It is a doorstep handover lookup, not a shipment label or packaging QR scanner. |
| Gate | [Guard parcel queue](../packages/shared/app/guard/tabs/parcels.tsx) logs courier, flat, tracking number, shelf, and description; then it generates/verifies a resident pickup OTP. The guard access scanner uses `CameraView` for visitor/access codes. | Parcel intake is manual; the access scanner is not a courier parcel scanner. There is no scan of tracking label, package code, or signed batch manifest on the parcel path. |
| Resident | `orders/[orderId]/track` has a customer-facing order timeline. The gate parcel flow has resident notification and OTP pickup. | Separate timelines exist, but the client does not expose one shared shipment identity and scan-event history across vendor, field, gate, and resident views. |
| Gate batch handoff seam | [Express delivery service](../packages/shared/services/expressDeliveryService.ts) has batch manifest verify/checkout methods and an `EXP-B-` code convention. | The repository search found no app screen calling `verifyBatchManifest` or `reconcileBatchExit`. The API seam exists, but the visual scan/reconciliation workflow is not wired in the client. |
| Printing | Shared packages include file-system and share support, but no `expo-print`, `react-native-print`, thermal printer driver, or label-print workflow was found. | PDF preview/download/share could be designed, but direct OS printing and Bluetooth/USB thermal printing need a deliberate implementation choice. |

The client’s Fresh delivery DTO has order, address, items, COD amount, status, and handover lock. It does not expose a carrier AWB, package QR ID, printed label state, pickup manifest, courier scan events, or pickup proof. The current status values are `CREATED`, `ASSIGNED`, `PICKED`, `PACKED`, `DISPATCHED`, and `DELIVERED`. Those are not enough to render a traceable dual-scan and carrier handoff timeline without additional backend fields/events.

## Recommended Mana workflow

### A. Order and fulfillment in Mana Partner

1. **New orders:** show order number, order age, ship-by date, item/variant/quantity, vendor, destination type, payment/COD, and stock readiness. Actions: Accept, reject with reason, or flag stock issue. Use explicit SLA countdowns, not ambiguous colored dots.
2. **Pick and pack:** verify each SKU/variant and quantity. Record batch/expiry/weight/cold-chain checks where the product type needs them. Keep a per-order pick checklist and show packed count.
3. **Prepare paperwork:** generate a shipping label only after the carrier has assigned an AWB. For internal Mana deliveries with no carrier, generate a Mana Shipment ID instead and label it as an internal route. Keep the invoice/packing slip separate from the carrier label.
4. **Print center:** allow single and batch label download, preview, print/share, reprint with reason, and print status. Include a clear paper/format choice and printer setup/help. Don’t let a failed print silently advance the order.
5. **Dual scan:** scan the AWB barcode/QR on the shipping label first, then scan the unique package QR. Bind the pair to the order and show a large success result with order and item summary before moving on. A mismatch, duplicate, unknown code, already-dispatched package, or wrong vendor/route must stop the flow and explain the correction.
6. **Dispatch batch:** select orders, show scanned/required/exception counts, reconcile package count, carrier, pickup person or device ID, timestamp, route, and optional notes. Block “Ready for pickup” while any required parcel is unscanned or mismatched. Create a manifest with a retained digital copy and a print/share action.
7. **Pickup handover:** courier scans or confirms the batch; record who accepted it and when. Keep a pickup receipt/manifest proof. If paper copies are required by the selected carrier, print a carrier copy and seller-retained copy. Do not apply duplicate shipping labels to parcels.

### B. Field delivery and proof in Mana Field

1. **Assigned run:** show route/stop order, packages to load, address/unit, recipient name, contact action, delivery window, COD amount, and special handling. Group by route and let the worker open maps.
2. **Load scan:** scan the shipment ID or package QR while loading. Reconcile “expected / scanned / missing / extra.” Prevent a package from appearing on two active runs.
3. **At stop:** show only the information needed to make the handoff. Scan the resident’s QR or enter OTP as a fallback. For permitted flows, capture delivery photo, recipient name/relationship, timestamp, and location. Keep the reason visible for why proof was captured.
4. **Failed attempt:** require a reason (no answer, recipient unavailable, address issue, refused, damaged/tampered, other), attempt count, call/message attempt, notes, and next action (retry, hold at gate, return to vendor). Perishable and non-perishable rules can differ, but should come from policy data rather than hard-coded UI assumptions.
5. **Offline:** allow queued scans and proof with a visible unsynced marker. Do not show “Delivered” as server-confirmed until synchronization succeeds; provide retry and conflict resolution.

### C. Community gate handoff in Mana Gate

Keep two parcel use cases distinct:

- **Bulk/vendor batch entering the community:** verify a Mana batch manifest (`EXP-B-...` where enabled), scan packages against it, record carrier/rider and quantity, and reconcile items entering or exiting. Use the existing batch API methods as the integration seam after they are wired to a screen.
- **Ordinary resident courier parcel:** scan or manually enter the carrier tracking code, select/confirm flat, record courier, shelf and condition, notify the resident, then verify resident pickup by OTP/QR. Keep the existing `RECEIVED → NOTIFIED → COLLECTED` lifecycle and support returned/disputed states.

For either flow, show a clear “unknown code” fallback. Never silently match by resident name alone. Preserve the scan event, operator, time, gate, and override reason in the audit record.

### D. Resident status in Mana Community

Show a readable order/parcel timeline with current owner and next expected step: confirmed, packed, label created, pickup scan, in transit, at gate/out for delivery, delivered, or exception. Notify the resident when the shipment reaches the gate, and make the pickup OTP/QR easy to find. The customer view should not expose internal staff-only notes or unnecessary courier/recipient data.

## Print and scan requirements for design

### Documents to design

1. **Carrier label:** carrier-generated AWB, scannable barcode, destination routing, minimum required sender/recipient details, and package/order reference. Carrier rules decide the exact fields and dimensions.
2. **Mana package label:** a unique package QR and readable short ID; useful for internal drops or where it is paired to a carrier AWB.
3. **Invoice/packing slip:** order and item/variant/quantity details, seller/return details, and billing/tax fields where required. Keep it distinct from the scannable carrier label.
4. **Dispatch manifest:** batch ID, route/carrier, order and package list, total count, exception count, COD reconciliation where applicable, pickup identity, timestamp, and signature/acknowledgement.
5. **Delivery receipt/proof:** shipment ID, result, proof type, timestamp, and delivery exception details. Prefer digital proof; print only for a workflow that requires paper.

Design a print preview with format options for a 4 × 6 inch thermal label and A4 where the chosen carrier supports them. Include preview, copy count, printer readiness, reprint history/reason, and a usable fallback to save/share a PDF. The exact paper sizes, required fields, and print behavior must be configured per carrier and country.

### Scanner behavior

- Support phone camera scanning and keyboard-wedge USB/Bluetooth 2D scanners as separate input modes. Hardware scanners usually enter text into a focused field, so show a clear scanner-ready focus state and avoid auto-submitting the wrong field.
- Offer manual AWB/package-ID entry as a fallback, with validation and an audit reason where it overrides a scan.
- Make each step explicit: **Scan AWB → Scan package QR → Pair confirmed**. Don’t combine two codes into an unclear generic “scan complete.”
- Show the last scanned parcel, totals, and “scan next” action. Include sound/haptics as optional feedback, plus accessible visible feedback.
- Errors must explain the exact problem: AWB not on this order, QR already paired, package belongs to another vendor, already scanned in another batch, malformed code, camera permission off, or offline queue waiting.
- Prevent duplicate submissions/idempotency issues. A scan retry should not create a second shipment, pickup, or delivery event.

## Shared shipment data the UI needs

The client/server contract should identify a shipment independently from an order and expose at least:

- shipment ID, order/suborder ID, vendor ID, route/batch ID;
- carrier code and external AWB, or an explicit internal Mana Shipment ID;
- package QR/short ID and the AWB-to-package pairing state;
- label/invoice/manifest document URLs, version, generated time, and print/reprint events;
- current shipment state and append-only scan/tracking events;
- pickup carrier/person, time, batch reconciliation, and handover proof;
- delivery attempt, OTP/QR validation result, proof, COD collected, and exception/RTO state.

Use explicit server-authoritative transitions. A label download is not a pickup scan; a QR scan is not a delivery confirmation; a manifest created is not a handover. Keep these actions auditable.

## Stitch-ready prompt: delivery screens

```text
Design a complete mobile-first delivery and dispatch workflow for Mana across Mana Partner, Mana Field, Mana Gate, and Mana Community. Use a shared Mana design system (lavender-white background, cobalt actions, deep navy text, Outfit headings, DM Sans interface text) with practical, role-specific layouts. The workflow should be inspired by a seller-to-courier chain of custody: confirm order, pick and pack, print documents, pair an AWB with a unique package QR, reconcile a manifest, hand parcels to a courier, track each shipment, complete delivery proof, and handle failed delivery/return cases.

Do not assume Mana uses Meesho or any specific carrier. Show two shipment identity modes: an external carrier AWB for carrier shipments and a clearly labeled Mana Shipment ID for internal community routes without a carrier AWB. Make carrier-specific label fields and sizes configurable.

Create these Partner screens: New Orders queue; order detail; pick/pack checklist; print center with label/invoice preview, print/share/download, reprint reason and printer status; dual scanner with step 1 Scan AWB, step 2 Scan package QR, successful pairing; mismatch/duplicate/unknown code errors; batch dispatch queue; manifest reconciliation; courier pickup handover receipt; return/RTO intake.

Create these Field screens: assigned route/run; package load scan with expected/scanned/missing/extra counts; stop detail; resident QR/OTP handover; photo/location/recipient proof; failed attempt form with reason, attempts, contact notes and next action; offline queued event and sync conflict screens.

Create these Gate screens: vendor batch verification and package reconciliation; ordinary resident parcel intake with carrier/tracking scan and manual fallback; resident/flat confirmation; shelf assignment and condition; notification state; resident OTP/QR collection; returned/disputed states. Keep the existing access/visitor scanner separate from courier parcel intake.

Create these Community screens: order/parcel timeline, current shipment status and expected next step, gate-arrival notification, pickup QR/OTP, delivery receipt, and exception/help screen. Hide staff-only notes and minimize personal data.

Use these state names consistently: Confirmed, Picking, Packed, Label Ready, Scan Required, Ready for Pickup, Picked Up, In Transit, At Gate, Out for Delivery, Delivered, On Hold, Failed Attempt, Return Initiated, Return In Transit, Return Received, Disputed, Cancelled. Separate order status from shipment status. Use a timeline of server-recorded events, never imply a scan or print alone completed a handoff.

Scanner UI: camera mode and hardware barcode-scanner mode; keep keyboard wedge input focused; include manual ID fallback; show a large scan frame, active scan step, last parcel, batch totals, accessible success/error feedback, and clear offline state. Block dispatch for unpaired or duplicate parcels, but provide a logged supervisor override where appropriate.

Print UI: separate carrier label, internal package QR label, invoice/packing slip, and dispatch manifest. Include 4x6 thermal and A4 preview choices only where configured, printer readiness, PDF fallback, copy count, reprint reason, and seller-retained handover proof. Do not put two shipping labels on one parcel.

Return key screens for all four app roles, plus reusable design tokens/components. Include realistic loading, empty, error/retry, permission denied, partial batch, duplicate scan, offline, pending handover, success, and exception states. Keep large touch targets, readable outdoor Field UI, high-contrast Gate scanning, and a tablet layout for Partner batch packing and Gate reconciliation.
```

## Next implementation seams

1. Add scan-pair and shipment state to the shared client types/service and backend contract; keep carrier data optional for internal deliveries.
2. Add a delivery-specific scanner screen instead of reusing the guard visitor scanner or the manual daily-basket lookup.
3. Wire Gate batch verify/checkout to an actual screen and reconcile each package with the manifest.
4. Choose print delivery: start with server-generated PDFs and native share/open; add direct thermal printing only after selecting supported printer models and a compatible Expo/native path.
5. Connect the same shipment ID and event timeline to Partner, Field, Gate, and Community so status updates do not diverge.

## Code references

- Partner order summary: `../partner/app/home/orders.tsx`
- Partner packing manifest: `../packages/shared/app/vendor/fresh/packing-manifest.tsx`
- Partner group-buy manifest: `../packages/shared/app/vendor/deals/[id]/manifest.tsx`
- Field jobs and proof: `../field/app/home/jobs.tsx`, `../field/app/home/proof.tsx`
- Field fresh delivery and daily basket handover: `../packages/shared/app/vendor/fresh/delivery-run.tsx`, `../packages/shared/app/daily-basket/scanner.tsx`
- Gate parcel intake: `../packages/shared/app/guard/tabs/parcels.tsx`
- Gate batch API seam: `../packages/shared/services/expressDeliveryService.ts`
- Fresh delivery client types/service: `../packages/shared/services/freshVendorService.ts`, `../packages/shared/types/freshVendor.ts`
