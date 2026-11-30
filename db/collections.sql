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