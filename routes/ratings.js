
const express = require("express");
const pool = require("../db/pool");
const requireAuth = require("../middleware/authMiddleware");

const router = express.Router();


// POST /api/ratings/:recipeId
// Submit or update a rating for a recipe
router.post("/:recipeId", requireAuth, async (req, res) => {

    const recipeId = Number(req.params.recipeId);
    const userId = req.session.user.user_id;
    const { rating } = req.body;

    try {
        // 1. Validate recipe ID
        if (
            !Number.isInteger(recipeId) ||
            recipeId <= 0 ||
            recipeId > 2147483647
        ) {
            return res.status(400).json({
                error: "Invalid recipe ID."
            });
        }

        // 2. Validate rating
        if (
            !Number.isInteger(rating) ||
            rating < 1 ||
            rating > 5
        ) {
            return res.status(400).json({
                error: "Rating must be a whole number between 1 and 5."
            });
        }

        // 3. Verify that the recipe exists
        const recipeResult = await pool.query(
            `SELECT recipe_id
             FROM recipes
             WHERE recipe_id = $1`,
            [recipeId]
        );

        if (recipeResult.rows.length === 0) {
            return res.status(404).json({
                error: "Recipe not found."
            });
        }

        // 4. Insert or update the user's rating
        const result = await pool.query(
            `INSERT INTO ratings (
                recipe_id,
                user_id,
                rating
            )
            VALUES ($1, $2, $3)
            ON CONFLICT (recipe_id, user_id)
            DO UPDATE SET
                rating = EXCLUDED.rating,
                updated_at = CURRENT_TIMESTAMP
            RETURNING *`,
            [recipeId, userId, rating]
        );

        // 5. Return successful response
        return res.status(200).json({
            message: "Rating saved successfully.",
            rating: result.rows[0]
        });

    } catch (error) {
        console.error("Rating submission error:", error);

        return res.status(500).json({
            error: "Unable to save rating."
        });
    }
});


// GET /api/ratings/:recipeId
// Retrieve all ratings for a specific recipe
router.get("/:recipeId", async (req, res) => {

    const recipeId = Number(req.params.recipeId);

    try {
        // 1. Validate recipe ID
        if (
            !Number.isInteger(recipeId) ||
            recipeId <= 0 ||
            recipeId > 2147483647
        ) {
            return res.status(400).json({
                error: "Invalid recipe ID."
            });
        }

        // 2. Verify that the recipe exists
        const recipeResult = await pool.query(
            `SELECT recipe_id
             FROM recipes
             WHERE recipe_id = $1`,
            [recipeId]
        );

        if (recipeResult.rows.length === 0) {
            return res.status(404).json({
                error: "Recipe not found."
            });
        }

        // 3. Retrieve ratings and associated usernames
        const result = await pool.query(
            `SELECT
                ratings.rating_id,
                ratings.recipe_id,
                ratings.user_id,
                ratings.rating,
                ratings.created_at,
                ratings.updated_at,
                users.username
             FROM ratings
             JOIN users
                ON ratings.user_id = users.user_id
             WHERE ratings.recipe_id = $1
             ORDER BY ratings.updated_at DESC`,
            [recipeId]
        );

        // 4. Return ratings
        return res.status(200).json(result.rows);

    } catch (error) {
        console.error("Rating retrieval error:", error);

        return res.status(500).json({
            error: "Unable to retrieve ratings."
        });
    }
});


module.exports = router;
