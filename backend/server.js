require("dotenv").config();
const express = require("express");
const cors = require("cors");

const contactRoutes = require("./routes/contactRoutes");
const chatRoutes = require("./routes/chatRoutes");

const app = express();
const PORT = process.env.PORT || 3000;

// Render runs the app behind a proxy; needed to read visitor IPs
app.set("trust proxy", 1);

// =====================
// MIDDLEWARE
// =====================

// FIXED CORS: allow frontend on Vercel + local dev
app.use(cors({
  origin: [
    "https://portfolio-zbu9.vercel.app",
    "http://localhost:5173"
  ],
  methods: ["GET", "POST"],
  credentials: true
}));


// Body parsers
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true, limit: "100kb" }));

// =====================
// ROUTES
// =====================

app.use("/api/contact", contactRoutes);
app.use("/api/chat", chatRoutes);

// Health check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Server is running",
    time: new Date().toISOString(),
  });
});

// =====================
// ERROR HANDLERS
// =====================

// 404
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  res.status(500).json({
    success: false,
    message: "Internal server error",
  });
});

// =====================
// START SERVER
// =====================

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});