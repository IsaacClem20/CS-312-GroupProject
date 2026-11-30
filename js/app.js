// get the main page elements
const recipeForm = document.getElementById("recipeForm");
const recipeList = document.getElementById("recipeList");
const favoritesList = document.getElementById("favoritesList");
let allRecipes = [];
let favoriteIds = [];
let allCollections = [];
let currentUser = null;
let accountVersion = 0;
let favoriteBusy = false;

// Rating system state
let activeRecipeId = null;
let selectedRating = 0;
let ratingViewVersion = 0;

// Comment system state
let activeCommentRecipeId = null;
let commentCurrentUser = null;
let editingCommentId = null;
let commentViewVersion = 0;
let commentBusy = false;

// retrieve the current users saved recipe ids
function getFavoriteIds() {
    return favoriteIds;
}

// load recipes from postgresql
async function loadRecipes() {
    try {
        const response = await fetch("/api/recipes");
        if (!response.ok) throw new Error("unable to load recipes");

        const recipes = await response.json();
        allRecipes = recipes.map(recipe => ({
            id: recipe.recipe_id,
            userId: recipe.user_id,
            name: recipe.title,
            ingredients: recipe.ingredients,
            steps: recipe.instructions,
            cuisine: recipe.cuisine,
            category: recipe.meal_type,
            time: recipe.cooking_time,
            dietaryTags: recipe.dietary_tags || [],
            difficulty: recipe.difficulty,
            image: recipe.image_path,
            dateAdded: recipe.created_at,
            username: recipe.username,
            averageRating: Number(recipe.average_rating) || 0,
            ratingCount: Number(recipe.rating_count) || 0
        }));

        applyFilters();
        displayFavorites();
        displayCollections();
        updateDashboard();

        if (currentUser) {
            await refreshUserData();
        }
    } catch (error) {
        console.error("error loading recipes", error);
        alert("Unable to load recipes from the database.");
    }
}

// filter and sort a list of recipes
function filterAndSort(recipes) {
    const search = document.getElementById("searchBar").value.trim().toLowerCase();
    const category = document.getElementById("categoryFilter").value;
    const sort = document.getElementById("sortCriteria").value;
    const minimumRating = Number(document.getElementById("ratingFilter").value);

    const filtered = recipes.filter(recipe => {

        // search by name ingredients or cuisine
        const matchesSearch = [
            recipe.name,
            recipe.ingredients,
            recipe.cuisine
        ].some(value =>
            String(value || "").toLowerCase().includes(search)
        );

        const dietaryFilters = ["Vegan", "Low-Carb"];

        const matchesCategory = !category ||
            (dietaryFilters.includes(category)
                ? recipe.dietaryTags.some(tag =>
                    tag.toLowerCase() === category.toLowerCase()
                )
                : recipe.category === category);

        // filter recipes by their average rating
        const matchesRating = recipe.averageRating >= minimumRating;

        return matchesSearch && matchesCategory && matchesRating;
    });

    // sort recipes based on the selected option
    if (sort === "time") {
        filtered.sort((a, b) => Number(a.time) - Number(b.time));

    } else if (sort === "alphabetical") {
        filtered.sort((a, b) => a.name.localeCompare(b.name));

    } else if (sort === "dateAdded") {
        filtered.sort((a, b) =>
            new Date(b.dateAdded) - new Date(a.dateAdded)
        );

    } else if (sort === "rating") {
        filtered.sort((a, b) =>
            b.averageRating - a.averageRating ||
            b.ratingCount - a.ratingCount
        );
    }

    return filtered;
}

// display all matching recipes
function applyFilters() {
    recipeList.innerHTML = "";
    filterAndSort(allRecipes).forEach(recipe => createRecipeCard(recipe, recipeList));
}

// Format the average rating for display
function formatRecipeRating(recipe) {
    if (!recipe.ratingCount) {
        return "No ratings yet";
    }

    const average = recipe.averageRating;
    const filledStars = Math.round(average);

    const stars =
        "★".repeat(filledStars) +
        "☆".repeat(5 - filledStars);

    const label = recipe.ratingCount === 1
        ? "rating"
        : "ratings";

    return `${stars} ${average.toFixed(1)} (${recipe.ratingCount} ${label})`;
}


