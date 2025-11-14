import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config();

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("✅ Подключение к MongoDB прошло успешно");
    process.exit(0);
  })
  .catch((err) => {
    console.error("❌ Ошибка подключения:", err);
    process.exit(1);
  });