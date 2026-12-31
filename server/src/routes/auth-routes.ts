import { Router } from "express";
import * as authController from "../controllers/auth-controller";
import { requireAuth } from "../middleware/auth";

const router = Router();

router.post("/login", authController.login);
router.post("/login/qr", authController.loginByQr);
router.get("/me", requireAuth, authController.me);

export default router;