// make a recipe card
function createRecipeCard(recipe, targetContainer) {
    const card = document.createElement("div");
    card.className = "card mb-3 recipe-card";

    // only display an image when the database has one
    if (recipe.image) {
        const img = document.createElement("img");
        img.className = "card-img-top";
        img.alt = recipe.name;
        img.src = recipe.image;
        img.onerror = () => img.remove();
        card.appendChild(img);
    }

    const body = document.createElement("div");
    body.className = "card-body";

    const title = document.createElement("h5");
    title.className = "card-title";
    title.textContent = recipe.name;
    body.appendChild(title);


    // Display the recipe's average rating
    const ratingDisplay = document.createElement("p");

    ratingDisplay.className = recipe.ratingCount > 0
        ? "card-text recipe-rating"
        : "card-text text-muted";

    ratingDisplay.textContent = formatRecipeRating(recipe);

    body.appendChild(ratingDisplay);

    // use text content for database values
    const category = document.createElement("p");
    category.className = "card-text";
    category.textContent = `Category: ${recipe.category}`;
    body.appendChild(category);

    // show dietary restrictions on the recipe card
    if (recipe.dietaryTags && recipe.dietaryTags.length > 0) {
        const tags = document.createElement("p");
        tags.className = "card-text text-muted";
        tags.textContent = "Dietary: " + recipe.dietaryTags.join(", ");
        body.appendChild(tags);
}

    const time = document.createElement("p");
    time.className = "card-text";
    time.textContent = `Time: ${recipe.time ? recipe.time + " minutes" : "N/A"}`;
    body.appendChild(time);

    const author = document.createElement("p");
    author.className = "card-text";
    author.textContent = `Posted by: ${recipe.username || "Unknown"}`;
    body.appendChild(author);

    const viewButton = document.createElement("button");
    viewButton.className = "btn btn-primary me-2 mb-2";
    viewButton.textContent = "View Details";
    viewButton.onclick = () => showRecipeDetailsInModal(recipe);
    body.appendChild(viewButton);

    const editButton = document.createElement("button");
    editButton.className = "btn btn-secondary me-2 mb-2";
    editButton.textContent = "Edit";
    editButton.onclick = () => editRecipe(recipe.id);
    body.appendChild(editButton);

    const deleteButton = document.createElement("button");
    deleteButton.className = "btn btn-danger me-2 mb-2";
    deleteButton.textContent = "Delete";
    deleteButton.onclick = () => deleteRecipe(recipe.id);
    body.appendChild(deleteButton);

   // allow logged in users to bookmark recipes
    if (currentUser) {
        const favoriteButton = document.createElement("button");
        const isFavorite = getFavoriteIds().includes(Number(recipe.id));

        favoriteButton.className = isFavorite
            ? "btn btn-warning me-2 mb-2"
            : "btn btn-outline-warning me-2 mb-2";

        favoriteButton.textContent = isFavorite
            ? "Remove Bookmark"
            : "Bookmark";

        favoriteButton.disabled = favoriteBusy;

        favoriteButton.onclick = () => toggleFavoriteStatus(recipe.id);

        body.appendChild(favoriteButton);

        // allow saved recipes to be added to collections
        if (isFavorite) {
            const collectionButton = document.createElement("button");

            collectionButton.className = "btn btn-outline-success mb-2";
            collectionButton.textContent = "Add to Collection";

            collectionButton.onclick = () => addRecipeToCollection(recipe.id);

            body.appendChild(collectionButton);
        }
    }
    card.appendChild(body);
    targetContainer.appendChild(card);
}


// Update the appearance of the rating stars
function updateRatingStars(rating) {
    document.querySelectorAll("#ratingStars button")
        .forEach(button => {
            const value = Number(button.dataset.rating);
            const selected = value <= rating;

            button.textContent = selected ? "★" : "☆";
            button.classList.toggle("selected", selected);
            button.setAttribute(
                "aria-pressed",
                String(value === rating)
            );
        });
}


// Display a rating success or error message
function showRatingMessage(message, isError = false) {
    const element = document.getElementById("ratingMessage");

    element.textContent = message;
    element.className = isError
        ? "mt-2 text-danger"
        : "mt-2 text-success";
}


// Enable or disable the rating buttons
function setRatingBusy(busy) {
    document.querySelectorAll("#ratingStars button")
        .forEach(button => {
            button.disabled = busy;
        });

    document.getElementById("submitRatingBtn").disabled =
        busy || selectedRating === 0;
}


// Prepare the rating section for a recipe
async function loadRatingSection(recipe) {
    const version = ++ratingViewVersion;

    activeRecipeId = recipe.id;
    selectedRating = 0;

    const controls = document.getElementById("ratingControls");
    const loginMessage = document.getElementById("ratingLoginMessage");

    document.getElementById("modalRecipeRating").textContent =
        formatRecipeRating(recipe);

    controls.style.display = "none";
    loginMessage.style.display = "none";

    showRatingMessage("");
    updateRatingStars(0);
    setRatingBusy(true);

    try {
        // Check the current authentication session
        const sessionResponse = await fetch("/api/auth/session", {
            credentials: "same-origin"
        });

        if (!sessionResponse.ok) {
            throw new Error("Unable to check login session.");
        }

        const session = await sessionResponse.json();

        if (version !== ratingViewVersion) return;

        // Guests can view ratings but cannot submit them
        if (!session.loggedIn || !session.user) {
            loginMessage.style.display = "block";
            return;
        }

        // Retrieve the ratings for this recipe
        const response = await fetch(`/api/ratings/${recipe.id}`);

        if (!response.ok) {
            throw new Error("Unable to retrieve ratings.");
        }

        const ratings = await response.json();

        if (version !== ratingViewVersion) return;

        // Find the current user's existing rating
        const existingRating = ratings.find(rating =>
            Number(rating.user_id) === Number(session.user.user_id)
        );

        if (existingRating) {
            selectedRating = Number(existingRating.rating);
        }

        updateRatingStars(selectedRating);

        document.getElementById("submitRatingBtn").textContent =
            existingRating ? "Update Rating" : "Submit Rating";

        controls.style.display = "block";
        setRatingBusy(false);

    } catch (error) {
        if (version === ratingViewVersion) {
            showRatingMessage(error.message, true);
        }
    }
}


