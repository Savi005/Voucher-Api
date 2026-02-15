import { Request, Response, NextFunction } from "express";
import crypto from "crypto";

export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const requestId = crypto.randomUUID();
  (req as any).requestId = requestId;

  const start = Date.now();

  res.on("finish", () => {
    const duration = Date.now() - start;

    console.log(JSON.stringify({
      requestId,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      durationMs: duration
    }));
  });

  next();
}
