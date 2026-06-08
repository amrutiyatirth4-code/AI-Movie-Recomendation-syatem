// CineMatch AI - Frontend Controller & Recommendation Engine

const TMDB_API_KEY = "6c5a9f351c88615fa766a054f7a2bbfd";
const IMAGE_BASE_URL = "https://image.tmdb.org/t/p/w500";

// Standard TMDB Genre mappings
const GENRE_MAP = {
    28: "Action", 12: "Adventure", 16: "Animation", 35: "Comedy", 80: "Crime",
    99: "Documentary", 18: "Drama", 10751: "Family", 14: "Fantasy", 36: "History",
    27: "Horror", 10402: "Music", 9648: "Mystery", 10749: "Romance", 878: "Sci-Fi",
    10770: "TV Movie", 53: "Thriller", 10752: "War", 37: "Western"
};

// Initialize Application
document.addEventListener("DOMContentLoaded", () => {
    loadTrendingMovies();
});

// Resilient API Call Helper
async function fetchAPI(localEndpoint, directTMDBUrl) {
    try {
        const response = await fetch(localEndpoint);
        if (response.ok) {
            const data = await response.json();
            // Verify structure matches TMDB standard
            if (data && (data.results || data.title)) {
                return data;
            }
        }
    } catch (e) {
        console.warn(`Local endpoint [${localEndpoint}] failed. Falling back to TMDB directly.`, e);
    }
    
    // Direct browser-to-TMDB fallback (if Flask isn't started or fails)
    const response = await fetch(directTMDBUrl);
    if (!response.ok) {
        throw new Error("Unable to retrieve movie details. Check your internet connection or API status.");
    }
    return await response.json();
}

// 1. Load Trending Movies on Startup
async function loadTrendingMovies() {
    const trendingGrid = document.getElementById("trending-grid");
    
    try {
        const trendingData = await fetchAPI(
            "/movie/trending", // Flask optional endpoint
            `https://api.themoviedb.org/3/trending/movie/week?api_key=${TMDB_API_KEY}`
        );
        
        if (!trendingData.results || trendingData.results.length === 0) {
            trendingGrid.innerHTML = "<p class='status-message'><i class='fa-solid fa-triangle-exclamation'></i>No popular movies found.</p>";
            return;
        }
        
        trendingGrid.innerHTML = "";
        // Show top 8 popular movies
        trendingData.results.slice(0, 8).forEach(movie => {
            const card = createMovieCard(movie);
            trendingGrid.appendChild(card);
        });
    } catch (error) {
        console.error("Error loading trending movies:", error);
        trendingGrid.innerHTML = `
            <div class="status-message">
                <i class="fa-solid fa-triangle-exclamation"></i>
                <span>Failed to load popular movies. Please search manually.</span>
            </div>
        `;
    }
}

// 2. Search Movie Handler
async function searchMovie() {
    const input = document.getElementById("movie");
    const query = input.value.trim();
    
    if (!query) {
        showStatus("Please enter a movie name to search.", "warning");
        return;
    }
    
    showLoading();
    hideSections();
    
    try {
        const searchData = await fetchAPI(
            `/movie/${encodeURIComponent(query)}`,
            `https://api.themoviedb.org/3/search/movie?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(query)}`
        );
        
        if (!searchData.results || searchData.results.length === 0) {
            showStatus(`No movies found matching "${query}". Try another search!`, "info");
            return;
        }
        
        clearStatus();
        const primaryMovie = searchData.results[0];
        
        // Render current movie and recommendations
        renderSpotlight(primaryMovie);
        await loadRecommendations(primaryMovie.id);
    } catch (error) {
        console.error("Error during movie search:", error);
        showStatus("An error occurred while fetching movie data. Please check your connection.", "error");
    }
}

// 3. Select movie by click (e.g. from trending or recommended)
async function selectMovie(movieId, title) {
    document.getElementById("movie").value = title;
    showLoading();
    hideSections();
    
    try {
        // Fetch specific movie details
        const movieDetails = await fetchAPI(
            `/movie/${movieId}/details`, // Mock fallback check
            `https://api.themoviedb.org/3/movie/${movieId}?api_key=${TMDB_API_KEY}`
        );
        
        clearStatus();
        renderSpotlight(movieDetails);
        await loadRecommendations(movieId);
    } catch (error) {
        console.error("Error selecting movie details:", error);
        showStatus("Could not fetch the selected movie's details.", "error");
    }
}

// 4. Fetch Movie Recommendations
async function loadRecommendations(movieId) {
    const recContainer = document.getElementById("recommendations-container");
    const recGrid = document.getElementById("recommendations-grid");
    
    recGrid.innerHTML = `
        <div class="trending-skeleton-wrapper">
            <div class="skeleton-card"></div>
            <div class="skeleton-card"></div>
            <div class="skeleton-card"></div>
            <div class="skeleton-card"></div>
        </div>
    `;
    recContainer.classList.remove("hidden");
    
    try {
        const recData = await fetchAPI(
            `/movie/${movieId}/recommendations`,
            `https://api.themoviedb.org/3/movie/${movieId}/recommendations?api_key=${TMDB_API_KEY}`
        );
        
        recGrid.innerHTML = "";
        
        if (!recData.results || recData.results.length === 0) {
            recGrid.innerHTML = `
                <div class="status-message" style="grid-column: 1/-1; background: rgba(255, 255, 255, 0.03); border-color: rgba(255, 255, 255, 0.05); color: var(--text-secondary);">
                    <i class="fa-solid fa-circle-info"></i>
                    <span>No structured recommendations found for this title. Try a more popular movie!</span>
                </div>
            `;
            return;
        }
        
        // Render top 10 recommended movies
        recData.results.slice(0, 10).forEach(movie => {
            const card = createMovieCard(movie);
            recGrid.appendChild(card);
        });
    } catch (error) {
        console.error("Error loading recommendations:", error);
        recGrid.innerHTML = `
            <div class="status-message" style="grid-column: 1/-1;">
                <i class="fa-solid fa-triangle-exclamation"></i>
                <span>Failed to load recommended titles.</span>
            </div>
        `;
    }
}

