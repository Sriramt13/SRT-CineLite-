
import React, { useState } from 'react';

function Poster({ movie, className }) {
  const [failed, setFailed] = useState(false);

  if (
    failed ||
    !movie.Poster ||
    movie.Poster === 'N/A'
  ) {
    return (
      <div className={`poster-placeholder ${className || ''}`}>
        <span>🎬</span>
        <p>Poster unavailable</p>
      </div>
    );
  }

  return (
    <img
      className={className}
      src={movie.Poster}
      alt={`${movie.Title} poster`}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

function MovieCard({ movie, detailed = false, onClick }) {
  const available = (value) =>
    value && value !== 'N/A';

  const formatValue = (value) =>
    available(value) ? value : 'Not available';

  if (!detailed) {
    return (
      <button
        type="button"
        className="movie-card"
        onClick={onClick}
      >
        <div className="movie-poster-wrapper">
          <Poster
            key={movie.imdbID}
            movie={movie}
            className="movie-poster"
          />

          <span className="type-badge">
            {movie.Type}
          </span>
        </div>

        <div className="movie-card-info">
          <h3>{movie.Title}</h3>
          <p>{movie.Year}</p>

          <span className="details-link">
            View Details →
          </span>
        </div>
      </button>
    );
  }

  const genres = available(movie.Genre)
    ? movie.Genre.split(',').map((genre) => genre.trim())
    : [];

  return (
    <article className="movie-details">

      <div className="movie-details-top">

        <div className="detail-poster-container">
          <Poster
            key={movie.imdbID}
            movie={movie}
            className="detail-poster"
          />
        </div>

        <div className="detail-information">

          <h2 className="movie-title">
            {movie.Title}
          </h2>

          <div className="movie-meta">
            <span>{movie.Year}</span>

            {available(movie.Rated) && (
              <span>{movie.Rated}</span>
            )}

            {available(movie.Runtime) && (
              <span>{movie.Runtime}</span>
            )}

            <span className="capitalize">
              {movie.Type}
            </span>
          </div>

          <div className="genre-list">
            {genres.map((genre) => (
              <span key={genre} className="genre-badge">
                {genre}
              </span>
            ))}
          </div>

          <div className="ratings-container">

            <div className="rating-box">
              <span className="imdb-label">IMDb</span>

              <strong>
                {available(movie.imdbRating)
                  ? `⭐ ${movie.imdbRating}/10`
                  : 'Not rated'}
              </strong>

              {available(movie.imdbVotes) && (
                <small>{movie.imdbVotes} votes</small>
              )}
            </div>

            {(movie.Ratings || [])
              .filter(
                (rating) =>
                  rating.Source !== 'Internet Movie Database' &&
                  available(rating.Value)
              )
              .map((rating) => (
                <div
                  className="rating-box"
                  key={rating.Source}
                >
                  <span>{rating.Source}</span>
                  <strong>{rating.Value}</strong>
                </div>
              ))}

          </div>

          <div className="movie-facts">
            <p>
              <strong>Director:</strong>{' '}
              {formatValue(movie.Director)}
            </p>

            <p>
              <strong>Cast:</strong>{' '}
              {formatValue(movie.Actors)}
            </p>

            <p>
              <strong>Writer:</strong>{' '}
              {formatValue(movie.Writer)}
            </p>

            <p>
              <strong>Language:</strong>{' '}
              {formatValue(movie.Language)}
            </p>

            <p>
              <strong>Country:</strong>{' '}
              {formatValue(movie.Country)}
            </p>

            <p>
              <strong>Released:</strong>{' '}
              {formatValue(movie.Released)}
            </p>

            {available(movie.totalSeasons) && (
              <p>
                <strong>Seasons:</strong>{' '}
                {movie.totalSeasons}
              </p>
            )}

            {available(movie.BoxOffice) && (
              <p>
                <strong>Box Office:</strong>{' '}
                {movie.BoxOffice}
              </p>
            )}
          </div>

        </div>
      </div>

      <section className="plot-section">
        <h3>Overview</h3>

        <p>
          {available(movie.Plot)
            ? movie.Plot
            : 'A plot description is not available yet.'}
        </p>
      </section>

      {available(movie.Awards) && (
        <section className="awards-section">
          <h3>🏆 Awards & Recognition</h3>
          <p>{movie.Awards}</p>
        </section>
      )}

      <div className="movie-actions">
        <a
          className="imdb-button"
          href={`https://www.imdb.com/title/${movie.imdbID}/`}
          target="_blank"
          rel="noopener noreferrer"
        >
          View on IMDb ↗
        </a>
      </div>

    </article>
  );
}

export default MovieCard;
