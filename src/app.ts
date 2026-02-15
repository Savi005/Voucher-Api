import express from "express";


const app = express();

app.use(express.json());

app.get("/health",(req,res)=>{
    res.json({ok:true});
});
import { idempotencyMiddleware } from "./middleware/idempotency";

app.use(idempotencyMiddleware);


import vouchersRouter from "./routes/vouchers";
app.use(vouchersRouter);
import claimsRouter from "./routes/claims";
app.use(claimsRouter);
import { requestLogger } from "./middleware/requestLogger";
app.use(requestLogger);



export default app;