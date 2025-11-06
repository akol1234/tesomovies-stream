import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/Navbar";
import MovieCard from "@/components/MovieCard";
import { Skeleton } from "@/components/ui/skeleton";
import { User as SupabaseUser } from "@supabase/supabase-js";
import { cacheUserData, getCachedUserData, clearUserCache } from "@/utils/userCache";

interface Movie {
  id: string;
  title: string;
  description: string | null;
  poster_url: string | null;
  video_url: string;
  genre: string;
  release_date: string | null;
  rating: number;
  views: number;
  is_featured: boolean;
}

const Home = () => {
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [movies, setMovies] = useState<Movie[]>([]);
  const [featuredMovies, setFeaturedMovies] = useState<Movie[]>([]);
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const checkAuth = async () => {
      const cachedData = getCachedUserData();
      
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        clearUserCache();
        navigate("/auth");
        return;
      }
      
      setUser(session.user);
      
      // Use cached bookmarks if available
      if (cachedData?.bookmarks) {
        setBookmarkedIds(new Set(cachedData.bookmarks));
      }
    };

    checkAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (!session) {
        clearUserCache();
        navigate("/auth");
      } else if (session.user) {
        cacheUserData(session.user);
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  useEffect(() => {
    if (user) {
      fetchMovies();
      fetchBookmarks();
    }
  }, [user]);

  const fetchMovies = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("movies")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;

      setMovies(data || []);
      setFeaturedMovies(data?.filter((m) => m.is_featured) || []);
    } catch (error) {
      console.error("Error fetching movies:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchBookmarks = useCallback(async () => {
    if (!user) return;
    
    try {
      const { data, error } = await supabase
        .from("bookmarks")
        .select("movie_id")
        .eq("user_id", user.id);

      if (error) throw error;

      const bookmarkIds = data?.map((b) => b.movie_id) || [];
      setBookmarkedIds(new Set(bookmarkIds));
      
      // Update cache with latest bookmarks
      const cachedData = getCachedUserData();
      if (cachedData) {
        cacheUserData(cachedData.user, bookmarkIds, cachedData.watchProgress);
      }
    } catch (error) {
      console.error("Error fetching bookmarks:", error);
    }
  }, [user]);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
  };

  const filteredMovies = searchQuery
    ? movies.filter(
        (movie) =>
          movie.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          movie.genre.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : movies;

  const genres = Array.from(new Set(movies.map((m) => m.genre)));

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-background to-primary/5">
      <Navbar onSearch={handleSearch} />
      
      <main className="container mx-auto px-4 py-8">
        {/* Featured Section */}
        {!searchQuery && featuredMovies.length > 0 && (
          <section className="mb-12">
            <h2 className="text-3xl font-bold mb-6 bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent">
              Featured Movies
            </h2>
            {loading ? (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="aspect-[2/3] rounded-lg" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                {featuredMovies.map((movie) => (
                  <MovieCard
                    key={movie.id}
                    movie={movie}
                    isBookmarked={bookmarkedIds.has(movie.id)}
                    onBookmarkChange={fetchBookmarks}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* All Movies by Genre */}
        {searchQuery ? (
          <section>
            <h2 className="text-3xl font-bold mb-6">
              Search Results for "{searchQuery}"
            </h2>
            {filteredMovies.length === 0 ? (
              <p className="text-muted-foreground text-center py-12">
                No movies found matching your search.
              </p>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                {filteredMovies.map((movie) => (
                  <MovieCard
                    key={movie.id}
                    movie={movie}
                    isBookmarked={bookmarkedIds.has(movie.id)}
                    onBookmarkChange={fetchBookmarks}
                  />
                ))}
              </div>
            )}
          </section>
        ) : (
          genres.map((genre) => {
            const genreMovies = movies.filter((m) => m.genre === genre);
            return (
              <section key={genre} className="mb-12">
                <h2 className="text-2xl font-bold mb-6 capitalize">{genre}</h2>
                {loading ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                    {[...Array(5)].map((_, i) => (
                      <Skeleton key={i} className="aspect-[2/3] rounded-lg" />
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                    {genreMovies.map((movie) => (
                      <MovieCard
                        key={movie.id}
                        movie={movie}
                        isBookmarked={bookmarkedIds.has(movie.id)}
                        onBookmarkChange={fetchBookmarks}
                      />
                    ))}
                  </div>
                )}
              </section>
            );
          })
        )}

        {!loading && movies.length === 0 && (
          <div className="text-center py-12">
            <p className="text-muted-foreground text-lg">
              No movies available yet. Check back soon!
            </p>
          </div>
        )}
      </main>
    </div>
  );
};

export default Home;