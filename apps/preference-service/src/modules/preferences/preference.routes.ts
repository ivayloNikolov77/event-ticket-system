
import { Router } from "express";
import {
  getPreferences,
  putPreferences,
} from "./preference.controller.js";

const router = Router();

router.get("/:userId", getPreferences);
router.put("/:userId", putPreferences);

export default router;
