import express from "express";
import User from "../models/User.js"; // <-- ПРАВИЛЬНЫЙ ИМПОРТ

const router = express.Router();

// 🔹 Курсор (stream)
router.get("/", async (req, res) => {
  try {
    const cursor = User.find().cursor(); // Mongoose-курсор

    let result = [];
    for await (const doc of cursor) {
      result.push(doc);
    }

    res.json({
      count: result.length,
      data: result
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