// Handle clicking an individual rating star
document.querySelectorAll("#ratingStars button")
    .forEach(button => {
        button.addEventListener("click", () => {
            selectedRating = Number(button.dataset.rating);

            updateRatingStars(selectedRating);

            document.getElementById("submitRatingBtn").disabled = false;

            showRatingMessage("");
        });
    });


// Submit or update the selected rating
document.getElementById("submitRatingBtn")
    .addEventListener("click", async () => {

        if (activeRecipeId === null || selectedRating === 0) {
            return;
        }

        const recipeId = activeRecipeId;
        const version = ratingViewVersion;
        const rating = selectedRating;

        setRatingBusy(true);
        showRatingMessage("");

        try {
            const response = await fetch(
                `/api/ratings/${recipeId}`,
                {
                    method: "POST",
                    credentials: "same-origin",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({ rating })
                }
            );

            const result = await response.json();

            if (!response.ok) {
                if (response.status === 401) {
                    throw new Error("Please log in to rate recipes.");
                }

                throw new Error(
                    result.error || "Unable to save rating."
                );
            }

            // Refresh the recipe cards with the new average
            await loadRecipes();

            // Retrieve the updated recipe
            const updatedRecipe = allRecipes.find(recipe =>
                Number(recipe.id) === Number(recipeId)
            );

            // Only update the modal if it is still showing this recipe
            if (version !== ratingViewVersion) return;

            if (updatedRecipe) {
                document.getElementById("modalRecipeRating").textContent =
                    formatRecipeRating(updatedRecipe);
            }

            document.getElementById("submitRatingBtn").textContent =
                "Update Rating";

            showRatingMessage("Rating saved successfully!");

        } catch (error) {
            if (version === ratingViewVersion) {
                showRatingMessage(error.message, true);
            }
        } finally {
            if (version === ratingViewVersion) {
                setRatingBusy(false);
            }
        }
    });


// Reset rating state when the recipe modal closes
document.getElementById("recipeModal")
    .addEventListener("hidden.bs.modal", () => {
        ratingViewVersion++;
        activeRecipeId = null;
        selectedRating = 0;
    });


// Display comment success or error messages
function showCommentMessage(message, isError = false) {
    const element = document.getElementById("commentMessage");

    element.textContent = message;

    element.className = isError
        ? "mt-2 text-danger"
        : "mt-2 text-success";
}


// Format a comment timestamp
function formatCommentDate(timestamp) {
    const date = new Date(timestamp);

    return date.toLocaleString();
}


// Reset the comment submission form
function resetCommentForm() {
    editingCommentId = null;

    document.getElementById("commentInput").value = "";

    document.getElementById("submitCommentBtn").textContent =
        "Post Comment";

    document.getElementById("cancelCommentEditBtn")
        .style.display = "none";
}


// Prevent duplicate requests
function setCommentBusy(busy) {
    commentBusy = busy;

    document.getElementById("commentInput").disabled = busy;

    document.getElementById("submitCommentBtn").disabled = busy;

    document.getElementById("cancelCommentEditBtn").disabled = busy;

    document.querySelectorAll(".comment-actions button")
        .forEach(button => {
            button.disabled = busy;
        });
}


// Create an individual comment element
function createCommentElement(comment) {

    const container = document.createElement("div");
    container.className = "recipe-comment";

    // Comment header
    const header = document.createElement("div");
    header.className = "comment-header";

    // Username
    const username = document.createElement("span");
    username.className = "comment-username";
    username.textContent = comment.username;

    // Timestamp
    const date = document.createElement("span");
    date.className = "comment-date";
    date.textContent = formatCommentDate(comment.created_at);

    // Indicate if the comment has been edited
    if (
        new Date(comment.updated_at).getTime() >
        new Date(comment.created_at).getTime()
    ) {
        date.textContent += " (edited)";
    }

    header.appendChild(username);
    header.appendChild(date);

    container.appendChild(header);

    // Comment text
    const text = document.createElement("p");
    text.className = "comment-text";
    text.textContent = comment.comment_text;

    container.appendChild(text);

    // Check whether the logged-in user owns this comment
    const isOwner = commentCurrentUser &&
        Number(commentCurrentUser.user_id) ===
        Number(comment.user_id);

    if (isOwner) {

        const actions = document.createElement("div");
        actions.className = "comment-actions";

        // Edit button
        const editButton = document.createElement("button");

        editButton.type = "button";
        editButton.className = "btn btn-sm btn-outline-primary";
        editButton.textContent = "Edit";
        editButton.disabled = commentBusy;

        editButton.addEventListener("click", () => {
            startCommentEdit(comment);
        });

        // Delete button
        const deleteButton = document.createElement("button");

        deleteButton.type = "button";
        deleteButton.className = "btn btn-sm btn-outline-danger";
        deleteButton.textContent = "Delete";
        deleteButton.disabled = commentBusy;

        deleteButton.addEventListener("click", () => {
            deleteComment(comment.comment_id);
        });

        actions.appendChild(editButton);
        actions.appendChild(deleteButton);

        container.appendChild(actions);
    }

    return container;
}


