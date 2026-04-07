require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");
const cookieParser = require("cookie-parser");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const Feedback = require("./models/Feedback");

const app = express();
const port = process.env.PORT || 5000;
const mongoUri = process.env.MONGODB_URI;
const dbName = process.env.DB_NAME || "swasthalink_feedback";
const googleClientId = process.env.GOOGLE_CLIENT_ID;
const authJwtSecret = process.env.AUTH_JWT_SECRET;
const authCookieName = process.env.AUTH_COOKIE_NAME || "swastha_auth";
const authCookieSecure = process.env.AUTH_COOKIE_SECURE === "true" || process.env.NODE_ENV === "production";
const authCookieMaxAge = 1000 * 60 * 60 * 24 * 7;
const googleClient = googleClientId ? new OAuth2Client(googleClientId) : null;

if (!mongoUri) {
  console.error("MONGODB_URI is missing. Add it to your .env file.");
  process.exit(1);
}

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "public")));

mongoose
  .connect(mongoUri, { dbName })
  .then(() => {
    console.log(`MongoDB connected successfully (db: ${dbName})`);
  })
  .catch((error) => {
    console.error("MongoDB connection error:", error.message);
    process.exit(1);
  });

function signAuthToken(user) {
  if (!authJwtSecret) {
    return null;
  }

  return jwt.sign(
    {
      sub: user.sub,
      email: user.email,
      name: user.name,
      picture: user.picture,
    },
    authJwtSecret,
    { expiresIn: "7d" }
  );
}

function readAuthUser(req) {
  const token = req.cookies?.[authCookieName];
  if (!token || !authJwtSecret) {
    return null;
  }

  try {
    return jwt.verify(token, authJwtSecret);
  } catch (_error) {
    return null;
  }
}

function requireAuth(req, res, next) {
  const user = readAuthUser(req);
  if (!user) {
    return res.status(401).json({ ok: false, message: "Authentication required" });
  }

  req.authUser = user;
  return next();
}

function setAuthCookie(res, token) {
  res.cookie(authCookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: authCookieSecure,
    maxAge: authCookieMaxAge,
    path: "/",
  });
}

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    message: "SwasthaLink feedback service is healthy",
    dbState: mongoose.connection.readyState,
  });
});

app.get("/api/auth/config", (_req, res) => {
  res.json({
    ok: true,
    loginEnabled: Boolean(googleClientId && authJwtSecret),
    googleClientId: googleClientId || "",
  });
});

app.get("/api/auth/me", (req, res) => {
  const user = readAuthUser(req);
  if (!user) {
    return res.json({ ok: true, authenticated: false, user: null });
  }

  return res.json({ ok: true, authenticated: true, user });
});

app.post("/api/auth/google", async (req, res) => {
  try {
    if (!googleClient || !authJwtSecret) {
      return res.status(503).json({
        ok: false,
        message: "Google login is not configured on the server",
      });
    }

    const { credential } = req.body || {};
    if (!credential) {
      return res.status(400).json({ ok: false, message: "Missing Google credential" });
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: googleClientId,
    });

    const payload = ticket.getPayload();
    if (!payload?.email) {
      return res.status(401).json({ ok: false, message: "Unable to verify Google account" });
    }

    const user = {
      sub: payload.sub,
      email: payload.email,
      name: payload.name || payload.email,
      picture: payload.picture || "",
    };

    const token = signAuthToken(user);
    if (!token) {
      return res.status(503).json({ ok: false, message: "Authentication session could not be created" });
    }

    setAuthCookie(res, token);

    res.json({
      ok: true,
      user,
    });
  } catch (_error) {
    res.status(401).json({ ok: false, message: "Google sign-in failed" });
  }
});

app.post("/api/auth/logout", (_req, res) => {
  res.clearCookie(authCookieName, { path: "/" });
  res.json({ ok: true });
});

app.post("/api/feedback", requireAuth, async (req, res) => {
  try {
    const feedback = await Feedback.create({
      ...req.body,
      submittedByName: req.authUser.name,
      submittedByEmail: req.authUser.email,
      googleSub: req.authUser.sub,
    });
    res.status(201).json({
      ok: true,
      message: "Feedback submitted successfully",
      id: feedback._id,
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({
        ok: false,
        message: "Please check required fields and rating values",
        details: Object.values(error.errors).map((e) => e.message),
      });
    }

    return res.status(500).json({
      ok: false,
      message: "Unable to save feedback right now",
    });
  }
});

app.get("/api/feedback", requireAuth, async (_req, res) => {
  try {
    const rows = await Feedback.find({})
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json({ ok: true, data: rows });
  } catch (_error) {
    res.status(500).json({ ok: false, message: "Unable to fetch feedback" });
  }
});

app.get("/api/stats", requireAuth, async (_req, res) => {
  try {
    const [stats] = await Feedback.aggregate([
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          avgOverall: { $avg: "$overallRating" },
          avgInnovation: { $avg: "$innovationRating" },
          avgImpact: { $avg: "$impactRating" },
          avgUX: { $avg: "$uxRating" },
          avgTechnical: { $avg: "$technicalRating" },
        },
      },
    ]);

    const recommendationBreakdown = await Feedback.aggregate([
      {
        $group: {
          _id: "$recommendation",
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
    ]);

    res.json({
      ok: true,
      data: {
        count: stats?.count || 0,
        avgOverall: +(stats?.avgOverall || 0).toFixed(2),
        avgInnovation: +(stats?.avgInnovation || 0).toFixed(2),
        avgImpact: +(stats?.avgImpact || 0).toFixed(2),
        avgUX: +(stats?.avgUX || 0).toFixed(2),
        avgTechnical: +(stats?.avgTechnical || 0).toFixed(2),
        recommendationBreakdown,
      },
    });
  } catch (_error) {
    res.status(500).json({ ok: false, message: "Unable to fetch stats" });
  }
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
