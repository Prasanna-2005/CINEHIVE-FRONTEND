import { Component } from 'react';
import { Link, Navigate } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import Eachmovie from '../eachmoviegrid';
import { Navbar, Container, Nav, Button, Dropdown } from 'react-bootstrap';
import './home.css';
import '../eachmoviegrid/grid.css';

// Helper: Try to silently refresh the access token
const tryRefreshToken = async () => {
    try {
        const response = await fetch('http://localhost:5003/auth/refresh', {
            method: 'POST',
            credentials: 'include',
        });
        return response.ok;
    } catch {
        return false;
    }
};

// Helper: Fetch with auto-retry on 401 (silent refresh)
const fetchWithAuth = async (url, options = {}) => {
    const response = await fetch(url, { ...options, credentials: 'include' });
    
    if (response.status === 401) {
        // Access token expired — try silent refresh
        const refreshed = await tryRefreshToken();
        if (refreshed) {
            // Retry the original request with the new token
            return fetch(url, { ...options, credentials: 'include' });
        }
    }
    
    return response;
};

class Home extends Component {
    state = { 
        movies: [], 
        filter: 'latest', 
        selectedLanguage: 'English',
        selectedGenre: 'Action',
        isLoggedIn: false,
        redirectToLogin: false,
        error: null,
        searchQuery: '',
        allMovies: [],
        isLoading: true
    };

    componentDidMount() {
        this.checkLoginStatus();
        this.getMovies();
    }

    checkLoginStatus = async () => {
        try {
            const response = await fetch('http://localhost:5003/auth/check-auth', { credentials: 'include' });
            const data = await response.json();
            if (data.isLoggedIn) {
                this.setState({ isLoggedIn: true });
            }
        } catch (error) {
            console.error("Error checking login status:", error);
        }
    };

    handleLogout = async () => {
        try {
            await fetch('http://localhost:5003/auth/logout', {
                method: 'POST',
                credentials: 'include',
            });
            this.setState({ isLoggedIn: false, redirectToLogin: true });
        } catch (error) {
            console.error("Logout error:", error);
        }
    };

    getMovies = async () => {
        this.setState({ isLoading: true, error: null });
        let { filter, selectedLanguage, selectedGenre, isLoggedIn } = this.state;
        let url = 'http://localhost:5003/movie_grid_layout';

        if (filter === 'top-rated') url = 'http://localhost:5003/movies/top-rated';
        else if (filter === 'language') url = `http://localhost:5003/movies/lang?language=${selectedLanguage}`;
        else if (filter === 'genre') url = `http://localhost:5003/movies/genre?genre=${selectedGenre}`;
        else if (filter === 'liked' || filter === 'watchlisted') {
            if (!isLoggedIn) {
                this.setState({ redirectToLogin: true });
                return;
            }
            url = filter === 'liked' ? 'http://localhost:5003/movies/liked' : 'http://localhost:5003/movies/watchlists';
        }

        try {
            const response = await fetchWithAuth(url, { method: 'GET' });
            
            if (response.status === 401) {
                // Even after refresh attempt, still unauthorized
                this.setState({ redirectToLogin: true });
                return;
            }
            
            if (!response.ok) throw new Error(`HTTP Error! Status: ${response.status}`);
            const data = await response.json();
            if (data.status === 'success') {
                this.setState({ 
                    movies: data.data.movies, 
                    allMovies: data.data.movies,
                    error: null,
                    isLoading: false
                });
            } else {
                throw new Error(data.message);
            }
        } catch (error) {
            console.error('Fetch error:', error);
            this.setState({ error: 'Failed to fetch movies. Please try again later.', isLoading: false });
        }
    };

    // Handle search input changes
    handleSearchChange = (e) => {
        const searchQuery = e.target.value;
        this.setState({ searchQuery }, this.filterMoviesBySearch);
    };

