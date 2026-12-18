
import React, {
  useState,
  useRef,
  useEffect,
} from 'react';

import SearchBar from './SearchBar';
import MovieCard from './MovieCard';

import {
  smartSearch,
  getMovieDetails,
  normalizeTitle,
} from './movieApi';

import './index.css';

const API_KEY = process.env.REACT_APP_OMDB_API_KEY;

function App() {
  const [movies, setMovies] = useState([]);
  const [selectedMovie, setSelectedMovie] = useState(null);

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [query, setQuery] = useState('');
  const [matchedQuery, setMatchedQuery] = useState('');

  const [page, setPage] = useState(1);
  const [totalResults, setTotalResults] = useState(0);

  const requestRef = useRef(null);

  // Cancel requests when component unmounts
  useEffect(() => {
    return () => {
      requestRef.current?.abort();
    };
  }, []);

  // Cancel previous request before starting a new one
  const beginRequest = () => {
    requestRef.current?.abort();

    const controller = new AbortController();

    requestRef.current = controller;

    return controller;
  };

  // ==========================================
  // SEARCH MOVIES
  // ==========================================

  const searchMovies = async (
    title,
    pageNumber = 1,
    resolvedQuery = ''
  ) => {
    const cleanTitle = title.trim();

    if (!cleanTitle) return;

    if (!API_KEY) {
      setError(
        'Please configure your OMDb API key.'
      );
      return;
    }

    const controller = beginRequest();

    setLoading(true);
    setError('');
    setSelectedMovie(null);

    setSearchTerm(cleanTitle);
    setQuery(cleanTitle);
    setPage(pageNumber);

    setMovies([]);
    setTotalResults(0);
    setMatchedQuery('');

    try {
      const data = await smartSearch(cleanTitle, {
        apiKey: API_KEY,
        page: pageNumber,
        matchedQuery: resolvedQuery,
        signal: controller.signal,
      });

      if (controller.signal.aborted) return;

      if (
        data.Response === 'True' &&
        data.Search?.length
      ) {
        setMovies(data.Search);

        setTotalResults(
          Number(data.totalResults) ||
          data.Search.length
        );

        setMatchedQuery(
          data.matchedQuery || cleanTitle
        );

      } else {
        const message = data.Error || '';

        if (
          /not found/i.test(message)
        ) {
          setError(
            'No matching titles found. Try a shorter title or check the spelling.'
          );
        } else {
          setError(
            message || 'No matching titles found.'
          );
        }
      }

    } catch (err) {
      if (
        err.name !== 'AbortError' &&
        !controller.signal.aborted
      ) {
        setError(
          err.message ||
          'Unable to fetch movies. Please try again.'
        );
      }

    } finally {
      if (
        requestRef.current === controller &&
        !controller.signal.aborted
      ) {
        setLoading(false);
      }
    }
  };

  // ==========================================
  // FETCH COMPLETE MOVIE DETAILS
  // ==========================================

  const fetchMovieDetails = async (imdbID) => {
    if (!imdbID) return;

    if (!API_KEY) {
      setError(
        'Please configure your OMDb API key.'
      );
      return;
    }

    const controller = beginRequest();

    setLoading(true);
    setError('');
    setSelectedMovie(null);

    try {
      const data = await getMovieDetails(
        imdbID,
        API_KEY,
        controller.signal
      );

      if (controller.signal.aborted) return;

      if (data.Response === 'True') {
        setSelectedMovie(data);
      } else {
        setError(
          data.Error ||
          'Movie information is unavailable.'
        );
      }

    } catch (err) {
      if (
        err.name !== 'AbortError' &&
        !controller.signal.aborted
      ) {
        setError(
          err.message ||
          'Unable to fetch movie details.'
        );
      }

    } finally {
      if (
        requestRef.current === controller &&
        !controller.signal.aborted
      ) {
        setLoading(false);
      }
    }
  };

  // ==========================================
  // SELECT MOVIE FROM LIVE SUGGESTIONS
  // ==========================================

  const handleSelect = (movie) => {
    setSearchTerm(movie.Title);

    setQuery('');
    setMatchedQuery('');
    setMovies([]);
    setTotalResults(0);
    setPage(1);

    fetchMovieDetails(movie.imdbID);
  };

  // ==========================================
  // BACK TO SEARCH RESULTS
  // ==========================================

  const handleBack = () => {
    setSelectedMovie(null);
    setError('');

    if (movies.length > 0) {
      setSearchTerm(query);
    }
  };

  // ==========================================
  // CLEAR SEARCH
  // ==========================================

  const handleClear = () => {
    requestRef.current?.abort();
    requestRef.current = null;

    setSearchTerm('');
    setQuery('');
    setMatchedQuery('');
    setMovies([]);
    setSelectedMovie(null);
    setError('');
    setLoading(false);
    setPage(1);
    setTotalResults(0);
  };

  // ==========================================
  // PAGINATION
  // ==========================================

  const totalPages = Math.min(
    100,
    Math.ceil(totalResults / 10)
  );

  const hasAlternativeResults =
    matchedQuery &&
    normalizeTitle(matchedQuery) !==
    normalizeTitle(query);

  // ==========================================
  // APPLICATION UI
  // ==========================================

  return (
    <main
      className="app-background"
      style={{
        backgroundImage: `url("${process.env.PUBLIC_URL}/Moviebackground.jpg")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        minHeight: '100vh',
        width: '100%',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <div className="app-container">

        {/* APPLICATION HEADER */}

        <header className="app-header">
          <h1 className="main-title">
            🎬 SRT CineLite
          </h1>

          <p className="tagline">
            Search. Discover. Explore Cinema.
          </p>
        </header>

        {/* SEARCH BAR */}

        <SearchBar
          apiKey={API_KEY}
          type=""
          year=""
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          onSearch={(title) =>
            searchMovies(title, 1)
          }
          onSelect={handleSelect}
          onClear={handleClear}
        />

        {/* LOADING STATE */}

        {loading && (
          <div
            className="loading-container"
            role="status"
          >
            <div className="spinner"></div>

            <p>
              Fetching movie information...
            </p>
          </div>
        )}

        {/* ERROR MESSAGE */}

        {error && (
          <div
            className="error"
            role="alert"
          >
            ⚠ {error}
          </div>
        )}

        {/* DETAILED MOVIE INFORMATION */}

        {!loading && selectedMovie && (
          <>
            <button
              type="button"
              className="back-button"
              onClick={handleBack}
            >
              ← {movies.length
                ? 'Back to Results'
                : 'Close Details'}
            </button>

            <MovieCard
              movie={selectedMovie}
              detailed
            />
          </>
        )}

        {/* MOVIE SEARCH RESULTS */}

        {!loading &&
          !selectedMovie &&
          movies.length > 0 && (
            <section className="results-section">

              <div className="results-header">
                <h2>Search Results</h2>

                <span>
                  {totalResults.toLocaleString()}
                  {' '}titles found
                </span>
              </div>

              {/* ALTERNATIVE SEARCH MATCHES */}

              {hasAlternativeResults && (
                <p className="search-notice">
                  Showing alternative matches for{' '}
                  <strong>{matchedQuery}</strong>
                </p>
              )}

              {/* MOVIE GRID */}

              <div className="movie-grid">

                {movies.map((movie) => (
                  <MovieCard
                    key={movie.imdbID}
                    movie={movie}
                    onClick={() =>
                      fetchMovieDetails(movie.imdbID)
                    }
                  />
                ))}

              </div>

              {/* PAGINATION */}

              {totalPages > 1 && (
                <div className="pagination">

                  <button
                    type="button"
                    disabled={page === 1}
                    onClick={() =>
                      searchMovies(
                        query,
                        page - 1,
                        matchedQuery
                      )
                    }
                  >
                    ← Previous
                  </button>

                  <span>
                    Page {page} of {totalPages}
                  </span>

                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() =>
                      searchMovies(
                        query,
                        page + 1,
                        matchedQuery
                      )
                    }
                  >
                    Next →
                  </button>

                </div>
              )}

            </section>
          )}

        {/* DEFAULT WELCOME SCREEN */}

        {!loading &&
          !error &&
          !selectedMovie &&
          movies.length === 0 && (
            <div className="welcome-section">

              <div
                className="welcome-icon"
                aria-hidden="true"
              >
                🎞️
              </div>

              <h2>
                Discover Your Next Movie
              </h2>

              <p>
                Search for your favourite movies
                and TV series to explore ratings,
                cast, genres and more.
              </p>

            </div>
          )}

        {/* APPLICATION FOOTER */}

        <footer className="app-footer">
          <p>
            SRT CineLite • Powered by{' '}

            <a
              href="https://www.omdbapi.com/"
              target="_blank"
              rel="noopener noreferrer"
            >
              OMDb API
            </a>
          </p>
        </footer>

      </div>
    </main>
  );
}

export default App;