// Retrieve and display all comments for a recipe
async function loadComments(recipeId, version = commentViewVersion) {

    const response = await fetch(
        `/api/comments/${recipeId}`
    );

    if (!response.ok) {
        throw new Error("Unable to retrieve comments.");
    }

    const comments = await response.json();

    // Ignore responses belonging to a previously opened recipe
    if (version !== commentViewVersion) {
        return;
    }

    const commentsList = document.getElementById(
        "recipeCommentsList"
    );

    commentsList.replaceChildren();

    // Update the comment count
    document.getElementById("commentCount").textContent =
        comments.length;

    // Handle recipes without comments
    if (comments.length === 0) {

        const emptyMessage = document.createElement("p");

        emptyMessage.className = "text-muted";
        emptyMessage.textContent =
            "No comments yet. Be the first to leave one!";

        commentsList.appendChild(emptyMessage);

        return;
    }

    // Display each comment
    comments.forEach(comment => {

        commentsList.appendChild(
            createCommentElement(comment)
        );

    });
}


// Prepare the comment section when a recipe opens
async function loadCommentSection(recipe) {

    const version = ++commentViewVersion;

    activeCommentRecipeId = recipe.id;
    commentCurrentUser = null;

    const commentForm = document.getElementById("commentForm");

    const loginMessage = document.getElementById(
        "commentLoginMessage"
    );

    const commentsList = document.getElementById(
        "recipeCommentsList"
    );

    // Reset the previous recipe's comment state
    resetCommentForm();
    showCommentMessage("");
    setCommentBusy(false);

    commentForm.style.display = "none";
    loginMessage.style.display = "none";

    document.getElementById("commentCount").textContent = "0";

    commentsList.textContent = "Loading comments...";

    try {
        // Check the current authentication session
        const response = await fetch("/api/auth/session", {
            credentials: "same-origin"
        });

        if (!response.ok) {
            throw new Error("Unable to check login session.");
        }

        const session = await response.json();

        if (version !== commentViewVersion) return;

        // Determine whether the user is logged in
        if (session.loggedIn && session.user) {

            commentCurrentUser = session.user;

            commentForm.style.display = "block";

        } else {

            loginMessage.style.display = "block";

        }

    } catch (error) {

        if (version !== commentViewVersion) return;

        showCommentMessage(error.message, true);
    }

    // Comments are publicly viewable even if login checking fails
    try {

        await loadComments(recipe.id, version);
        await refreshUserData();

    } catch (error) {

        if (version !== commentViewVersion) return;

        commentsList.textContent = "Unable to load comments.";

        showCommentMessage(error.message, true);
    }
}


// Prepare an existing comment for editing
function startCommentEdit(comment) {

    if (commentBusy) return;

    editingCommentId = comment.comment_id;

    const input = document.getElementById("commentInput");

    input.value = comment.comment_text;

    document.getElementById("submitCommentBtn").textContent =
        "Save Changes";

    document.getElementById("cancelCommentEditBtn")
        .style.display = "inline-block";

    showCommentMessage("");

    input.focus();
}


// Submit a new comment or update an existing one
async function submitComment(event) {

    event.preventDefault();

    if (
        commentBusy ||
        activeCommentRecipeId === null ||
        !commentCurrentUser
    ) {
        return;
    }

    const input = document.getElementById("commentInput");

    const commentText = input.value.trim();

    // Validate comment text
    if (commentText.length === 0 || commentText.length > 2000) {

        showCommentMessage(
            "Comment must contain 1 to 2000 characters.",
            true
        );

        return;
    }

    const recipeId = activeCommentRecipeId;
    const version = commentViewVersion;

    const isEditing = editingCommentId !== null;

    // Determine which endpoint to use
    const url = isEditing
        ? `/api/comments/${editingCommentId}`
        : `/api/comments/${recipeId}`;

    const method = isEditing ? "PUT" : "POST";

    setCommentBusy(true);
    showCommentMessage("");

    let saved = false;

    try {

        const response = await fetch(url, {
            method: method,
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                comment_text: commentText
            })
        });

        const result = await response.json();

        if (!response.ok) {

            throw new Error(
                result.error || "Unable to save comment."
            );
        }

        saved = true;

        if (version !== commentViewVersion) return;

        // Clear the form after a successful submission
        resetCommentForm();

        // Refresh the comments list
        await loadComments(recipeId, version);

        if (version !== commentViewVersion) return;

        showCommentMessage(
            isEditing
                ? "Comment updated successfully!"
                : "Comment posted successfully!"
        );

    } catch (error) {

        if (version === commentViewVersion) {

            showCommentMessage(
                saved
                    ? "Comment saved, but the list could not refresh."
                    : error.message,
                true
            );
        }

    } finally {

        if (version === commentViewVersion) {

            setCommentBusy(false);

        }
    }
}


