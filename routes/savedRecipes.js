const express = require("express");
const pool = require("../db/pool");
const requireAuth = require("../middleware/authMiddleware");

const router = express.Router();

// retrieve all saved recipe ids for the logged in user
router.get("/", requireAuth, async (req, res) => {
    try {
        const userId = req.session.user.user_id;

        const result = await pool.query(
            `SELECT recipe_id
             FROM saved_recipes
             WHERE user_id = $1
             ORDER BY saved_at DESC`,
            [userId]
        );

        res.json(result.rows.map(row => row.recipe_id));

    } catch (error) {
        console.error("Error retrieving saved recipes:", error);

        res.status(500).json({
            error: "Unable to retrieve saved recipes."
        });
    }
});

// save a recipe for the logged in user
router.post("/:id", requireAuth, async (req, res) => {
    try {
        const userId = req.session.user.user_id;
        const recipeId = Number(req.params.id);

        // validate the recipe id
        if (!Number.isInteger(recipeId) || recipeId <= 0 || recipeId > 2147483647) {
            return res.status(400).json({
                error: "Invalid recipe ID."
            });
        }

        // check if the recipe exists
        const recipe = await pool.query(
            `SELECT recipe_id
             FROM recipes
             WHERE recipe_id = $1`,
            [recipeId]
        );

        if (recipe.rows.length === 0) {
            return res.status(404).json({
                error: "Recipe not found."
            });
        }

        // save the recipe and prevent duplicate bookmarks
        await pool.query(
            `INSERT INTO saved_recipes (user_id, recipe_id)
             VALUES ($1, $2)
             ON CONFLICT (user_id, recipe_id) DO NOTHING`,
            [userId, recipeId]
        );

        res.status(200).json({
            message: "Recipe saved successfully."
        });

    } catch (error) {
        console.error("Error saving recipe:", error);

        res.status(500).json({
            error: "Unable to save recipe."
        });
    }
});

// remove a recipe from the users saved recipes
router.delete("/:id", requireAuth, async (req, res) => {
    try {
        const userId = req.session.user.user_id;
        const recipeId = Number(req.params.id);

        // validate the recipe id
        if (!Number.isInteger(recipeId) || recipeId <= 0 || recipeId > 2147483647) {
            return res.status(400).json({
                error: "Invalid recipe ID."
            });
        }

        // remove the bookmark belonging to the logged in user
        await pool.query(
            `DELETE FROM saved_recipes
             WHERE user_id = $1 AND recipe_id = $2`,
            [userId, recipeId]
        );

        res.status(200).json({
            message: "Recipe removed from saved recipes."
        });

    } catch (error) {
        console.error("Error removing saved recipe:", error);

        res.status(500).json({
            error: "Unable to remove saved recipe."
        });
    }
});

module.exports = router;
