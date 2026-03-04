"use client";

import { useState, useCallback, useRef } from "react";

const GENRES = [
  { value: "", label: "All Genres" },
  { value: "1", label: "Building" },
  { value: "2", label: "Horror" },
  { value: "3", label: "Town and City" },
  { value: "4", label: "Military" },
  { value: "5", label: "Comedy" },
  { value: "6", label: "Medieval" },
  { value: "7", label: "Adventure" },
  { value: "8", label: "Sci-Fi" },
  { value: "9", label: "Naval" },
  { value: "10", label: "FPS" },
  { value: "11", label: "RPG" },
  { value: "12", label: "Sports" },
  { value: "13", label: "Fighting" },
  { value: "14", label: "Western" },
];

const SORT_OPTIONS = [
  { value: "playerCount", label: "Concurrent Players" },
  { value: "visitCount", label: "Total Visits" },
  { value: "likeCount", label: "Most Liked" },
  { value: "updated", label: "Recently Updated" },
  { value: "created", label: "Newest" },
];

function formatNumber(num) {
  if (num >= 1_000_000_000) return (num / 1_000_000_000).toFixed(1) + "B";
  if (num >= 1_000_000) return (num / 1_000_000).toFixed(1) + "M";
  if (num >= 1_000) return (num / 1_000).toFixed(1) + "K";
  return String(num);
}