// Delete an existing comment
async function deleteComment(commentId) {

    if (
        commentBusy ||
        activeCommentRecipeId === null ||
        !commentCurrentUser
    ) {
        return;
    }

    // Ask the user to confirm deletion
    const confirmed = window.confirm(
        "Are you sure you want to delete this comment?"
    );

    if (!confirmed) return;

    const recipeId = activeCommentRecipeId;
    const version = commentViewVersion;

    setCommentBusy(true);
    showCommentMessage("");

    let deleted = false;

    try {

        const response = await fetch(
            `/api/comments/${commentId}`,
            {
                method: "DELETE",
                credentials: "same-origin"
            }
        );

        const result = await response.json();

        if (!response.ok) {

            throw new Error(
                result.error || "Unable to delete comment."
            );
        }

        deleted = true;

        if (version !== commentViewVersion) return;

        // Reset the form if this comment was being edited
        if (editingCommentId === commentId) {

            resetCommentForm();

        }

        // Refresh the remaining comments
        await loadComments(recipeId, version);
        await refreshUserData(); 

        if (version !== commentViewVersion) return;

        showCommentMessage("Comment deleted successfully!");

    } catch (error) {

        if (version === commentViewVersion) {

            showCommentMessage(
                deleted
                    ? "Comment deleted, but the list could not refresh."
                    : error.message,
                true
            );

        }

    } finally {

        if (version === commentViewVersion) {

            setCommentBusy(false);

        }
    }
}


// Handle comment form submission
document.getElementById("commentForm")
    .addEventListener("submit", submitComment);


// Cancel editing an existing comment
document.getElementById("cancelCommentEditBtn")
    .addEventListener("click", () => {

        resetCommentForm();

        showCommentMessage("");

    });


// Reset comment state when the recipe modal closes
document.getElementById("recipeModal")
    .addEventListener("hidden.bs.modal", () => {

        commentViewVersion++;

        activeCommentRecipeId = null;
        commentCurrentUser = null;

        resetCommentForm();
        setCommentBusy(false);
        showCommentMessage("");

    });

// Show recipe details in the Bootstrap modal
function showRecipeDetailsInModal(recipe) {
    document.getElementById("modalRecipeName").textContent =
        recipe.name;

    document.getElementById("modalRecipeIngredients").textContent =
        recipe.ingredients;

    document.getElementById("modalRecipeSteps").textContent =
        recipe.steps;

    document.getElementById("modalRecipeCategory").textContent =
        recipe.category;

    document.getElementById("modalRecipeTime").textContent =
        recipe.time ? `${recipe.time} minutes` : "N/A";

    // Load the rating system for this recipe
    loadRatingSection(recipe);

    // Load the comment system for this recipe
    loadCommentSection(recipe);

    bootstrap.Modal.getOrCreateInstance(
        document.getElementById("recipeModal")
    ).show();
}


// fill the form with a recipe for editing
function editRecipe(recipeId) {
    const recipe = allRecipes.find(item => Number(item.id) === Number(recipeId));
    if (!recipe) return alert("Recipe not found.");

    document.getElementById("recipeName").value = recipe.name;
    document.getElementById("recipeIngredients").value = recipe.ingredients;
    document.getElementById("recipeSteps").value = recipe.steps;
    document.getElementById("recipeCategory").value = recipe.category;
    document.getElementById("recipeCuisine").value = recipe.cuisine || "";
    document.getElementById("recipeTime").value = recipe.time || "";
    document.getElementById("recipeDifficulty").value = recipe.difficulty || "Easy";

    // check the dietary tags already saved for this recipe
    document.querySelectorAll('input[name="dietaryTag"]').forEach(checkbox => {
        checkbox.checked = (recipe.dietaryTags || []).includes(checkbox.value);
    }); 

    recipeForm.dataset.editingId = recipe.id;
    recipeForm.style.display = "block";
    recipeForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

// send a request to the recipe api
async function recipeRequest(url, method, data) {
    const options = {
        method,
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" }
    };
    if (data !== undefined) options.body = JSON.stringify(data);

    const response = await fetch(url, options);
    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
        if (response.status === 401) {
            throw new Error("Please log in before adding, editing, or deleting recipes.");
        }
        throw new Error(result.error || `Request failed (${response.status})`);
    }
    return result;
}

// delete a recipe from postgresql
async function deleteRecipe(recipeId) {
    const recipe = allRecipes.find(item => Number(item.id) === Number(recipeId));
    if (!recipe || !confirm(`Delete ${recipe.name}?`)) return;

    try {
        await recipeRequest(`/api/recipes/${recipeId}`, "DELETE");
        const ids = getFavoriteIds().filter(id => id !== Number(recipeId));
        localStorage.setItem("favoriteRecipeIds", JSON.stringify(ids));
        await loadRecipes();
        await refreshUserData();
        alert("Recipe deleted successfully!");
    } catch (error) {
        alert(error.message);
    }
}

// validate the recipe form
function validateForm() {
    if (!recipeForm.reportValidity()) return false;
    const required = ["recipeName", "recipeIngredients", "recipeSteps", "recipeCuisine"];
    if (required.some(id => !document.getElementById(id).value.trim())) {
        alert("Please fill out all required fields.");
        return false;
    }
    return true;
}