    // Filter movies based on search query
    filterMoviesBySearch = () => {
        const { searchQuery, allMovies } = this.state;
        
        if (!searchQuery.trim()) {
            this.setState({ movies: allMovies });
            return;
        }
        
        const filteredMovies = allMovies.filter(movie => {
            const query = searchQuery.toLowerCase();
            if (movie.title && movie.title.toLowerCase().includes(query)) return true;
            if (movie.genres && Array.isArray(movie.genres)) {
                const genreMatch = movie.genres.some(genre => 
                    genre.name && genre.name.toLowerCase().includes(query)
                );
                if (genreMatch) return true;
            }
            if (movie.language && movie.language.toLowerCase().includes(query)) return true;
            if (movie.country && movie.country.toLowerCase().includes(query)) return true;
            return false;
        });
        
        this.setState({ movies: filteredMovies });
    };

    handleSearchSubmit = (e) => {
        e.preventDefault();
        this.filterMoviesBySearch();
    };

    render() {
        const { movies, filter, selectedLanguage, selectedGenre, error, redirectToLogin, isLoggedIn, searchQuery, isLoading } = this.state;

        if (redirectToLogin) {
            return <Navigate to="/login" />;
        }
    
        return (
            <div className="home-container">
                <Navbar className="custom-navbar sticky-navbar" expand="lg">
                    <Container fluid>
                        <Navbar.Brand className="cinehive-brand">
                            <p className="cinehive-link">CineHive</p>
                        </Navbar.Brand>
                        
                        <form className="navbar-search-form" onSubmit={this.handleSearchSubmit}>
                            <div className="search-input-container">
                                <input 
                                    type="text" 
                                    placeholder="Search..."
                                    value={searchQuery}
                                    onChange={this.handleSearchChange}
                                    className="navbar-search-input"
                                />
                                <button type="submit" className="search-icon-button">
                                    <i className="fa fa-search"></i>
                                </button>
                            </div>
                        </form>
                        
                        <Nav className="ms-auto">
                            <Link to="/profile">
                                <Button variant="outline-light" className="profile-btn">Profile</Button>
                            </Link>
                            <Button variant="danger" className="logout-btn" onClick={this.handleLogout}>Logout</Button>
                        </Nav>
                    </Container>
                </Navbar>

                <div className="content-wrapper">
                    <div className="sidebar">
                        <ul className="nav-links">
                            <li className={filter === 'latest' ? 'active' : ''} onClick={() => this.setState({ filter: 'latest' }, this.getMovies)}>Home</li>
                            <li className={filter === 'top-rated' ? 'active' : ''} onClick={() => this.setState({ filter: 'top-rated' }, this.getMovies)}>Top Rated</li>
                            <Dropdown>
                                <Dropdown.Toggle variant="light" className="dropdown-btn">
                                    By Language ({selectedLanguage})
                                </Dropdown.Toggle>
                                <Dropdown.Menu>
                    

                                    {[
  'Hindi',
  'Tamil',
  'Telugu',
  'Malayalam',
  'Kannada',
  'Marathi',
  'Gujarati',
  'Bengali',
  'Punjabi',
  'Sanskrit'
].map(lang => (
                                        <Dropdown.Item key={lang} onClick={() => this.setState({ selectedLanguage: lang, filter: 'language' }, this.getMovies)}>
                                            {lang}
                                        </Dropdown.Item>
                                    ))}
                                </Dropdown.Menu>
                            </Dropdown>
                        </ul>
                    </div>

                    <div className="main-content">
                        {error && <p className="error-text">{error}</p>}

                        <div className="movies-grid">
                            {isLoading ? (
                                <p className="loading-text">Loading movies...</p>
                            ) : movies.length > 0 ? (
                                movies.map(eachmovie => (
                                    <Eachmovie details={eachmovie} key={eachmovie.id} />
                                ))
                            ) : (
                                !error && searchQuery ? (
                                    <p className="no-results">No movies found matching "{searchQuery}"</p>
                                ) : (
                                    !error && <p className="no-results" style={{color: 'white', textAlign: 'center', width: '100%'}}>No movies currently in the database.</p>
                                )
                            )}
                        </div>
                    </div>
                </div>
            </div>
        );
    }
}

export default Home;