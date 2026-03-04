const ROBLOX_SEARCH_URL = "https://games.roblox.com/v1/games/list";
const ROBLOX_GAME_SEARCH_URL = "https://www.roblox.com/games/list-json";
const ROBLOX_THUMBNAIL_URL = "https://thumbnails.roblox.com/v1/games/icons";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const keyword = searchParams.get("keyword") || "";
  const sortOrder = searchParams.get("sortOrder") || "desc";
  const sortField = searchParams.get("sortField") || "playerCount";
  const limit = parseInt(searchParams.get("limit") || "50", 10);
  const cursor = searchParams.get("cursor") || "";
  const genre = searchParams.get("genre") || "";

  if (!keyword.trim()) {
    return Response.json({ games: [], nextCursor: null });
  }

  try {
    // Use the Roblox games search API
    const searchUrl = new URL("https://games.roblox.com/v1/games/list");
    searchUrl.searchParams.set("model.keyword", keyword);
    searchUrl.searchParams.set("model.startRows", cursor || "0");
    searchUrl.searchParams.set("model.maxRows", String(limit));

    if (genre) {
      searchUrl.searchParams.set("model.genre", genre);
    }

    // Sort token mapping for Roblox API sort orders
    const sortTokenMap = {
      playerCount: "2", // by popular (concurrent players)
      updated: "6",     // recently updated
      created: "12",    // newest
      rating: "5",      // top rated
    };
    searchUrl.searchParams.set(
      "model.sortToken",
      sortTokenMap[sortField] || "2"
    );

    const searchRes = await fetch(searchUrl.toString(), {
      headers: {
        Accept: "application/json",
      },
      next: { revalidate: 30 },
    });

    if (!searchRes.ok) {
      // Fallback: use the catalog search API
      return await fallbackSearch(keyword, limit, cursor, genre, sortField, sortOrder);
    }

    const data = await searchRes.json();
    const games = (data.games || []).map((g) => ({
      id: g.placeId || g.universeId,
      universeId: g.universeId,
      name: g.name || "Unknown",
      description: g.gameDescription || "",
      playerCount: g.playerCount || 0,
      likeCount: g.totalUpVotes || 0,
      dislikeCount: g.totalDownVotes || 0,
      visitCount: g.visitedCount || 0,
      creatorName: g.creatorName || "Unknown",
      creatorType: g.creatorType || "User",
      imageToken: g.imageToken || null,
      placeId: g.placeId,
      price: g.price || 0,
      analyticsIdentifier: g.analyticsIdentifier || null,
      isSponsored: g.isSponsored || false,
      nativeAdData: g.nativeAdData || null,
    }));

    // Client-side filter: ensure keyword appears in title
    const filtered = games.filter((g) =>
      g.name.toLowerCase().includes(keyword.toLowerCase())
    );

    // Sort by the requested field
    filtered.sort((a, b) => {
      const aVal = a[sortField] || 0;
      const bVal = b[sortField] || 0;
      return sortOrder === "desc" ? bVal - aVal : aVal - bVal;
    });

    // Fetch thumbnails for the games
    const universeIds = filtered
      .map((g) => g.universeId)
      .filter(Boolean)
      .slice(0, 50);

    let thumbnailMap = {};
    if (universeIds.length > 0) {
      try {
        const thumbUrl = new URL(ROBLOX_THUMBNAIL_URL);
        thumbUrl.searchParams.set("universeIds", universeIds.join(","));
        thumbUrl.searchParams.set("returnPolicy", "PlaceHolder");
        thumbUrl.searchParams.set("size", "256x256");
        thumbUrl.searchParams.set("format", "Png");
        thumbUrl.searchParams.set("isCircular", "false");

        const thumbRes = await fetch(thumbUrl.toString(), {
          next: { revalidate: 300 },
        });

        if (thumbRes.ok) {
          const thumbData = await thumbRes.json();
          for (const t of thumbData.data || []) {
            thumbnailMap[t.targetId] = t.imageUrl;
          }
        }
      } catch {
        // Thumbnails are non-critical
      }
    }

    const enriched = filtered.map((g) => ({
      ...g,
      thumbnail: thumbnailMap[g.universeId] || null,
    }));

    const nextStart = parseInt(cursor || "0", 10) + limit;
    const nextCursor =
      data.games && data.games.length >= limit ? String(nextStart) : null;

    return Response.json({ games: enriched, nextCursor });
  } catch (error) {
    console.error("Roblox API error:", error);
    return Response.json(
      { error: "Failed to search games", games: [], nextCursor: null },
      { status: 502 }
    );
  }
}

async function fallbackSearch(keyword, limit, cursor, genre, sortField, sortOrder) {
  try {
    const url = new URL("https://games.roblox.com/v1/games/list");
    url.searchParams.set("model.keyword", keyword);
    url.searchParams.set("model.startRows", cursor || "0");
    url.searchParams.set("model.maxRows", String(limit));

    const res = await fetch(url.toString(), {
      headers: { Accept: "application/json" },
    });

    if (!res.ok) {
      return Response.json({ games: [], nextCursor: null });
    }

    const data = await res.json();
    const games = (data.games || []).map((g) => ({
      id: g.placeId || g.universeId,
      universeId: g.universeId,
      name: g.name || "Unknown",
      description: g.gameDescription || "",
      playerCount: g.playerCount || 0,
      likeCount: g.totalUpVotes || 0,
      dislikeCount: g.totalDownVotes || 0,
      visitCount: g.visitedCount || 0,
      creatorName: g.creatorName || "Unknown",
      creatorType: g.creatorType || "User",
      placeId: g.placeId,
      thumbnail: null,
    }));

    const filtered = games.filter((g) =>
      g.name.toLowerCase().includes(keyword.toLowerCase())
    );

    filtered.sort((a, b) => {
      const aVal = a[sortField] || 0;
      const bVal = b[sortField] || 0;
      return sortOrder === "desc" ? bVal - aVal : aVal - bVal;
    });

    return Response.json({ games: filtered, nextCursor: null });
  } catch {
    return Response.json({ games: [], nextCursor: null });
  }
}
