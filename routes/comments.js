
const express = require("express");
const pool = require("../db/pool");
const requireAuth = require("../middleware/authMiddleware");

const router = express.Router();


// Validate database IDs
function isValidId(id) {
    return Number.isInteger(id) &&
        id > 0 &&
        id <= 2147483647;
}


// Validate comment text
function isValidComment(text) {
    return typeof text === "string" &&
        text.trim().length > 0 &&
        text.trim().length <= 2000;
}


// GET /api/comments/:recipeId
// Retrieve all comments for a recipe
router.get("/:recipeId", async (req, res) => {

    const recipeId = Number(req.params.recipeId);

    try {
        // 1. Validate recipe ID
        if (!isValidId(recipeId)) {
            return res.status(400).json({
                error: "Invalid recipe ID."
            });
        }

        // 2. Verify recipe exists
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

        // 3. Retrieve comments and usernames
        const result = await pool.query(
            `SELECT
                comments.comment_id,
                comments.recipe_id,
                comments.user_id,
                comments.comment_text,
                comments.created_at,
                comments.updated_at,
                users.username
             FROM comments
             JOIN users
                ON comments.user_id = users.user_id
             WHERE comments.recipe_id = $1
             ORDER BY comments.created_at DESC,
                      comments.comment_id DESC`,
            [recipeId]
        );

        return res.status(200).json(result.rows);

    } catch (error) {
        console.error("Comment retrieval error:", error);

        return res.status(500).json({
            error: "Unable to retrieve comments."
        });
    }
});


// POST /api/comments/:recipeId
// Submit a new comment
router.post("/:recipeId", requireAuth, async (req, res) => {

    const recipeId = Number(req.params.recipeId);
    const userId = req.session.user.user_id;
    const { comment_text } = req.body || {};

    try {
        // 1. Validate recipe ID
        if (!isValidId(recipeId)) {
            return res.status(400).json({
                error: "Invalid recipe ID."
            });
        }

        // 2. Validate comment text
        if (!isValidComment(comment_text)) {
            return res.status(400).json({
                error: "Comment must contain 1 to 2000 characters."
            });
        }

        // 3. Verify recipe exists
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

        // 4. Insert the new comment
        const result = await pool.query(
            `INSERT INTO comments (
                recipe_id,
                user_id,
                comment_text
             )
             VALUES ($1, $2, $3)
             RETURNING *`,
            [recipeId, userId, comment_text.trim()]
        );

        return res.status(201).json({
            message: "Comment submitted successfully.",
            comment: result.rows[0]
        });

    } catch (error) {
        console.error("Comment submission error:", error);

        return res.status(500).json({
            error: "Unable to submit comment."
        });
    }
});


// PUT /api/comments/:commentId
// Update an existing comment
router.put("/:commentId", requireAuth, async (req, res) => {

    const commentId = Number(req.params.commentId);
    const userId = req.session.user.user_id;
    const { comment_text } = req.body || {};

    try {
        // 1. Validate comment ID
        if (!isValidId(commentId)) {
            return res.status(400).json({
                error: "Invalid comment ID."
            });
        }

        // 2. Validate updated comment text
        if (!isValidComment(comment_text)) {
            return res.status(400).json({
                error: "Comment must contain 1 to 2000 characters."
            });
        }

        // 3. Verify comment exists
        const existingComment = await pool.query(
            `SELECT user_id
             FROM comments
             WHERE comment_id = $1`,
            [commentId]
        );

        if (existingComment.rows.length === 0) {
            return res.status(404).json({
                error: "Comment not found."
            });
        }

        // 4. Verify ownership
        if (Number(existingComment.rows[0].user_id) !== Number(userId)) {
            return res.status(403).json({
                error: "You can only edit your own comments."
            });
        }

        // 5. Update the comment
        const result = await pool.query(
            `UPDATE comments
             SET comment_text = $1,
                 updated_at = CURRENT_TIMESTAMP
             WHERE comment_id = $2
               AND user_id = $3
             RETURNING *`,
            [comment_text.trim(), commentId, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: "Comment not found."
            });
        }

        return res.status(200).json({
            message: "Comment updated successfully.",
            comment: result.rows[0]
        });

    } catch (error) {
        console.error("Comment update error:", error);

        return res.status(500).json({
            error: "Unable to update comment."
        });
    }
});


// DELETE /api/comments/:commentId
// Delete an existing comment
router.delete("/:commentId", requireAuth, async (req, res) => {

    const commentId = Number(req.params.commentId);
    const userId = req.session.user.user_id;

    try {
        // 1. Validate comment ID
        if (!isValidId(commentId)) {
            return res.status(400).json({
                error: "Invalid comment ID."
            });
        }

        // 2. Verify comment exists
        const existingComment = await pool.query(
            `SELECT user_id
             FROM comments
             WHERE comment_id = $1`,
            [commentId]
        );

        if (existingComment.rows.length === 0) {
            return res.status(404).json({
                error: "Comment not found."
            });
        }

        // 3. Verify ownership
        if (Number(existingComment.rows[0].user_id) !== Number(userId)) {
            return res.status(403).json({
                error: "You can only delete your own comments."
            });
        }

        // 4. Delete the comment
        const result = await pool.query(
            `DELETE FROM comments
             WHERE comment_id = $1
               AND user_id = $2
             RETURNING comment_id`,
            [commentId, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: "Comment not found."
            });
        }

        return res.status(200).json({
            message: "Comment deleted successfully."
        });

    } catch (error) {
        console.error("Comment deletion error:", error);

        return res.status(500).json({
            error: "Unable to delete comment."
        });
    }
});


module.exports = router;
