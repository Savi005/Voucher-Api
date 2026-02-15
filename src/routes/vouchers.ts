import { Router } from "express";
import db from "../db/db";
import { getCache, setCache } from "../cashe/memoryCache";


const router = Router();

router.get("/api/v1/vouchers", (req, res) => {
  const cacheKey = "vouchers:list";

  const cached = getCache(cacheKey);
  if (cached) {
    return res.json({
      ok: true,
      data: cached
    });
  }

  const vouchers = db
    .prepare(`
      SELECT id, title, availableQty
      FROM vouchers
    `)
    .all();

  setCache(cacheKey, vouchers, 20);

  res.json({
    ok: true,
    data: vouchers
  });
});

export default router; 