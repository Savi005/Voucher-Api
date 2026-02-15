 Setup & Run
 Install dependencies
npm install

 Run development server
npm run dev


### Server runs at:

http://localhost:3000/

---

 Available Endpoints
Health Check
GET /health

List Vouchers
GET /api/v1/vouchers


Returns available voucher quantities.
Response is cached for 20 seconds.

Claim Voucher
POST /api/v1/claim
Headers:
  Idempotency-Key: unique-string
Body:
{
  "userId": "user1",
  "voucherId": "voucher_1",
  "qty": 1
}


Creates a temporary hold (10 minutes).

Confirm Claim
POST /api/v1/confirm
Headers:
  Idempotency-Key: unique-string
Body:
{
  "userId": "user1",
  "claimId": "claim_123"
}


Converts held claim to confirmed.

Cancel Claim
POST /api/v1/cancel
Headers:
  Idempotency-Key: unique-string
Body:
{
  "userId": "user1",
  "claimId": "claim_123"
}


Releases held quantity back to stock.