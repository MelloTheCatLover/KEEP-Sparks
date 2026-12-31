import { Router } from "express";
import { requireAuth } from "../middleware/auth";
import { requireAdmin } from "../middleware/admin";
import * as show from "../services/show-service";

const router = Router();

router.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

router.get("/screen/:room", async (req, res) => {
  res.json(await show.screenState(req.params.room));
});

router.post("/join", async (req, res) => {
  res.json(await show.joinShow(req.body?.code));
});

function teamToken(header?: string) {
  return header?.match(/^Bearer ([0-9a-f]{64})$/)?.[1];
}

router.get("/team", async (req, res) => {
  res.json(await show.teamState(teamToken(req.headers.authorization)));
});

router.post("/team", async (req, res) => {
  res.json(
    await show.teamAction(teamToken(req.headers.authorization), req.body ?? {}),
  );
});

router.use("/host", requireAuth, requireAdmin);
router.get("/host", async (_req, res) => {
  res.json(await show.hostState());
});

router.post("/host/create", async (req, res) => {
  res.json(await show.createShow(req.body?.round ?? null));
});

router.post("/host", async (req, res) => {
  res.json(await show.hostAction(req.body ?? {}));
});
export default router;
