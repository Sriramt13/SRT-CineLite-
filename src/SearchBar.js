
import React, {
  useState,
  useEffect,
  useRef,
} from 'react';

import { smartSearch } from './movieApi';

function SearchBar({
  apiKey,
  type,
  year,
  searchTerm,
  setSearchTerm,
  onSearch,
  onSelect,
  onClear,
}) {
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [suggestionError, setSuggestionError] = useState('');

  const searchRef = useRef(null);
  const inputRef = useRef(null);

  // ==========================================
  // DYNAMIC SEARCH SUGGESTIONS
  // ==========================================

  useEffect(() => {
    const query = searchTerm.trim();

    if (
      query.length < 3 ||
      !showSuggestions ||
      !apiKey
    ) {
      setSuggestions([]);
      setLoading(false);
      setSuggestionError('');
      setActiveIndex(-1);
      return;
    }

    const controller = new AbortController();

    setSuggestions([]);
    setActiveIndex(-1);
    setSuggestionError('');
    setLoading(true);

    // Debounce requests to reduce API usage
    const timer = setTimeout(async () => {
      try {
        const data = await smartSearch(query, {
          apiKey,
          type,
          year: /^\d{4}$/.test(year) ? year : '',
          signal: controller.signal,
          suggestions: true,
        });

        if (controller.signal.aborted) return;

        if (data.Response === 'True') {
          setSuggestions(
            (data.Search || []).slice(0, 6)
          );
        } else {
          setSuggestions([]);

          if (
            !/not found|too many results/i.test(
              data.Error || ''
            )
          ) {
            setSuggestionError(
              data.Error || 'Suggestions unavailable.'
            );
          }
        }
      } catch (error) {
        if (
          error.name !== 'AbortError' &&
          !controller.signal.aborted
        ) {
          setSuggestions([]);
          setSuggestionError(
            'Unable to load suggestions. Please try again.'
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 650);

    // Cancel previous requests when input changes
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    searchTerm,
    apiKey,
    type,
    year,
    showSuggestions,
  ]);

  // ==========================================
  // CLOSE DROPDOWN ON OUTSIDE CLICK
  // ==========================================

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        searchRef.current &&
        !searchRef.current.contains(event.target)
      ) {
        setShowSuggestions(false);
        setActiveIndex(-1);
      }
    };

    document.addEventListener(
      'mousedown',
      handleOutsideClick
    );

    return () => {
      document.removeEventListener(
        'mousedown',
        handleOutsideClick
      );
    };
  }, []);

  // ==========================================
  // SCROLL ACTIVE SUGGESTION INTO VIEW
  // ==========================================

  useEffect(() => {
    if (activeIndex >= 0 && showSuggestions) {
      document
        .getElementById(`suggestion-${activeIndex}`)
        ?.scrollIntoView({
          block: 'nearest',
          behavior: 'auto',
        });
    }
  }, [activeIndex, showSuggestions]);

  // ==========================================
  // SELECT MOVIE
  // ==========================================

  const selectMovie = (movie) => {
    setSearchTerm(movie.Title);
    setShowSuggestions(false);
    setActiveIndex(-1);
    setSuggestions([]);
    setSuggestionError('');

    onSelect(movie);
  };

  // ==========================================
  // SUBMIT SEARCH
  // ==========================================

  const handleSubmit = (event) => {
    event.preventDefault();

    if (
      showSuggestions &&
      activeIndex >= 0 &&
      suggestions[activeIndex]
    ) {
      selectMovie(suggestions[activeIndex]);
      return;
    }

    const query = searchTerm.trim();

    if (!query) return;

    setShowSuggestions(false);
    setActiveIndex(-1);
    setSuggestionError('');

    onSearch(query);
  };

  // ==========================================
  // KEYBOARD NAVIGATION
  // ==========================================

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      setShowSuggestions(false);
      setActiveIndex(-1);
      return;
    }

    if (event.key === 'Tab') {
      setShowSuggestions(false);
      setActiveIndex(-1);
      return;
    }

    if (
      event.key === 'ArrowDown' &&
      !showSuggestions &&
      searchTerm.trim().length >= 3
    ) {
      event.preventDefault();
      setShowSuggestions(true);
      return;
    }

    if (!showSuggestions || !suggestions.length) {
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();

      setActiveIndex(
        (previous) =>
          (previous + 1) % suggestions.length
      );
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();

      setActiveIndex(
        (previous) =>
          previous <= 0
            ? suggestions.length - 1
            : previous - 1
      );
    }
  };

  // ==========================================
  // CLEAR SEARCH
  // ==========================================

  const handleClear = () => {
    setSearchTerm('');
    setSuggestions([]);
    setShowSuggestions(false);
    setActiveIndex(-1);
    setSuggestionError('');
    setLoading(false);

    onClear?.();

    inputRef.current?.focus();
  };

  const dropdownVisible =
    showSuggestions &&
    searchTerm.trim().length >= 3;

  // ==========================================
  // SEARCH BAR UI
  // ==========================================

  return (
    <div
      className="search-wrapper"
      ref={searchRef}
    >
      <form
        className="search-form"
        onSubmit={handleSubmit}
      >
        <div className="search-input-container">

          <span
            className="search-icon"
            aria-hidden="true"
          >
            ⌕
          </span>

          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-label="Search movies or TV series"
            aria-autocomplete="list"
            aria-expanded={dropdownVisible}
            aria-controls={
              dropdownVisible
                ? 'movie-suggestions'
                : undefined
            }
            aria-activedescendant={
              dropdownVisible &&
                activeIndex >= 0 &&
                suggestions[activeIndex]
                ? `suggestion-${activeIndex}`
                : undefined
            }
            value={searchTerm}
            autoComplete="off"
            spellCheck={false}
            maxLength={150}
            placeholder="Search movies or TV series..."
            onChange={(event) => {
              setSearchTerm(event.target.value);
              setSuggestions([]);
              setActiveIndex(-1);
              setSuggestionError('');
              setShowSuggestions(true);
            }}
            onFocus={() => {
              setShowSuggestions(true);
            }}
            onKeyDown={handleKeyDown}
          />

          {/* Clear button */}
          {searchTerm && (
            <button
              type="button"
              className="clear-button"
              aria-label="Clear search"
              onClick={handleClear}
            >
              ×
            </button>
          )}

        </div>

        {/* Search button */}
        <button
          type="submit"
          className="search-button"
          disabled={!searchTerm.trim()}
        >
          Search
        </button>

      </form>

      {/* =====================================
          LIVE SUGGESTIONS DROPDOWN
      ====================================== */}

      {dropdownVisible && (
        <div className="suggestions-dropdown">

          {/* Loading state */}
          {loading && (
            <p
              className="suggestion-message"
              role="status"
            >
              Searching movies...
            </p>
          )}

          {/* Movie suggestions */}
          <div
            id="movie-suggestions"
            role="listbox"
            aria-label="Movie suggestions"
          >
            {!loading &&
              suggestions.map((movie, index) => (
                <div
                  key={movie.imdbID}
                  id={`suggestion-${index}`}
                  role="option"
                  aria-selected={activeIndex === index}
                  className={`suggestion-item ${activeIndex === index
                      ? 'active'
                      : ''
                    }`}
                  onMouseEnter={() =>
                    setActiveIndex(index)
                  }
                  onMouseLeave={() =>
                    setActiveIndex(-1)
                  }
                  onMouseDown={(event) =>
                    event.preventDefault()
                  }
                  onClick={() => selectMovie(movie)}
                >

                  {/* Movie poster */}
                  <div className="suggestion-poster">

                    <span aria-hidden="true">
                      🎬
                    </span>

                    {movie.Poster &&
                      movie.Poster !== 'N/A' && (
                        <img
                          src={movie.Poster}
                          alt=""
                          loading="lazy"
                          onError={(event) => {
                            event.currentTarget.style.display =
                              'none';
                          }}
                        />
                      )}

                  </div>

                  {/* Movie information */}
                  <div className="suggestion-info">

                    <strong>
                      {movie.Title}
                    </strong>

                    <span>
                      {movie.Year || 'Year unavailable'}

                      {movie.Type && (
                        <>
                          {' • '}
                          {movie.Type
                            .charAt(0)
                            .toUpperCase() +
                            movie.Type.slice(1)}
                        </>
                      )}
                    </span>

                  </div>

                  <span
                    className="suggestion-arrow"
                    aria-hidden="true"
                  >
                    ↗
                  </span>

                </div>
              ))}
          </div>

          {/* No results or API errors */}
          {!loading &&
            suggestions.length === 0 && (
              <p
                className="suggestion-message"
                role="status"
              >
                {suggestionError ||
                  'No suggestions found. Press Search to try alternative matches.'}
              </p>
            )}

          {/* View all search results */}
          {!loading &&
            suggestions.length > 0 && (
              <button
                type="button"
                className="view-all-results"
                onClick={() => {
                  setShowSuggestions(false);
                  setActiveIndex(-1);

                  onSearch(searchTerm.trim());
                }}
              >
                View all results for “{searchTerm}” →
              </button>
            )}

        </div>
      )}

    </div>
  );
}

export default SearchBar;
