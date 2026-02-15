import { Router } from "express";
import db from "../db/db";
import { clearCache } from "../cashe/memoryCache";
import { claimSchema, confirmSchema } from "../validation/claimSchemas";

const router = Router();

function cleanupExpiredHolds() {
  const now = new Date().toISOString();

  const expiredClaims = db
    .prepare(
      `
    SELECT * FROM claims
    WHERE status = 'held'
    AND expiresAt <= ?`,
    )
    .all(now);

  const updateClaim = db.prepare(`
    UPDATE claims
    SET status = 'expired',
        updatedAt = ?
    WHERE id = ?
  `);

  const restoreStock = db.prepare(`
    UPDATE vouchers
    SET availableQty = availableQty + ?
    WHERE id = ?
  `);

  const transaction = db.transaction(() => {
    for (const claim of expiredClaims) {
      // @ts-ignore
      updateClaim.run(now, claim.id);
      // @ts-ignore
      restoreStock.run(claim.qty, claim.voucherId);
    }
  });

  transaction();
  if (expiredClaims.length > 0) {
    clearCache("vouchers:list");
  }
}
router.post("/api/v1/claim", (req, res) => {
  cleanupExpiredHolds();

  const parseResult = claimSchema.safeParse(req.body);

  if (!parseResult.success) {
    return res.status(400).json({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid input",
        details: parseResult.error.flatten(),
      },
    });
  }

  const { userId, voucherId, qty } = parseResult.data;

  if (!userId || !voucherId || !qty) {
    return res.status(400).json({
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "Missing fields" },
    });
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000);
  const claimId = `claim_${Date.now()}`;

  try {
    const transaction = db.transaction(() => {
      const update = db.prepare(`
        UPDATE vouchers
        SET availableQty = availableQty - ?
        WHERE id = ?
        AND availableQty >= ?
      `);

      const result = update.run(qty, voucherId, qty);

      if (result.changes === 0) {
        throw new Error("OUT_OF_STOCK");
      }

      db.prepare(
        `
        INSERT INTO claims
        (id, userId, voucherId, qty, status, expiresAt, createdAt, updatedAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
      ).run(
        claimId,
        userId,
        voucherId,
        qty,
        "held",
        expiresAt.toISOString(),
        now.toISOString(),
        now.toISOString(),
      );
    });

    transaction();

    clearCache("vouchers:list");

    res.json({
      ok: true,
      data: { claimId },
    });
  } catch (err: any) {
    if (err.message === "OUT_OF_STOCK") {
      return res.status(400).json({
        ok: false,
        error: { code: "OUT_OF_STOCK", message: "Not enough stock" },
      });
    }

    res.status(500).json({
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Something went wrong" },
    });
  }
});
router.post("/api/v1/confirm", (req, res) => {
  cleanupExpiredHolds();

  const { userId, claimId } = req.body;

  const claim = db
    .prepare(
      `
    SELECT * FROM claims
    WHERE id = ? AND userId = ?
  `,
    )
    .get(claimId, userId);

  if (!claim) {
    return res.status(404).json({
      ok: false,
      error: { code: "NOT_FOUND", message: "Claim not found" },
    });
  }

  // @ts-ignore
  if (claim.status !== "held") {
    return res.status(400).json({
      ok: false,
      error: { code: "CLAIM_NOT_HELD", message: "Cannot confirm" },
    });
  }

  db.prepare(
    `
    UPDATE claims
    SET status = 'confirmed',
        updatedAt = ?
    WHERE id = ?
  `,
  ).run(new Date().toISOString(), claimId);

  clearCache("vouchers:list");

  res.json({
    ok: true,
    data: { message: "Confirmed" },
  });
});

router.post("/api/v1/cancel", (req, res) => {
  cleanupExpiredHolds();

  const { userId, claimId } = req.body;

  const claim = db
    .prepare(
      `
    SELECT * FROM claims
    WHERE id = ? AND userId = ?
  `,
    )
    .get(claimId, userId);

  if (!claim) {
    return res.status(404).json({
      ok: false,
      error: { code: "NOT_FOUND", message: "Claim not found" },
    });
  }

  // @ts-ignore
  if (claim.status !== "held") {
    return res.status(400).json({
      ok: false,
      error: { code: "CLAIM_NOT_HELD", message: "Cannot cancel" },
    });
  }

  const transaction = db.transaction(() => {
    db.prepare(
      `
      UPDATE claims
      SET status = 'cancelled',
          updatedAt = ?
      WHERE id = ?
    `,
    ).run(new Date().toISOString(), claimId);

    db.prepare(
      `
      UPDATE vouchers
      SET availableQty = availableQty + ?
      WHERE id = ?
    `,
    )
      // @ts-ignore
      .run(claim.qty, claim.voucherId);
  });

  transaction();

  clearCache("vouchers:list");

  res.json({
    ok: true,
    data: { message: "Cancelled" },
  });
});
export default router;
