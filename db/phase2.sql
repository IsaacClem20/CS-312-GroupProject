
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

-- ==========================================
-- 4. SAVED RECIPES TABLE
-- stores recipes bookmarked by users
-- ==========================================

CREATE TABLE IF NOT EXISTS saved_recipes (
    user_id INTEGER NOT NULL,
    recipe_id INTEGER NOT NULL,

    saved_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (user_id, recipe_id),

    FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE,

    FOREIGN KEY (recipe_id)
        REFERENCES recipes(recipe_id)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_saved_recipes_recipe_id
    ON saved_recipes(recipe_id);


-- stores collections created by users
CREATE TABLE IF NOT EXISTS collections (
    collection_id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL,
    name VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE,

    UNIQUE (user_id, name),
    UNIQUE (collection_id, user_id)
);

-- stores saved recipes inside collections
CREATE TABLE IF NOT EXISTS collection_recipes (
    collection_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    recipe_id INTEGER NOT NULL,
    added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (collection_id, recipe_id),

    FOREIGN KEY (collection_id, user_id)
        REFERENCES collections(collection_id, user_id)
        ON DELETE CASCADE,

    FOREIGN KEY (user_id, recipe_id)
        REFERENCES saved_recipes(user_id, recipe_id)
        ON DELETE CASCADE
);

-- improve collection lookup performance
CREATE INDEX IF NOT EXISTS idx_collections_user_id
    ON collections(user_id);

CREATE INDEX IF NOT EXISTS idx_collection_recipes_saved
    ON collection_recipes(user_id, recipe_id);

COMMIT;
