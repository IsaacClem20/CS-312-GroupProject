const express = require("express");
const pool = require("../db/pool");
const requireAuth = require("../middleware/authMiddleware");

const router = express.Router();

// validate database ids
function validId(id) {
    return Number.isInteger(id) && id > 0 && id <= 2147483647;
}

// retrieve all collections belonging to the user
router.get("/", requireAuth, async (req, res) => {
    try {
        const userId = req.session.user.user_id;

        const result = await pool.query(
            `SELECT c.collection_id, c.name, c.created_at,
                COALESCE(
                    ARRAY_AGG(cr.recipe_id)
                    FILTER (WHERE cr.recipe_id IS NOT NULL),
                    '{}'
                ) AS recipe_ids
             FROM collections c
             LEFT JOIN collection_recipes cr
                ON c.collection_id = cr.collection_id
             WHERE c.user_id = $1
             GROUP BY c.collection_id
             ORDER BY c.created_at DESC`,
            [userId]
        );

        res.json(result.rows);
    } catch (error) {
        console.error("Error retrieving collections:", error);
        res.status(500).json({
            error: "Unable to retrieve collections."
        });
    }
});

// create a new collection
router.post("/", requireAuth, async (req, res) => {
    try {
        const userId = req.session.user.user_id;
        const name = String(req.body.name || "").trim();

        // validate the collection name
        if (!name || name.length > 100) {
            return res.status(400).json({
                error: "Collection name must contain 1 to 100 characters."
            });
        }

        const result = await pool.query(
            `INSERT INTO collections (user_id, name)
             VALUES ($1, $2)
             RETURNING *`,
            [userId, name]
        );

        res.status(201).json(result.rows[0]);
    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({
                error: "A collection with this name already exists."
            });
        }

        console.error("Error creating collection:", error);
        res.status(500).json({
            error: "Unable to create collection."
        });
    }
});

// delete a collection belonging to the user
router.delete("/:id", requireAuth, async (req, res) => {
    try {
        const userId = req.session.user.user_id;
        const collectionId = Number(req.params.id);

        if (!validId(collectionId)) {
            return res.status(400).json({
                error: "Invalid collection ID."
            });
        }

        const result = await pool.query(
            `DELETE FROM collections
             WHERE collection_id = $1 AND user_id = $2
             RETURNING collection_id`,
            [collectionId, userId]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                error: "Collection not found."
            });
        }

        res.json({
            message: "Collection deleted successfully."
        });
    } catch (error) {
        console.error("Error deleting collection:", error);
        res.status(500).json({
            error: "Unable to delete collection."
        });
    }
});

// add a saved recipe to a collection
router.post("/:id/recipes/:recipeId", requireAuth, async (req, res) => {
    try {
        const userId = req.session.user.user_id;
        const collectionId = Number(req.params.id);
        const recipeId = Number(req.params.recipeId);

        if (!validId(collectionId) || !validId(recipeId)) {
            return res.status(400).json({
                error: "Invalid collection or recipe ID."
            });
        }

        // check that the collection belongs to the user
        const collection = await pool.query(
            `SELECT collection_id FROM collections
             WHERE collection_id = $1 AND user_id = $2`,
            [collectionId, userId]
        );

        if (collection.rowCount === 0) {
            return res.status(404).json({
                error: "Collection not found."
            });
        }

        // check that the recipe is already bookmarked
        const saved = await pool.query(
            `SELECT recipe_id FROM saved_recipes
             WHERE user_id = $1 AND recipe_id = $2`,
            [userId, recipeId]
        );

        if (saved.rowCount === 0) {
            return res.status(400).json({
                error: "Bookmark the recipe before adding it to a collection."
            });
        }

        // prevent duplicate recipes in the same collection
        await pool.query(
            `INSERT INTO collection_recipes
                (collection_id, user_id, recipe_id)
             VALUES ($1, $2, $3)
             ON CONFLICT (collection_id, recipe_id) DO NOTHING`,
            [collectionId, userId, recipeId]
        );

        res.json({
            message: "Recipe added to collection."
        });
    } catch (error) {
        console.error("Error adding recipe:", error);
        res.status(500).json({
            error: "Unable to add recipe to collection."
        });
    }
});

// remove a recipe from a collection
router.delete("/:id/recipes/:recipeId", requireAuth, async (req, res) => {
    try {
        const userId = req.session.user.user_id;
        const collectionId = Number(req.params.id);
        const recipeId = Number(req.params.recipeId);

        if (!validId(collectionId) || !validId(recipeId)) {
            return res.status(400).json({
                error: "Invalid collection or recipe ID."
            });
        }

        await pool.query(
            `DELETE FROM collection_recipes
             WHERE collection_id = $1
                AND user_id = $2
                AND recipe_id = $3`,
            [collectionId, userId, recipeId]
        );

        res.json({
            message: "Recipe removed from collection."
        });
    } catch (error) {
        console.error("Error removing recipe:", error);
        res.status(500).json({
            error: "Unable to remove recipe from collection."
        });
    }
});

module.exports = router;