// save a new recipe or update an existing one
recipeForm.addEventListener("submit", async function(event) {
    event.preventDefault();
    if (!validateForm()) return;

    const imageFile = document.getElementById("recipeImage").files[0];
    if (imageFile) {
        alert("Image uploads are not supported by the recipe API yet. Please leave the image field empty.");
        return;
    }

    // get the selected dietary restrictions
    const selectedDietaryTags = Array.from(
        document.querySelectorAll('input[name="dietaryTag"]:checked')
    ).map(checkbox => checkbox.value);

    const data = {
        title: document.getElementById("recipeName").value.trim(),
        ingredients: document.getElementById("recipeIngredients").value.trim(),
        instructions: document.getElementById("recipeSteps").value.trim(),
        meal_type: document.getElementById("recipeCategory").value,
        cuisine: document.getElementById("recipeCuisine").value.trim(),
        cooking_time: Number(document.getElementById("recipeTime").value),
        difficulty: document.getElementById("recipeDifficulty").value,
        dietary_tags: selectedDietaryTags
    };

    const editingId = recipeForm.dataset.editingId;
    const url = editingId ? `/api/recipes/${editingId}` : "/api/recipes";
    const method = editingId ? "PUT" : "POST";
    const submitButton = recipeForm.querySelector('button[type="submit"]');
    submitButton.disabled = true;

    try {
        await recipeRequest(url, method, data);
        delete recipeForm.dataset.editingId;
        recipeForm.reset();
        recipeForm.style.display = "none";
        await loadRecipes();
        alert(editingId ? "Recipe updated successfully!" : "Recipe added successfully!");
    } catch (error) {
        alert(error.message);
    } finally {
        submitButton.disabled = false;
    }
});

// save or remove a bookmark from the database
async function toggleFavoriteStatus(recipeId) {
    if (!currentUser || favoriteBusy) return;

    const version = accountVersion;
    const id = Number(recipeId);
    const isFavorite = favoriteIds.includes(id);

    favoriteBusy = true;
    applyFilters();
    displayFavorites();

    try {
        await userDataRequest(
            `/api/saved-recipes/${id}`,
            isFavorite ? "DELETE" : "POST"
        );

        if (version === accountVersion) {
            await refreshUserData();
        }

    } catch (error) {
        alert(error.message);

    } finally {
        favoriteBusy = false;
        applyFilters();
        displayFavorites();
    }
}

// display favorite recipes from the current database list
function displayFavorites() {
    favoritesList.innerHTML = "";
    const ids = getFavoriteIds();
    const favorites = allRecipes.filter(recipe => ids.includes(Number(recipe.id)));
    filterAndSort(favorites).forEach(recipe => createRecipeCard(recipe, favoritesList));
}

// keep the original favorite filtering function available
function applyFavoriteFilters() {
    displayFavorites();
}

// update the dashboard totals and recent recipes
function updateDashboard() {
    document.getElementById("totalRecipes").textContent = allRecipes.length;
    const ids = getFavoriteIds();
    document.getElementById("favoritedRecipes").textContent = allRecipes.filter(recipe => ids.includes(Number(recipe.id))).length;

    const recentContainer = document.getElementById("recentRecipes");
    recentContainer.innerHTML = "";
    [...allRecipes]
        .sort((a, b) => new Date(b.dateAdded) - new Date(a.dateAdded))
        .slice(0, 3)
        .forEach(recipe => {
            const item = document.createElement("li");
            item.textContent = recipe.name;
            recentContainer.appendChild(item);
        });
}

// update both lists when search filter or sorting changes
["searchBar", "categoryFilter", "sortCriteria", "ratingFilter"].forEach(id => {
    const element = document.getElementById(id);
    element.addEventListener(id === "searchBar" ? "input" : "change", () => {
        applyFilters();
        displayFavorites();
    });
});

// show or hide the recipe form
// reset edit mode when starting a new recipe
const toggleFormButton = document.getElementById("toggleFormBtn");
toggleFormButton.addEventListener("click", () => {
    if (recipeForm.style.display === "none" || !recipeForm.style.display) {
        delete recipeForm.dataset.editingId;
        recipeForm.reset();
        recipeForm.style.display = "block";
    } else {
        recipeForm.style.display = "none";
        delete recipeForm.dataset.editingId;
    }
});


// get the authentication elements
const loginForm = document.getElementById("loginForm");
const signupForm = document.getElementById("signupForm");
const authSection = document.getElementById("authSection");
const userStatus = document.getElementById("userStatus");
const welcomeMessage = document.getElementById("welcomeMessage");
const authMessage = document.getElementById("authMessage");

// switch to the signup form
document.getElementById("showSignupBtn").addEventListener("click", function() {
    loginForm.style.display = "none";
    signupForm.style.display = "block";
    document.getElementById("authTitle").textContent = "Create an Account";
    authMessage.textContent = "";
});

// switch back to the login form
document.getElementById("showLoginBtn").addEventListener("click", function() {
    signupForm.style.display = "none";
    loginForm.style.display = "block";
    document.getElementById("authTitle").textContent = "Log In";
    authMessage.textContent = "";
});

