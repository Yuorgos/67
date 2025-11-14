import express from "express";
import session from "express-session";
import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import cookieParser from "cookie-parser";
import path from "path";
import dotenv from "dotenv";
import mongoose from "mongoose";

import cursorRoutes from "./routes/cursorRoutes.js";
import aggRoutes from "./routes/aggRoutes.js";
import User from "./models/User.js";

dotenv.config();

// ------------------------
// 🔹 Подключение MongoDB
// ------------------------
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("✅ Підключено до MongoDB Atlas"))
  .catch((err) =>
    console.error("❌ Помилка підключення до MongoDB:", err)
  );

const app = express();
const PORT = process.env.PORT || 3000;
const __dirname = path.resolve();

// ------------------------
// 🔹 Middleware
// ------------------------
app.set("view engine", "pug");
app.set("views", path.join(__dirname, "views"));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "public")));

// ------------------------
// 🔹 Тема сайта
// ------------------------
app.use((req, res, next) => {
  res.locals.theme = req.cookies.theme || "light";
  next();
});

// ------------------------
// 🔹 Сессии
// ------------------------
app.use(
  session({
    secret: process.env.SESSION_SECRET || "superSecretSessionKey",
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, secure: false, maxAge: 1000 * 60 * 60 },
  })
);

// ------------------------
// 🔹 Passport
// ------------------------
app.use(passport.initialize());
app.use(passport.session());

passport.use(
  new LocalStrategy(async (username, password, done) => {
    try {
      const user = await User.findOne({ username, password });
      if (!user) {
        return done(null, false, {
          message: "Невірне ім’я користувача або пароль",
        });
      }
      return done(null, user);
    } catch (err) {
      return done(err);
    }
  })
);

passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (err) {
    done(err);
  }
});

// ------------------------
// 🔹 Роутинг
// ------------------------
app.use("/api/cursor", cursorRoutes);
app.use("/api/agg", aggRoutes);

// ------------------------
// 🔹 Обычные страницы
// ------------------------
app.get("/", (req, res) => {
  res.render("index", { user: req.user });
});

app.post("/set-theme", (req, res) => {
  const { theme } = req.body;
  res.cookie("theme", theme, { maxAge: 7 * 24 * 3600000 });
  res.redirect(req.get("referer") || "/");
});

// ------------------------
// 🔹 Register/Login
// ------------------------
app.get("/register", (req, res) => res.render("register"));

app.post("/register", async (req, res) => {
  const { username, password } = req.body;

  const existing = await User.findOne({ username });
  if (existing) {
    return res.status(400).send("Користувач уже існує");
  }

  const newUser = new User({ username, password });
  await newUser.save();

  res.redirect("/login");
});

app.get("/login", (req, res) => {
  res.render("login", { query: req.query });
});

app.post(
  "/login",
  passport.authenticate("local", {
    successRedirect: "/dashboard",
    failureRedirect: "/login?error=true",
  })
);

app.get("/logout", (req, res, next) => {
  req.logout((err) => {
    if (err) return next(err);
    res.redirect("/");
  });
});

// ------------------------
// 🔹 API register (для Thunder Client)
// ------------------------
app.post("/api/register", async (req, res) => {
  try {
    const { username, password } = req.body;
    const exist = await User.findOne({ username });

    if (exist) {
      return res.status(400).json({ message: "Користувач уже існує" });
    }

    const newUser = new User({ username, password });
    await newUser.save();

    res.status(201).json({ message: "OK" });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Server error" });
  }
});

// ------------------------
// 🔹 MiddleWare для приватных страниц
// ------------------------
function ensureAuthenticated(req, res, next) {
  if (req.isAuthenticated()) return next();
  res.status(401).send("Неавторизовано. Увійдіть у систему.");
}

app.get("/dashboard", ensureAuthenticated, (req, res) => {
  res.render("dashboard", { user: req.user });
});

// ------------------------
// 🔹 CRUD (ДЗ 66.1)
// ------------------------
app.get("/api/users", async (req, res) => {
  try {
    const filter = req.query.filter ? JSON.parse(req.query.filter) : {};
    const proj = req.query.projection
      ? JSON.parse(req.query.projection)
      : {};
    const users = await User.find(filter, proj);
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/users", async (req, res) => {
  try {
    const data = req.body;

    if (Array.isArray(data)) {
      const r = await User.insertMany(data);
      return res.json({
        message: "Користувачів додано",
        count: r.length,
      });
    }

    const user = new User(data);
    await user.save();
    res.json({ message: "Користувача додано", id: user._id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch("/api/users/updateOne", async (req, res) => {
  try {
    const { filter, update } = req.body;
    const r = await User.updateOne(filter, { $set: update });
    res.json({
      message: "Оновлено 1 документ",
      modifiedCount: r.modifiedCount,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch("/api/users/updateMany", async (req, res) => {
  try {
    const { filter, update } = req.body;
    const r = await User.updateMany(filter, { $set: update });
    res.json({
      message: "Оновлено кілька документів",
      modifiedCount: r.modifiedCount,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put("/api/users/replaceOne", async (req, res) => {
  try {
    const { filter, replacement } = req.body;
    const r = await User.replaceOne(filter, replacement);
    res.json({
      message: "Документ замінено",
      modifiedCount: r.modifiedCount,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/users/deleteOne", async (req, res) => {
  try {
    const { filter } = req.body;
    const r = await User.deleteOne(filter);
    res.json({
      message: "🗑️ Видалено 1 документ",
      deletedCount: r.deletedCount,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/users/deleteMany", async (req, sres) => {
  try {
    const { filter } = req.body;
    const r = await User.deleteMany(filter);
    res.json({
      message: "🗑️ Видалено кілька документів",
      deletedCount: r.deletedCount,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ------------------------
// 🔹 Запуск сервера
// ------------------------
app.listen(PORT, () =>
  console.log(`✅ Сервер запущено на порту ${PORT}`)
);
