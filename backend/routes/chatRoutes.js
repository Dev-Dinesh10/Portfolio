const express = require("express");
const rateLimit = require("express-rate-limit");
const { chat } = require("../controller/chatController");

const router = express.Router();

// Each visitor IP can send 10 messages per minute
const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many messages. Please wait a minute and try again." },
});

router.post("/", chatLimiter, chat);

module.exports = router;