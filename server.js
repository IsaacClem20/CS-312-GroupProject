// Required imports
const session = require("express-session");
const PgSession = require("connect-pg-simple")(session);
const authRoutes = require("./routes/auth");
const requireAuth = require("./middleware/authMiddleware");
const userRoutes = require("./routes/users");
const recipeRoutes = require("./routes/recipes");
const ratingRoutes = require("./routes/ratings");
const commentRoutes = require("./routes/comments");
const savedRecipeRoutes = require("./routes/savedRecipes");
const collectionRoutes = require("./routes/collections");

// Import PostgreSQL connection pool
const pool = require("./db/pool");

// Load environment variables from .env
require("dotenv").config();

// Import Express
const express = require("express");

// Initialize Express application
const app = express();

// Configure middleware to parse incoming JSON requests
app.use(express.json());

// Configure middleware to parse form submissions
app.use(express.urlencoded({ extended: true }));

// Configure session management using PostgreSQL
app.use(
    session({
        store: new PgSession({
            pool: pool,
            createTableIfMissing: true
        }),
        secret: process.env.SESSION_SECRET,
        resave: false,
        saveUninitialized: false,
        cookie: {
            maxAge: 1000 * 60 * 60 * 24, // 24 hours
            httpOnly: true,
            secure: false, // Set to true when deploying with HTTPS
            sameSite: "lax"
        }
    })
);

// Set the server port
const PORT = process.env.PORT || 3000;

// Authentication routes
app.use("/api/auth", authRoutes);

// Temporary endpoint to test authentication middleware
app.get("/api/protected-test", requireAuth, (req, res) => {
    res.json({
        message: "You are authenticated!",
        user: req.session.user
    });
});


 // check whether the user is currently logged in
app.get("/api/auth/session", (req, res) => {
    // return the current user if a session exists
    if (req.session && req.session.user) {
        return res.json({
            loggedIn: true,
            user: req.session.user
        });
    }

    // return logged out status if no session exists
    res.json({
        loggedIn: false,
        user: null
    });
});


// User profile routes
app.use("/api/users", userRoutes);

// Recipe management routes
app.use("/api/recipes", recipeRoutes);

// Recipe rating routes
app.use("/api/ratings", ratingRoutes);

// Recipe comment routes
app.use("/api/comments", commentRoutes);
// saved recipe routes
app.use("/api/saved-recipes", savedRecipeRoutes);

// collection routes
app.use("/api/collections", collectionRoutes);

// serve the frontend files
app.use(express.static("public"));
app.use(express.static("css"));
app.use(express.static("js"));

// serve the recipe homepage
app.get("/", (req, res) => {
    res.sendFile(__dirname + "/public/index.html");
});

// Health check endpoint
app.get("/api/health", (req, res) => {
    res.json({
        status: "OK",
        message: "Server is running successfully"
    });
});

// Test PostgreSQL database connection
app.get("/api/db-test", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT NOW() AS current_time"
        );

        res.json({
            status: "Connected",
            database: "recipe_sharing_db",
            time: result.rows[0].current_time
        });

    } catch (error) {
        console.error("Database connection failed:", error);

        res.status(500).json({
            status: "Error",
            message: "Could not connect to PostgreSQL"
        });
    }
});

// Start the server
app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
