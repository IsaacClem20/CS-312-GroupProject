// get the main page elements
const recipeForm = document.getElementById("recipeForm");
const recipeList = document.getElementById("recipeList");
const favoritesList = document.getElementById("favoritesList");
let allRecipes = [];

// read saved favorite recipe ids
function getFavoriteIds() {
    try {
        const saved = JSON.parse(localStorage.getItem("favoriteRecipeIds"));
        return Array.isArray(saved) ? saved.map(Number).filter(Number.isInteger) : [];
    } catch (error) {
        return [];
    }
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
            username: recipe.username
        }));

        applyFilters();
        displayFavorites();
        updateDashboard();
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

    const filtered = recipes.filter(recipe => {
        const matchesSearch = recipe.name.toLowerCase().includes(search);
        const dietaryFilters = ["Vegan", "Low-Carb"];

        const matchesCategory = !category ||
            (dietaryFilters.includes(category)
                ? recipe.dietaryTags.some(tag =>
                    tag.toLowerCase() === category.toLowerCase()
                )
                : recipe.category === category);
                return matchesSearch && matchesCategory;
            });

    if (sort === "time") {
        filtered.sort((a, b) => Number(a.time) - Number(b.time));
    } else if (sort === "alphabetical") {
        filtered.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sort === "dateAdded") {
        filtered.sort((a, b) => new Date(b.dateAdded) - new Date(a.dateAdded));
    }
    return filtered;
}

// display all matching recipes
function applyFilters() {
    recipeList.innerHTML = "";
    filterAndSort(allRecipes).forEach(recipe => createRecipeCard(recipe, recipeList));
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

    if (targetContainer === recipeList) {
        const favoriteButton = document.createElement("button");
        const isFavorite = getFavoriteIds().includes(Number(recipe.id));
        favoriteButton.className = `btn mb-2 ${isFavorite ? "btn-warning" : "btn-outline-warning"}`;
        favoriteButton.textContent = isFavorite ? "Unfavorite" : "Favorite";
        favoriteButton.onclick = () => toggleFavoriteStatus(recipe.id);
        body.appendChild(favoriteButton);
    }

    card.appendChild(body);
    targetContainer.appendChild(card);
}

// show recipe details in the bootstrap modal
function showRecipeDetailsInModal(recipe) {
    document.getElementById("modalRecipeName").textContent = recipe.name;
    document.getElementById("modalRecipeIngredients").textContent = recipe.ingredients;
    document.getElementById("modalRecipeSteps").textContent = recipe.steps;
    document.getElementById("modalRecipeCategory").textContent = recipe.category;
    document.getElementById("modalRecipeTime").textContent = recipe.time ? `${recipe.time} minutes` : "N/A";
    bootstrap.Modal.getOrCreateInstance(document.getElementById("recipeModal")).show();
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

// save favorites in this browser for now
function toggleFavoriteStatus(recipeId) {
    const id = Number(recipeId);
    const ids = getFavoriteIds();
    const updated = ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id];
    localStorage.setItem("favoriteRecipeIds", JSON.stringify(updated));
    applyFilters();
    displayFavorites();
    updateDashboard();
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
["searchBar", "categoryFilter", "sortCriteria"].forEach(id => {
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

// show the login form or the logged in user
function showLoginState(user) {
    document.getElementById("loginForm").classList.toggle("d-none", Boolean(user));
    document.getElementById("loggedInBar").classList.toggle("d-none", !user);
    document.getElementById("loggedInUser").textContent = user ? user.username : "";
}

// check if the user is already logged in
async function checkLogin() {
    const response = await fetch("/api/protected-test", { credentials: "same-origin" });
    showLoginState(response.ok ? (await response.json()).user : null);
}

// log in with email and password
document.getElementById("loginForm").addEventListener("submit", async event => {
    event.preventDefault();
    const response = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            email: document.getElementById("loginEmail").value,
            password: document.getElementById("loginPassword").value
        })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) return alert(result.error || "Login failed.");
    event.target.reset();
    showLoginState(result.user);
});

// log out the current user
document.getElementById("logoutBtn").addEventListener("click", async () => {
    await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    showLoginState(null);
});

// load recipes when the page is ready
document.addEventListener("DOMContentLoaded", loadRecipes);
document.addEventListener("DOMContentLoaded", checkLogin);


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
    authSection.style.display = "none";
    userStatus.style.display = "block";
    welcomeMessage.textContent = "Welcome, " + user.username + "!";
}

// update the page after logging out
function showLoggedOutUser() {
    authSection.style.display = "block";
    userStatus.style.display = "none";
    welcomeMessage.textContent = "";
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

