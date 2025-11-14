import express from "express";
import User from "../models/User.js"; // <-- ПРАВИЛЬНЫЙ ИМПОРТ

const router = express.Router();

// 🔹 Агрегація
router.get("/", async (req, res) => {
  try {
    const stats = await User.aggregate([
      {
        $group: {
          _id: null,
          totalUsers: { $sum: 1 },
          avgAge: { $avg: "$age" },
          minAge: { $min: "$age" },
          maxAge: { $max: "$age" }
        }
      }
    ]);

    res.json(stats[0] || {});
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
