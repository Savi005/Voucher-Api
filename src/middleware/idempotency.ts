import db from "../db/db";
import crypto from "crypto";
import { Request, Response, NextFunction } from "express";

type IdempotencyRow = {
  requestHash:string;
  statusCode:number;
  responseBody:string;
}

export function idempotencyMiddleware(req: Request, res: Response, next: NextFunction) {

  if (req.method === "GET") return next();

  const key = req.header("Idempotency-Key");
  if (!key) {
    return res.status(400).json({
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "Missing Idempotency-Key" }
    });
  }

  const requestHash = crypto
    .createHash("sha256")
    .update(JSON.stringify(req.body))
    .digest("hex");

  const existing = db.prepare(`
    SELECT * FROM idempotency
    WHERE key = ?
  `).get(key) as IdempotencyRow;

  if (existing) {
    if (existing.requestHash !== requestHash) {
      return res.status(400).json({
        ok: false,
        error: { code: "IDEMPOTENCY_CONFLICT", message: "Payload mismatch" }
      });
    }

    return res
      .status(existing.statusCode)
      .json(JSON.parse(existing.responseBody));
  }

  const originalJson = res.json.bind(res);

  res.json = (body: any) => {

    db.prepare(`
      INSERT INTO idempotency
      (key, method, path, requestHash, statusCode, responseBody, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      key,
      req.method,
      req.path,
      requestHash,
      res.statusCode,
      JSON.stringify(body),
      new Date().toISOString()
    );

    return originalJson(body);
  };

  next();
}