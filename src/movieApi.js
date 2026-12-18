
const API_URL = 'https://www.omdbapi.com/';

const STOP_WORDS = new Set([
    'the', 'a', 'an', 'of', 'and',
    'in', 'on', 'to', 'for', 'is',
    'with', 'at', 'by', 'from'
]);

// ==========================================
// 1. DYNAMIC TITLE NORMALIZATION
// ==========================================

function cleanText(text = '') {
    return String(text)
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

export function normalizeTitle(title = '') {
    return cleanText(title).replace(/\s/g, '');
}

// Retained for compatibility with App and SearchBar.
// No hardcoded movie title corrections.
export function correctTitle(title = '') {
    return title.trim().replace(/\s+/g, ' ');
}

function tokenize(text) {
    return cleanText(text)
        .split(' ')
        .filter(Boolean);
}

// ==========================================
// 2. LEVENSHTEIN DISTANCE
// ==========================================

function levenshteinDistance(first, second) {
    const a = Array.from(first);
    const b = Array.from(second);

    let previous = Array.from(
        { length: b.length + 1 },
        (_, index) => index
    );

    for (let i = 1; i <= a.length; i++) {
        const current = [i];

        for (let j = 1; j <= b.length; j++) {
            const cost =
                a[i - 1] === b[j - 1] ? 0 : 1;

            current[j] = Math.min(
                current[j - 1] + 1,
                previous[j] + 1,
                previous[j - 1] + cost
            );
        }

        previous = current;
    }

    return previous[b.length];
}

// Returns similarity between 0 and 1
function textSimilarity(first, second) {
    const a = normalizeTitle(first);
    const b = normalizeTitle(second);

    if (a === b) return 1;
    if (!a || !b) return 0;

    const distance = levenshteinDistance(a, b);

    return Math.max(
        0,
        1 - distance /
        Math.max(
            Array.from(a).length,
            Array.from(b).length
        )
    );
}

// ==========================================
// 3. TOKEN SIMILARITY
// ==========================================

function tokenSimilarity(title, query) {
    const titleWords = tokenize(title);

    const allQueryWords = tokenize(query);

    const importantWords = allQueryWords.filter(
        word => !STOP_WORDS.has(word)
    );

    const queryWords = importantWords.length
        ? importantWords
        : allQueryWords;

    if (!titleWords.length || !queryWords.length) {
        return 0;
    }

    const total = queryWords.reduce(
        (score, queryWord) => {
            let bestMatch = 0;

            for (const titleWord of titleWords) {
                const similarity = textSimilarity(
                    queryWord,
                    titleWord
                );

                bestMatch = Math.max(
                    bestMatch,
                    similarity
                );
            }

            return score +
                (bestMatch >= 0.65 ? bestMatch : 0);
        },
        0
    );

    return total / queryWords.length;
}

// ==========================================
// 4. RELEVANCE SCORING
// ==========================================

function calculateScore(movie, query) {
    const title = normalizeTitle(movie.Title);
    const target = normalizeTitle(query);

    if (!title || !target) return 0;

    // Highest priority: exact normalized match
    if (title === target) return 100;

    const characterScore = textSimilarity(
        movie.Title,
        query
    );

    const wordScore = tokenSimilarity(
        movie.Title,
        query
    );

    let score =
        characterScore * 55 +
        wordScore * 35;

    // Reward partial title matches
    if (title.startsWith(target)) {
        score += 10;
    } else if (title.includes(target)) {
        score += 7;
    }

    return Math.min(score, 99);
}

// ==========================================
// 5. DYNAMIC QUERY GENERATION
// ==========================================

function generateQueries(query, suggestions) {
    const original = correctTitle(query);
    const cleaned = cleanText(original);

    const words = tokenize(original);

    const keywords = words.filter(
        word =>
            word.length >= 3 &&
            !STOP_WORDS.has(word)
    );

    const queries = [
        original,
        cleaned,
    ];

    // Generate phrases from any movie title
    if (words.length >= 3) {
        queries.push(
            words.slice(1).join(' '),
            words.slice(0, -1).join(' '),
            words.slice(-2).join(' '),
            words.slice(0, 2).join(' ')
        );
    }

    // Search distinctive individual keywords
    const sortedKeywords = [...keywords].sort(
        (a, b) => b.length - a.length
    );

    queries.push(...sortedKeywords);

    // Prefix fallback for possible spelling errors
    for (const word of sortedKeywords.slice(0, 2)) {
        if (word.length >= 5) {
            queries.push(
                word.slice(0, -1),
                word.slice(0, -2)
            );
        }
    }

    // Case-insensitive duplicate removal
    const seen = new Set();

    const uniqueQueries = queries.filter(value => {
        const key = value.toLowerCase().trim();

        if (key.length < 3 || seen.has(key)) {
            return false;
        }

        seen.add(key);
        return true;
    });

    return uniqueQueries.slice(
        0,
        suggestions ? 3 : 8
    );
}

// ==========================================
// 6. RESULT RANKING
// ==========================================

function rankResults(movies, query) {
    const uniqueMovies = [
        ...new Map(
            movies
                .filter(movie => movie.imdbID)
                .map(movie => [movie.imdbID, movie])
        ).values()
    ];

    return uniqueMovies
        .map(movie => ({
            ...movie,
            relevanceScore: calculateScore(
                movie,
                query
            )
        }))
        .sort(
            (a, b) =>
                b.relevanceScore - a.relevanceScore
        );
}

// ==========================================
// 7. OMDb API REQUEST HANDLER
// ==========================================

async function requestOMDb(params, signal) {
    const url = new URL(API_URL);

    Object.entries(params).forEach(
        ([key, value]) => {
            if (
                value !== '' &&
                value !== undefined &&
                value !== null
            ) {
                url.searchParams.set(key, value);
            }
        }
    );

    const response = await fetch(
        url.toString(),
        { signal }
    );

    const data = await response.json();

    if (!response.ok && !data.Error) {
        throw new Error(
            `API request failed (${response.status})`
        );
    }

    return data;
}

function isRecoverableError(message = '') {
    return /not found|too many results/i.test(
        message
    );
}

// ==========================================
// 8. PROFESSIONAL SMART SEARCH
// ==========================================

export async function smartSearch(
    query,
    {
        apiKey,
        type = '',
        year = '',
        page = 1,
        signal,
        suggestions = false,
        matchedQuery = '',
    } = {}
) {
    const cleanQuery = correctTitle(query);

    if (!cleanQuery) {
        return {
            Response: 'False',
            Error: 'Please enter a movie title.',
        };
    }

    if (!apiKey) {
        throw new Error('OMDb API key is missing.');
    }

    const baseParams = {
        apikey: apiKey,
        type,
        y: year,
    };

    // ==========================================
    // PAGINATION
    // ==========================================

    if (matchedQuery) {
        const data = await requestOMDb(
            {
                ...baseParams,
                s: matchedQuery,
                page: String(page),
            },
            signal
        );

        if (data.Response === 'True') {
            return {
                ...data,
                Search: rankResults(
                    data.Search || [],
                    cleanQuery
                ),
                matchedQuery,
                exactMatch: false,
            };
        }

        return data;
    }

    // ==========================================
    // PRIMARY SEARCH — MULTIPLE MOVIES
    // ==========================================

    const primaryResult = await requestOMDb(
        {
            ...baseParams,
            s: cleanQuery,
            page: String(page),
        },
        signal
    );

    if (
        primaryResult.Response === 'True' &&
        primaryResult.Search?.length
    ) {
        return {
            ...primaryResult,
            Search: rankResults(
                primaryResult.Search,
                cleanQuery
            ),
            matchedQuery: cleanQuery,
            exactMatch: false,
        };
    }

    // Stop if API key is invalid or limit exceeded
    if (!isRecoverableError(primaryResult.Error)) {
        return primaryResult;
    }

    // ==========================================
    // DYNAMIC FALLBACK SEARCH
    // ==========================================

    const candidates = generateQueries(
        cleanQuery,
        suggestions
    ).filter(
        candidate =>
            candidate.trim().toLowerCase() !==
            cleanQuery.toLowerCase()
    );

    let bestResult = null;
    let bestScore = 0;

    for (const candidate of candidates) {
        if (signal?.aborted) {
            throw new DOMException(
                'Request aborted',
                'AbortError'
            );
        }

        const data = await requestOMDb(
            {
                ...baseParams,
                s: candidate,
                page: String(page),
            },
            signal
        );

        if (
            data.Response === 'True' &&
            data.Search?.length
        ) {
            const ranked = rankResults(
                data.Search,
                cleanQuery
            );

            const topScore = ranked[0]?.relevanceScore || 0;

            const result = {
                ...data,
                Search: ranked,
                matchedQuery: candidate,
                exactMatch: false,
            };

            if (topScore >= 85) {
                return result;
            }

            if (topScore > bestScore) {
                bestScore = topScore;
                bestResult = result;
            }
        } else if (
            !isRecoverableError(data.Error)
        ) {
            return data;
        }
    }

    // Return relevant approximate matches
    if (bestResult && bestScore >= 45) {
        return bestResult;
    }

    // ==========================================
    // EXACT TITLE — LAST RESORT ONLY
    // ==========================================

    if (!suggestions && page === 1) {
        const exact = await requestOMDb(
            {
                ...baseParams,
                t: cleanQuery,
                plot: 'short',
            },
            signal
        );

        if (exact.Response === 'True') {
            return {
                Response: 'True',
                Search: [exact],
                totalResults: '1',
                matchedQuery: cleanQuery,
                exactMatch: true,
            };
        }

        if (!isRecoverableError(exact.Error)) {
            return exact;
        }
    }

    return {
        Response: 'False',
        Error: 'Movie not found!',
    };
}

// ==========================================
// 9. FETCH COMPLETE MOVIE DETAILS
// ==========================================

export async function getMovieDetails(
    imdbID,
    apiKey,
    signal
) {
    if (!apiKey) {
        throw new Error(
            'OMDb API key is missing.'
        );
    }

    if (!imdbID) {
        throw new Error(
            'Invalid movie ID.'
        );
    }

    return requestOMDb(
        {
            apikey: apiKey,
            i: imdbID,
            plot: 'full'
        },
        signal
    );
}
