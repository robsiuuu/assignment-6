// DOM elements
const gallery = document.getElementById('gallery');
const searchBtn = document.getElementById('searchBtn');
const usernameInput = document.getElementById('username');

// Default GitHub username
const DEFAULT_USERNAME = 'robsiuuu';

// Rate limiting
let requestCount = 0;
const MAX_REQUESTS = 50;

// == EVENT LISTENERS ==

// Initialize with default user when page loads
window.addEventListener('DOMContentLoaded', () => {
    fetchUserRepositories(DEFAULT_USERNAME);
});

// Search button event listener
searchBtn.addEventListener('click', () => {
    const username = usernameInput.value.trim();
    if (username) {
        requestCount = 0; // Reset counter for new search
        fetchUserRepositories(username);
    }
});

// Allow pressing Enter in search field
usernameInput.addEventListener('keypress', (event) => {
    if (event.key === 'Enter') {
        const username = usernameInput.value.trim();
        if (username) {
            requestCount = 0;
            fetchUserRepositories(username);
        }
    }
});

// == HELPER FUNCTIONS ==

// Safe fetch function with rate limiting
async function makeGitHubRequest(url) {
    requestCount++;
    console.log(`Request #${requestCount}: ${url}`);
    
    if (requestCount > MAX_REQUESTS) {
        throw new Error('Rate limit exceeded - try again in an hour');
    }
    
    const response = await fetch(url);
    return response;
}

// Helper function to create labeled text elements
function createLabeledText(label, text) {
    const p = document.createElement('p');
    const labelElem = document.createElement('strong');
    labelElem.textContent = label;
    p.appendChild(labelElem);
    p.appendChild(document.createTextNode(text));
    return p;
}

// Helper function to create loading message
function createLoadingMessage() {
    gallery.innerHTML = ''; // Clear first
    const loadingMsg = document.createElement('p');
    loadingMsg.textContent = 'Loading repositories...';
    loadingMsg.className = 'loading';
    gallery.appendChild(loadingMsg);
}

// Helper function to create error message
function createErrorMessage(message) {
    gallery.innerHTML = ''; // Clear first
    const errorMsg = document.createElement('p');
    errorMsg.textContent = `Error: ${message}`;
    errorMsg.className = 'error';
    gallery.appendChild(errorMsg);
}

// Helper function to create empty state message
function createEmptyMessage() {
    const emptyMsg = document.createElement('p');
    emptyMsg.textContent = 'No repositories found.';
    emptyMsg.className = 'empty';
    gallery.appendChild(emptyMsg);
}

// == DATA FETCHING FUNCTIONS ==

// Get languages for a repo
async function fetchRepoLanguages(repo) {
    try {
        const response = await makeGitHubRequest(repo.languages_url);
        if (!response.ok) return [];
        const languagesData = await response.json();
        return Object.keys(languagesData);
    } catch (error) {
        console.error('Error fetching languages:', error);
        return [];
    }
}

// Get commit count
async function fetchCommitCount(repo) {
    try {
        const response = await makeGitHubRequest(`${repo.url}/commits?per_page=100`);
        if (!response.ok) return 0;
        const commits = await response.json();
        return commits.length;
    } catch (error) {
        console.error('Error fetching commits:', error);
        return 0;
    }
}

// == REPOSITORY CARD CREATION ==

// Function to create repository card
function createRepoCard(repo) {
    const card = document.createElement('div');
    card.className = 'repository-card';
    
    // Repository name
    const name = document.createElement('h3');
    name.textContent = repo.name;
    card.appendChild(name);
    
    // Description
    card.appendChild(createLabeledText('Description: ', repo.description || 'No description'));
    
    // Created date
    card.appendChild(createLabeledText('Created: ', new Date(repo.created_at).toLocaleDateString()));
    
    // Updated date
    card.appendChild(createLabeledText('Updated: ', new Date(repo.updated_at).toLocaleDateString()));
    
    // Commit count
    card.appendChild(createLabeledText('Commits: ', String(repo.commitCount || 0)));
    
    // Languages
    const languagesText = repo.languages && repo.languages.length > 0 
        ? repo.languages.join(', ') 
        : 'None';
    card.appendChild(createLabeledText('Languages: ', languagesText));
    
    // Watchers
    card.appendChild(createLabeledText('Watchers: ', String(repo.watchers_count)));
    
    // GitHub link
    const linkContainer = document.createElement('p');
    const link = document.createElement('a');
    link.href = repo.html_url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    
    // Link text and icon
    link.appendChild(document.createTextNode('View on GitHub '));
    const icon = document.createElement('i');
    icon.className = 'fab fa-github';
    link.appendChild(icon);
    
    linkContainer.appendChild(link);
    card.appendChild(linkContainer);
    
    return card;
}

// Function to display repositories
function displayRepositories(repos) {
    // Clear gallery
    gallery.innerHTML = '';
    
    if (repos.length === 0) {
        createEmptyMessage();
        return;
    }
    
    // Create and append each repo card
    repos.forEach(repo => {
        const repoCard = createRepoCard(repo);
        gallery.appendChild(repoCard);
    });
}

// == MAIN LOGIC ==

// Main function to fetch user repositories
async function fetchUserRepositories(username) {
    try {
        createLoadingMessage();
        
        const response = await makeGitHubRequest(
            `https://api.github.com/users/${username}/repos?sort=updated&per_page=20`
        );
        
        if (!response.ok) {
            if (response.status === 404) {
                throw new Error('User not found');
            } else if (response.status === 403) {
                throw new Error('Rate limit exceeded - try again later');
            } else {
                throw new Error(`GitHub API error: ${response.status}`);
            }
        }
        
        const repos = await response.json();
        
        // Show basic info first, then load extra data
        displayRepositories(repos);
        
        // Get extra data for each repo via languages and commits
        const reposWithExtraData = await Promise.all(
            repos.map(async (repo) => {
                try {
                    const [languages, commitCount] = await Promise.all([
                        fetchRepoLanguages(repo),
                        fetchCommitCount(repo)
                    ]);
                    
                    return {
                        ...repo,
                        languages,
                        commitCount
                    };
                } catch (error) {
                    console.error(`Error processing repo ${repo.name}:`, error);
                    return {
                        ...repo,
                        languages: [],
                        commitCount: 0
                    };
                }
            })
        );
        
        // Re-display with complete data
        displayRepositories(reposWithExtraData);
        
    } catch (error) {
        console.error('Error fetching repositories:', error);
        createErrorMessage(error.message);
    }
}