// update the page after logging in
function showLoggedInUser(user) {
    accountVersion++;
    currentUser = user;
    favoriteIds = [];
    allCollections = [];

    authSection.style.display = "none";
    userStatus.style.display = "block";
    welcomeMessage.textContent = "Welcome, " + user.username + "!";

    document.getElementById("profileSection").style.display = "none";
    document.getElementById("savedRecipesSection").style.display = "block";
    document.getElementById("collectionsSection").style.display = "block";

    document.getElementById("collectionMessage").textContent = "";

    applyFilters();
    displayFavorites();
    displayCollections();
    updateDashboard();

    refreshUserData();
}

// update the page after logging out
function showLoggedOutUser() {
    accountVersion++;
    currentUser = null;
    favoriteIds = [];
    allCollections = [];

    authSection.style.display = "block";
    userStatus.style.display = "none";
    welcomeMessage.textContent = "";

    document.getElementById("profileSection").style.display = "none";
    document.getElementById("savedRecipesSection").style.display = "none";
    document.getElementById("collectionsSection").style.display = "none";

    document.getElementById("collectionMessage").textContent = "";
    document.getElementById("collectionForm").reset();

    applyFilters();
    displayFavorites();
    displayCollections();
    updateDashboard();
}


// check whether a user is already logged in
async function checkLoginSession() {
    try {
        // request the current session from the backend
        const response = await fetch("/api/auth/session", {
            credentials: "same-origin"
        });

        if (!response.ok) {
            throw new Error("unable to check login session");
        }

        const result = await response.json();

        // show the correct authentication section
        if (result.loggedIn && result.user) {
            showLoggedInUser(result.user);
        } else {
            showLoggedOutUser();
        }

    } catch (error) {
        console.error("error checking login session", error);
        showLoggedOutUser();
    }
}

// check the login session when the page loads
document.addEventListener("DOMContentLoaded", checkLoginSession);


// send authentication requests to the backend
async function sendAuthRequest(url, data) {
    const response = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        credentials: "same-origin",
        body: JSON.stringify(data)
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(result.error || "Authentication failed");
    }

    return result;
}

// log in an existing user
loginForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    try {
        const result = await sendAuthRequest("/api/auth/login", {
            email,
            password
        });

        showLoggedInUser(result.user);
        loginForm.reset();
    } catch (error) {
        authMessage.textContent = error.message;
    }
});

// register a new user
signupForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const username = document.getElementById("signupUsername").value.trim();
    const email = document.getElementById("signupEmail").value.trim();
    const password = document.getElementById("signupPassword").value;

    try {
        const result = await sendAuthRequest("/api/auth/register", {
            username,
            email,
            password
        });

        showLoggedInUser(result.user);
        signupForm.reset();
    } catch (error) {
        authMessage.textContent = error.message;
    }
});

// log out the current user
document.getElementById("logoutBtn").addEventListener("click", async function() {
    try {
        const response = await fetch("/api/auth/logout", {
            method: "POST",
            credentials: "same-origin"
        });

        if (!response.ok) {
            throw new Error("Unable to log out");
        }

        showLoggedOutUser();
    } catch (error) {
        alert(error.message);
    }
});

// ==========================================
// saved recipes collections and user profile
// ==========================================

// send requests for account specific features
async function userDataRequest(url, method = "GET", data) {
    const options = {
        method,
        credentials: "same-origin",
        headers: {
            "Content-Type": "application/json"
        }
    };

    if (data !== undefined) {
        options.body = JSON.stringify(data);
    }

    const response = await fetch(url, options);
    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(result.error || "Request failed.");
    }

    return result;
}

// refresh the current users saved recipes and collections
async function refreshUserData() {
    if (!currentUser) return;

    const version = accountVersion;

    try {
        const [saved, collections, stats] = await Promise.all([
            userDataRequest("/api/saved-recipes"),
            userDataRequest("/api/collections"),
            userDataRequest("/api/users/stats")
        ]);

        // ignore responses from a previous login session
        if (version !== accountVersion) return;

        favoriteIds = saved.map(Number);
        allCollections = collections;

        applyFilters();
        displayFavorites();
        displayCollections();
        displayUserProfile(stats);
        updateDashboard();

    } catch (error) {
        if (version === accountVersion) {
            showCollectionMessage(error.message, true);
            console.error("Error loading user data:", error);
        }
    }
}

// display user profile information and activity
function displayUserProfile(stats) {
    if (!currentUser) return;

    document.getElementById("profileUsername").textContent =
        stats.username;

    document.getElementById("profileEmail").textContent =
        stats.email;

    document.getElementById("profileJoined").textContent =
        new Date(stats.created_at).toLocaleDateString();

    document.getElementById("profileRecipes").textContent =
        stats.recipes_posted;

    document.getElementById("profileRatings").textContent =
        stats.ratings_given;

    document.getElementById("profileComments").textContent =
        stats.comments_posted;

    document.getElementById("profileSaved").textContent =
        stats.saved_recipes;

    document.getElementById("profileCollections").textContent =
        stats.collections_created;

    document.getElementById("profileSection").style.display = "block";
}