function GameCard({ game }) {
  const likeRatio =
    game.likeCount + game.dislikeCount > 0
      ? Math.round(
          (game.likeCount / (game.likeCount + game.dislikeCount)) * 100
        )
      : null;

  return (
    <div className="game-card">
      <div className="game-thumb">
        {game.thumbnail ? (
          <img src={game.thumbnail} alt={game.name} loading="lazy" />
        ) : (
          <div className="thumb-placeholder">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="2" y="3" width="20" height="14" rx="2" />
              <path d="M8 21h8M12 17v4" />
            </svg>
          </div>
        )}
        <div className="player-badge">
          <span className="pulse-dot" />
          {formatNumber(game.playerCount)} playing
        </div>
      </div>
      <div className="game-info">
        <h3 className="game-title">{game.name}</h3>
        <p className="game-creator">
          by {game.creatorName}
        </p>
        <div className="game-stats">
          <span title="Total visits">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            {formatNumber(game.visitCount)}
          </span>
          {likeRatio !== null && (
            <span title={`${likeRatio}% like ratio`}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14z"/><path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg>
              {likeRatio}%
            </span>
          )}
        </div>
        {game.description && (
          <p className="game-desc">
            {game.description.length > 120
              ? game.description.slice(0, 120) + "..."
              : game.description}
          </p>
        )}
        <a
          href={`https://www.roblox.com/games/${game.placeId || game.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="play-btn"
        >
          View on Roblox
        </a>
      </div>
    </div>
  );
}

export default function Home() {
  const [keyword, setKeyword] = useState("");
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [sortField, setSortField] = useState("playerCount");
  const [sortOrder, setSortOrder] = useState("desc");
  const [genre, setGenre] = useState("");
  const [minPlayers, setMinPlayers] = useState("");
  const [nextCursor, setNextCursor] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const abortRef = useRef(null);

  const searchGames = useCallback(
    async (append = false, cursor = "") => {
      if (!keyword.trim()) return;

      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setGames([]);
      }

      try {
        const params = new URLSearchParams({
          keyword: keyword.trim(),
          sortField,
          sortOrder,
          genre,
          limit: "50",
        });
        if (cursor) params.set("cursor", cursor);

        const res = await fetch(`/api/games?${params}`, {
          signal: controller.signal,
        });
        const data = await res.json();

        let results = data.games || [];

        // Client-side filter: minimum concurrent players
        if (minPlayers) {
          const min = parseInt(minPlayers, 10);
          if (!isNaN(min)) {
            results = results.filter((g) => g.playerCount >= min);
          }
        }

        if (append) {
          setGames((prev) => [...prev, ...results]);
        } else {
          setGames(results);
        }
        setNextCursor(data.nextCursor || null);
        setSearched(true);
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error(err);
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [keyword, sortField, sortOrder, genre, minPlayers]
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    searchGames(false, "");
  };

  const handleLoadMore = () => {
    if (nextCursor) searchGames(true, nextCursor);
  };

  return (
    <>
      <style>{`
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        :root {
          --bg: #0f1117;
          --surface: #1a1d27;
          --surface-2: #242836;
          --border: #2e3345;
          --text: #e4e6ef;
          --text-muted: #8b8fa3;
          --accent: #5b6ef5;
          --accent-hover: #4f60e0;
          --green: #34d399;
          --red: #f87171;
          --radius: 12px;
          --radius-sm: 8px;
        }

        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          background: var(--bg);
          color: var(--text);
          min-height: 100vh;
        }

        .container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 0 20px;
        }

        /* Header */
        .header {
          padding: 32px 0 24px;
          text-align: center;
        }

        .logo {
          font-size: 2rem;
          font-weight: 800;
          letter-spacing: -0.5px;
          background: linear-gradient(135deg, #5b6ef5 0%, #34d399 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }

        .tagline {
          color: var(--text-muted);
          font-size: 0.95rem;
          margin-top: 6px;
        }

        /* Search Form */
        .search-section {
          margin-bottom: 24px;
        }

        .search-bar {
          display: flex;
          gap: 10px;
          margin-bottom: 16px;
        }

        .search-input {
          flex: 1;
          padding: 14px 18px;
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: var(--radius);
          color: var(--text);
          font-size: 1rem;
          outline: none;
          transition: border-color 0.2s;
        }

        .search-input:focus {
          border-color: var(--accent);
        }

        .search-input::placeholder {
          color: var(--text-muted);
        }

        .search-btn {
          padding: 14px 28px;
          background: var(--accent);
          color: white;
          border: none;
          border-radius: var(--radius);
          font-size: 1rem;
          font-weight: 600;
          cursor: pointer;
          transition: background 0.2s;
          white-space: nowrap;
        }

        .search-btn:hover { background: var(--accent-hover); }
        .search-btn:disabled { opacity: 0.6; cursor: not-allowed; }

        /* Filters */
        .filters {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          align-items: center;
        }

        .filter-group {
          display: flex;
          align-items: center;
          gap: 6px;
        }

        .filter-label {
          font-size: 0.8rem;
          color: var(--text-muted);
          text-transform: uppercase;
          letter-spacing: 0.5px;
          font-weight: 600;
        }

        .filter-select, .filter-input {
          padding: 8px 12px;
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: var(--radius-sm);
          color: var(--text);
          font-size: 0.875rem;
          outline: none;
          transition: border-color 0.2s;
        }

        .filter-select:focus, .filter-input:focus {
          border-color: var(--accent);
        }

        .filter-input {
          width: 100px;
        }

        .sort-dir-btn {
          padding: 8px 10px;
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: var(--radius-sm);
          color: var(--text);
          cursor: pointer;
          font-size: 0.875rem;
          transition: border-color 0.2s, background 0.2s;
        }

        .sort-dir-btn:hover {
          background: var(--surface-2);
          border-color: var(--accent);
        }

        /* Results */
        .results-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 16px;
          padding-bottom: 12px;
          border-bottom: 1px solid var(--border);
        }

        .results-count {
          font-size: 0.9rem;
          color: var(--text-muted);
        }

        .game-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
          gap: 20px;
          margin-bottom: 32px;
        }

        .game-card {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: var(--radius);
          overflow: hidden;
          transition: transform 0.2s, border-color 0.2s, box-shadow 0.2s;
        }

        .game-card:hover {
          transform: translateY(-2px);
          border-color: var(--accent);
          box-shadow: 0 8px 32px rgba(91, 110, 245, 0.1);
        }

        .game-thumb {
          position: relative;
          width: 100%;
          aspect-ratio: 16 / 9;
          background: var(--surface-2);
          overflow: hidden;
        }

        .game-thumb img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .thumb-placeholder {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          height: 100%;
          color: var(--text-muted);
        }

        .player-badge {
          position: absolute;
          top: 8px;
          right: 8px;
          background: rgba(0, 0, 0, 0.75);
          backdrop-filter: blur(4px);
          padding: 4px 10px;
          border-radius: 20px;
          font-size: 0.75rem;
          font-weight: 600;
          color: var(--green);
          display: flex;
          align-items: center;
          gap: 5px;
        }

        .pulse-dot {
          width: 6px;
          height: 6px;
          background: var(--green);
          border-radius: 50%;
          animation: pulse 2s ease-in-out infinite;
        }

        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }

        .game-info {
          padding: 14px 16px 16px;
        }

        .game-title {
          font-size: 1rem;
          font-weight: 700;
          margin-bottom: 4px;
          line-height: 1.3;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        .game-creator {
          font-size: 0.8rem;
          color: var(--text-muted);
          margin-bottom: 8px;
        }

        .game-stats {
          display: flex;
          gap: 14px;
          margin-bottom: 8px;
          font-size: 0.8rem;
          color: var(--text-muted);
        }

        .game-stats span {
          display: flex;
          align-items: center;
          gap: 4px;
        }

        .game-desc {
          font-size: 0.8rem;
          color: var(--text-muted);
          line-height: 1.5;
          margin-bottom: 12px;
        }

        .play-btn {
          display: inline-block;
          padding: 8px 16px;
          background: var(--accent);
          color: white;
          text-decoration: none;
          border-radius: var(--radius-sm);
          font-size: 0.8rem;
          font-weight: 600;
          transition: background 0.2s;
        }

        .play-btn:hover { background: var(--accent-hover); }

        /* Loading / Empty States */
        .loading-container {
          text-align: center;
          padding: 80px 20px;
        }

        .spinner {
          width: 40px;
          height: 40px;
          border: 3px solid var(--border);
          border-top-color: var(--accent);
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
          margin: 0 auto 16px;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        .empty-state {
          text-align: center;
          padding: 60px 20px;
          color: var(--text-muted);
        }

        .empty-state h2 {
          font-size: 1.2rem;
          margin-bottom: 8px;
          color: var(--text);
        }

        .hero {
          text-align: center;
          padding: 80px 20px;
        }

        .hero h2 {
          font-size: 1.5rem;
          font-weight: 700;
          margin-bottom: 8px;
        }

        .hero p {
          color: var(--text-muted);
          font-size: 1rem;
        }

        /* Load More */
        .load-more {
          text-align: center;
          margin-bottom: 40px;
        }

        .load-more-btn {
          padding: 12px 32px;
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: var(--radius);
          color: var(--text);
          font-size: 0.9rem;
          cursor: pointer;
          transition: border-color 0.2s, background 0.2s;
        }

        .load-more-btn:hover {
          border-color: var(--accent);
          background: var(--surface-2);
        }

        .load-more-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        /* Responsive */
        @media (max-width: 640px) {
          .search-bar { flex-direction: column; }
          .filters { flex-direction: column; align-items: stretch; }
          .filter-group { justify-content: space-between; }
          .game-grid { grid-template-columns: 1fr; }
          .logo { font-size: 1.5rem; }
        }
      `}</style>

      <div className="container">
        <header className="header">
          <h1 className="logo">RobloxView</h1>
          <p className="tagline">Search and discover Roblox games</p>
        </header>

        <section className="search-section">
          <form className="search-bar" onSubmit={handleSubmit}>
            <input
              type="text"
              className="search-input"
              placeholder="Search for Roblox games..."
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
            <button
              type="submit"
              className="search-btn"
              disabled={loading || !keyword.trim()}
            >
              {loading ? "Searching..." : "Search"}
            </button>
          </form>

          <div className="filters">
            <div className="filter-group">
              <span className="filter-label">Sort</span>
              <select
                className="filter-select"
                value={sortField}
                onChange={(e) => setSortField(e.target.value)}
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="sort-dir-btn"
                onClick={() =>
                  setSortOrder((o) => (o === "desc" ? "asc" : "desc"))
                }
                title={sortOrder === "desc" ? "Descending" : "Ascending"}
              >
                {sortOrder === "desc" ? "\u2193 High to Low" : "\u2191 Low to High"}
              </button>
            </div>

            <div className="filter-group">
              <span className="filter-label">Genre</span>
              <select
                className="filter-select"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
              >
                {GENRES.map((g) => (
                  <option key={g.value} value={g.value}>
                    {g.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="filter-group">
              <span className="filter-label">Min Players</span>
              <input
                type="number"
                className="filter-input"
                placeholder="0"
                min="0"
                value={minPlayers}
                onChange={(e) => setMinPlayers(e.target.value)}
              />
            </div>
          </div>
        </section>

        {loading && (
          <div className="loading-container">
            <div className="spinner" />
            <p style={{ color: "var(--text-muted)" }}>
              Searching for &quot;{keyword}&quot;...
            </p>
          </div>
        )}

        {!loading && !searched && (
          <div className="hero">
            <h2>Find your next favorite game</h2>
            <p>
              Search by keyword, sort by concurrent players, and filter by genre
            </p>
          </div>
        )}

        {!loading && searched && games.length === 0 && (
          <div className="empty-state">
            <h2>No games found</h2>
            <p>Try a different keyword or adjust your filters.</p>
          </div>
        )}

        {!loading && games.length > 0 && (
          <>
            <div className="results-header">
              <span className="results-count">
                {games.length} game{games.length !== 1 ? "s" : ""} found
              </span>
            </div>
            <div className="game-grid">
              {games.map((game, i) => (
                <GameCard key={`${game.id}-${i}`} game={game} />
              ))}
            </div>

            {nextCursor && (
              <div className="load-more">
                <button
                  className="load-more-btn"
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                >
                  {loadingMore ? "Loading..." : "Load More Games"}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