// UI Render Helpers

function renderSpotlight(movie) {
    const spotlight = document.getElementById("movie-spotlight");
    
    const posterSrc = movie.poster_path 
        ? `${IMAGE_BASE_URL}${movie.poster_path}`
        : "https://images.unsplash.com/photo-1594909122845-11baa439b7bf?auto=format&fit=crop&q=80&w=400"; // Fallback poster
        
    const releaseYear = movie.release_date ? movie.release_date.split("-")[0] : "N/A";
    const rating = movie.vote_average ? movie.vote_average.toFixed(1) : "N/A";
    
    // Map genres
    let genreTags = "";
    if (movie.genres) {
        genreTags = movie.genres.map(g => `<span class="genre-tag">${g.name}</span>`).join("");
    } else if (movie.genre_ids) {
        genreTags = movie.genre_ids.map(id => `<span class="genre-tag">${GENRE_MAP[id] || "Movie"}</span>`).slice(0, 3).join("");
    }
    
    spotlight.innerHTML = `
        <div class="spotlight-poster animate-fade-in">
            <img src="${posterSrc}" alt="${movie.title} Poster">
        </div>
        <div class="spotlight-info">
            <div class="spotlight-header">
                <h1 class="spotlight-title">${movie.title}</h1>
                <span class="spotlight-year">(${releaseYear})</span>
            </div>
            
            <div class="spotlight-meta">
                <div class="spotlight-rating">
                    <i class="fa-solid fa-star"></i>
                    <span>${rating}</span>
                </div>
                <div class="spotlight-genres">
                    ${genreTags}
                </div>
            </div>
            
            <h3 class="spotlight-overview-title">Overview</h3>
            <p class="spotlight-overview">${movie.overview || "No detailed synopsis available for this title."}</p>
            
            <div class="spotlight-actions">
                <button class="trailer-btn" onclick="watchTrailer('${encodeURIComponent(movie.title + ' ' + releaseYear)}')">
                    <i class="fa-solid fa-play"></i>
                    <span>Watch Trailer</span>
                </button>
            </div>
        </div>
    `;
    
    spotlight.classList.remove("hidden");
    // Auto-scroll to spotlight card
    spotlight.scrollIntoView({ behavior: "smooth", block: "start" });
}

function createMovieCard(movie) {
    const card = document.createElement("div");
    card.className = "movie-card animate-fade-in";
    
    const posterSrc = movie.poster_path 
        ? `${IMAGE_BASE_URL}${movie.poster_path}`
        : "https://images.unsplash.com/photo-1594909122845-11baa439b7bf?auto=format&fit=crop&q=80&w=400";
        
    const releaseYear = movie.release_date ? movie.release_date.split("-")[0] : "N/A";
    const rating = movie.vote_average ? movie.vote_average.toFixed(1) : "N/A";
    
    card.innerHTML = `
        <div class="card-poster">
            <img src="${posterSrc}" alt="${movie.title}" loading="lazy">
            <div class="card-badge">
                <i class="fa-solid fa-star"></i>
                <span>${rating}</span>
            </div>
        </div>
        <div class="card-content">
            <h3 class="card-title">${movie.title}</h3>
            <div class="card-footer">
                <span class="card-year">${releaseYear}</span>
                <span class="card-action">
                    <span>Explore</span>
                    <i class="fa-solid fa-chevron-right"></i>
                </span>
            </div>
        </div>
    `;
    
    // Add Click listener
    card.addEventListener("click", () => {
        selectMovie(movie.id, movie.title);
    });
    
    return card;
}

function watchTrailer(searchQuery) {
    // Open YouTube search for trailer
    window.open(`https://www.youtube.com/results?search_query=${searchQuery}+official+trailer`, "_blank");
}

// Status & State Helpers

function showLoading() {
    const container = document.getElementById("status-container");
    container.innerHTML = `
        <div class="loading-spinner">
            <i class="fa-solid fa-spinner spinner-icon"></i>
            <span>Analyzing cinema patterns...</span>
        </div>
    `;
}

function clearStatus() {
    document.getElementById("status-container").innerHTML = "";
}

function showStatus(message, type = "info") {
    const container = document.getElementById("status-container");
    let icon = "fa-circle-info";
    
    if (type === "warning" || type === "error") {
        icon = "fa-triangle-exclamation";
    }
    
    container.innerHTML = `
        <div class="status-message">
            <i class="fa-solid ${icon}"></i>
            <span>${message}</span>
        </div>
    `;
}

function hideSections() {
    document.getElementById("movie-spotlight").classList.add("hidden");
    document.getElementById("recommendations-container").classList.add("hidden");
}