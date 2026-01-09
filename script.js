const API_URL = 'https://openlibrary.org/search.json';
const COVERS_URL = 'https://covers.openlibrary.org/b/id';

const state = {
    currentPage: 1,
    currentQuery: '',
    isLoading: false,
    totalPages: 0,
    recentSearches: JSON.parse(localStorage.getItem('recentSearches')) || []
};

// DOM Elements
const elements = {
    searchInput: document.getElementById('search-input'),
    searchBtn: document.getElementById('search-btn'),
    resultsSection: document.getElementById('results-section'),
    booksGrid: document.getElementById('books-grid'),
    loader: document.getElementById('loader'),
    pagination: document.getElementById('pagination'),
    prevBtn: document.getElementById('prev-btn'),
    nextBtn: document.getElementById('next-btn'),
    pageIndicator: document.getElementById('page-indicator'),
    resultsCount: document.getElementById('results-count'),
    themeToggle: document.getElementById('theme-toggle'),
    recentContainer: document.getElementById('recent-searches-container'),
    recentTags: document.getElementById('recent-tags'),
    modal: document.getElementById('book-modal'),
    modalBody: document.getElementById('modal-body'),
    closeModal: document.getElementById('close-modal')
};

// Event Listeners
document.addEventListener('DOMContentLoaded', init);
elements.searchBtn.addEventListener('click', () => handleSearch());
elements.searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleSearch();
});
elements.prevBtn.addEventListener('click', () => changePage(-1));
elements.nextBtn.addEventListener('click', () => changePage(1));
elements.themeToggle.addEventListener('click', toggleTheme);
elements.closeModal.addEventListener('click', closeModal);
elements.modal.addEventListener('click', (e) => {
    if (e.target === elements.modal) closeModal();
});

function init() {
    loadTheme();
    renderRecentSearches();
}

// Search Logic
async function handleSearch(query = null) {
    const searchQuery = query || elements.searchInput.value.trim();
    if (!searchQuery) return;

    state.currentQuery = searchQuery;
    state.currentPage = 1;

    // Update Recent Searches
    addToRecentSearches(searchQuery);

    await fetchBooks();
}

async function fetchBooks() {
    setLoading(true);
    elements.resultsSection.classList.remove('hidden');
    elements.booksGrid.innerHTML = '';
    elements.resultsCount.textContent = '';
    elements.pagination.classList.add('hidden');

    try {
        const url = `${API_URL}?q=${encodeURIComponent(state.currentQuery)}&page=${state.currentPage}&limit=20`;
        const response = await fetch(url);
        const data = await response.json();

        renderBooks(data.docs);
        updatePagination(data.numFound);
    } catch (error) {
        console.error('Error fetching books:', error);
        elements.booksGrid.innerHTML = '<p class="error-msg">Failed to load books. Please try again.</p>';
    } finally {
        setLoading(false);
    }
}

async function changePage(delta) {
    state.currentPage += delta;
    await fetchBooks();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderBooks(books) {
    if (!books || books.length === 0) {
        elements.booksGrid.innerHTML = '<p>No books found.</p>';
        return;
    }

    elements.booksGrid.innerHTML = books.map(book => {
        const coverUrl = book.cover_i
            ? `${COVERS_URL}/${book.cover_i}-M.jpg`
            : 'https://via.placeholder.com/200x300?text=No+Cover';

        // Handling authors list
        const authors = book.author_name ? book.author_name.slice(0, 3).join(', ') : 'Unknown Author';

        return `
            <div class="book-card" onclick="openBookDetails('${book.key}')">
                <img src="${coverUrl}" alt="${book.title}" class="book-cover" loading="lazy">
                <div class="book-info">
                    <h3 class="book-title" title="${book.title}">${book.title}</h3>
                    <p class="book-author">${authors}</p>
                    <p class="book-year">${book.first_publish_year || 'N/A'}</p>
                </div>
            </div>
        `;
    }).join('');
}

function updatePagination(totalCount) {
    elements.resultsCount.textContent = `Found ${totalCount.toLocaleString()} results for "${state.currentQuery}"`;
    const totalPages = Math.ceil(totalCount / 20); // 20 items per page
    state.totalPages = totalPages;

    if (totalCount > 0) {
        elements.pagination.classList.remove('hidden');
        elements.pageIndicator.textContent = `Page ${state.currentPage} of ${totalPages}`;
        elements.prevBtn.disabled = state.currentPage === 1;
        elements.nextBtn.disabled = state.currentPage >= totalPages;
    }
}

function setLoading(isLoading) {
    state.isLoading = isLoading;
    if (isLoading) {
        elements.loader.classList.remove('hidden');
    } else {
        elements.loader.classList.add('hidden');
    }
}

// Modal Logic
async function openBookDetails(key) {
    // Show loading in modal or just open
    elements.modal.classList.add('open');
    elements.modalBody.innerHTML = '<div class="spinner"></div>';

    // Fetch details (OpenLibrary Work API)
    // Works URL: https://openlibrary.org/works/OLxxxxW.json
    try {
        const response = await fetch(`https://openlibrary.org${key}.json`);
        const data = await response.json();

        // Get Author details too if needed (skipping for MVP speed, using data from search if passed, but here we fetch fresh)

        const description = typeof data.description === 'string'
            ? data.description
            : (data.description?.value || 'No description available.');

        // Covers
        const coverID = data.covers ? data.covers[0] : null;
        const coverUrl = coverID
            ? `${COVERS_URL}/${coverID}-L.jpg`
            : 'https://via.placeholder.com/300x450?text=No+Cover';

        const title = data.title;
        // Authors are references in Work API: /authors/OLxxxxA
        // We might want to just pass the author name from the search result to avoid extra fetches, 
        // OR fetch the author. For MVP, let's just display the title and desc and cover.

        elements.modalBody.innerHTML = `
            <img src="${coverUrl}" alt="${title}" class="modal-cover">
            <div class="modal-details">
                <h2>${title}</h2>
                <div class="description">${description}</div>
            </div>
        `;
    } catch (error) {
        elements.modalBody.innerHTML = '<p>Error loading details.</p>';
    }
}

function closeModal() {
    elements.modal.classList.remove('open');
}

// Theme Logic
function toggleTheme() {
    document.body.classList.toggle('dark-mode');
    const isDark = document.body.classList.contains('dark-mode');
    localStorage.setItem('darkMode', isDark);
}

function loadTheme() {
    const isDark = localStorage.getItem('darkMode') === 'true';
    if (isDark) {
        document.body.classList.add('dark-mode');
    }
}

// Recent Searches Logic
function addToRecentSearches(query) {
    // Remove if exists to push to top
    state.recentSearches = state.recentSearches.filter(q => q.toLowerCase() !== query.toLowerCase());
    state.recentSearches.unshift(query);
    if (state.recentSearches.length > 5) state.recentSearches.pop();

    localStorage.setItem('recentSearches', JSON.stringify(state.recentSearches));
    renderRecentSearches();
}

function renderRecentSearches() {
    if (state.recentSearches.length === 0) {
        elements.recentContainer.classList.add('hidden');
        return;
    }

    elements.recentContainer.classList.remove('hidden');
    elements.recentTags.innerHTML = state.recentSearches.map(query => `
        <span class="recent-tag" onclick="handleSearch('${query}')">${query}</span>
    `).join('');
}