// display collection success or error messages
function showCollectionMessage(message, isError = false) {
    const element = document.getElementById("collectionMessage");

    element.textContent = message;

    element.className = isError
        ? "text-danger"
        : "text-success";
}

// display all collections belonging to the current user
function displayCollections() {
    const container = document.getElementById("collectionsList");

    container.replaceChildren();

    if (!currentUser) return;

    if (allCollections.length === 0) {
        container.textContent = "No collections yet.";
        return;
    }

    allCollections.forEach(collection => {
        const card = document.createElement("div");
        card.className = "border rounded p-3 mb-3";

        const title = document.createElement("h4");
        title.textContent = collection.name;
        card.appendChild(title);

        const count = document.createElement("p");
        count.className = "text-muted";
        count.textContent = `${collection.recipe_ids.length} saved recipes`;
        card.appendChild(count);

        // display the recipes inside the collection
        const list = document.createElement("ul");
        list.className = "list-group mb-3";

        collection.recipe_ids.forEach(recipeId => {
            const recipe = allRecipes.find(item =>
                Number(item.id) === Number(recipeId)
            );

            if (!recipe) return;

            const item = document.createElement("li");

            item.className =
                "list-group-item d-flex justify-content-between align-items-center";

            const name = document.createElement("span");
            name.textContent = recipe.name;

            const actions = document.createElement("div");

            const viewButton = document.createElement("button");
            viewButton.className = "btn btn-sm btn-primary me-2";
            viewButton.textContent = "View";
            viewButton.onclick = () => showRecipeDetailsInModal(recipe);

            const removeButton = document.createElement("button");
            removeButton.className = "btn btn-sm btn-outline-danger";
            removeButton.textContent = "Remove";

            removeButton.onclick = () =>
                removeRecipeFromCollection(
                    collection.collection_id,
                    recipe.id
                );

            actions.appendChild(viewButton);
            actions.appendChild(removeButton);

            item.appendChild(name);
            item.appendChild(actions);
            list.appendChild(item);
        });

        card.appendChild(list);

        // allow the user to delete a collection
        const deleteButton = document.createElement("button");

        deleteButton.className = "btn btn-danger btn-sm";
        deleteButton.textContent = "Delete Collection";

        deleteButton.onclick = () =>
            deleteCollection(collection.collection_id);

        card.appendChild(deleteButton);
        container.appendChild(card);
    });
}

// create a new collection
document.getElementById("collectionForm")
    .addEventListener("submit", async event => {

        event.preventDefault();

        if (!currentUser) return;

        const version = accountVersion;
        const input = document.getElementById("collectionName");
        const name = input.value.trim();

        if (!name) {
            showCollectionMessage("Enter a collection name.", true);
            return;
        }

        try {
            await userDataRequest("/api/collections", "POST", {
                name
            });

            if (version !== accountVersion) return;

            input.value = "";

            showCollectionMessage("Collection created successfully.");

            await refreshUserData();

        } catch (error) {
            if (version === accountVersion) {
                showCollectionMessage(error.message, true);
            }
        }
    });

// add a bookmarked recipe to a collection
async function addRecipeToCollection(recipeId) {
    if (!currentUser) return;

    if (allCollections.length === 0) {
        alert("Create a collection first.");
        document.getElementById("collectionName").focus();
        return;
    }

    const version = accountVersion;

    // display the available collections
    const options = allCollections.map((collection, index) =>
        `${index + 1}. ${collection.name}`
    ).join("\n");

    const selection = prompt(
        "Enter the number of the collection:\n\n" + options
    );

    if (selection === null) return;

    const index = Number(selection) - 1;

    if (!Number.isInteger(index) ||
        index < 0 ||
        index >= allCollections.length) {

        alert("Invalid collection selection.");
        return;
    }

    const collectionId = allCollections[index].collection_id;

    try {
        await userDataRequest(
            `/api/collections/${collectionId}/recipes/${recipeId}`,
            "POST"
        );

        if (version !== accountVersion) return;

        showCollectionMessage("Recipe added to collection.");

        await refreshUserData();

    } catch (error) {
        alert(error.message);
    }
}

// remove a recipe from a collection
async function removeRecipeFromCollection(collectionId, recipeId) {
    if (!currentUser) return;

    const version = accountVersion;

    try {
        await userDataRequest(
            `/api/collections/${collectionId}/recipes/${recipeId}`,
            "DELETE"
        );

        if (version !== accountVersion) return;

        showCollectionMessage("Recipe removed from collection.");

        await refreshUserData();

    } catch (error) {
        showCollectionMessage(error.message, true);
    }
}

// delete an existing collection
async function deleteCollection(collectionId) {
    if (!currentUser) return;

    if (!confirm("Are you sure you want to delete this collection?")) {
        return;
    }

    const version = accountVersion;

    try {
        await userDataRequest(
            `/api/collections/${collectionId}`,
            "DELETE"
        );

        if (version !== accountVersion) return;

        showCollectionMessage("Collection deleted successfully.");

        await refreshUserData();

    } catch (error) {
        showCollectionMessage(error.message, true);
    }
}

// load recipes and check authentication when the page opens
document.addEventListener("DOMContentLoaded", loadRecipes);

