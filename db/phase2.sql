
-- ==========================================
-- Recipe Sharing Platform
-- Phase 2 Database Expansion
-- ==========================================

BEGIN;

-- ==========================================
-- 1. RATINGS TABLE
-- Stores individual user ratings for recipes
-- ==========================================

CREATE TABLE IF NOT EXISTS ratings (
    rating_id SERIAL PRIMARY KEY,

    recipe_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,

    rating INTEGER NOT NULL
        CHECK (rating BETWEEN 1 AND 5),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (recipe_id)
        REFERENCES recipes(recipe_id)
        ON DELETE CASCADE,

    FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE,

    UNIQUE (recipe_id, user_id)
);


-- ==========================================
-- 2. COMMENTS TABLE
-- Stores user comments on recipes
-- ==========================================

CREATE TABLE IF NOT EXISTS comments (
    comment_id SERIAL PRIMARY KEY,

    recipe_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,

    comment_text TEXT NOT NULL
        CHECK (LENGTH(TRIM(comment_text)) > 0),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (recipe_id)
        REFERENCES recipes(recipe_id)
        ON DELETE CASCADE,

    FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE
);


-- ==========================================
-- 3. INDEXES
-- Improve rating and comment lookups
-- ==========================================

CREATE INDEX IF NOT EXISTS idx_ratings_user_id
    ON ratings(user_id);

CREATE INDEX IF NOT EXISTS idx_comments_recipe_id
    ON comments(recipe_id);

CREATE INDEX IF NOT EXISTS idx_comments_user_id
    ON comments(user_id);

COMMIT;
