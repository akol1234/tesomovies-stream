import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Play, Bookmark, Download, Star, Eye, ArrowLeft } from "lucide-react";
import { User as SupabaseUser } from "@supabase/supabase-js";
import { updateCachedWatchProgress, getCachedUserData } from "@/utils/userCache";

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

const MovieDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement>(null);
  
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [movie, setMovie] = useState<Movie | null>(null);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [watchDuration, setWatchDuration] = useState(0);
  const [videoError, setVideoError] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (id) {
      fetchMovie();
      checkBookmark();
      fetchWatchProgress();
    }
  }, [id, user]);

  const fetchMovie = async () => {
    try {
      const { data, error } = await supabase
        .from("movies")
        .select("*")
        .eq("id", id)
        .single();

      if (error) throw error;
      setMovie(data);
    } catch (error) {
      console.error("Error fetching movie:", error);
      toast({
        title: "Error",
        description: "Failed to load movie details",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const checkBookmark = async () => {
    if (!user || !id) return;

    try {
      const { data, error } = await supabase
        .from("bookmarks")
        .select("id")
        .eq("user_id", user.id)
        .eq("movie_id", id)
        .maybeSingle();

      if (error) throw error;
      setIsBookmarked(!!data);
    } catch (error) {
      console.error("Error checking bookmark:", error);
    }
  };

  const fetchWatchProgress = async () => {
    if (!user || !id) return;

    // Check cache first
    const cachedData = getCachedUserData();
    if (cachedData?.watchProgress?.[id]) {
      setWatchDuration(cachedData.watchProgress[id]);
    }

    try {
      const { data, error } = await supabase
        .from("movie_views")
        .select("watch_duration")
        .eq("user_id", user.id)
        .eq("movie_id", id)
        .maybeSingle();

      if (error) throw error;
      if (data) {
        setWatchDuration(data.watch_duration);
        updateCachedWatchProgress(id, data.watch_duration);
      }
    } catch (error) {
      console.error("Error fetching watch progress:", error);
    }
  };

  const handleBookmark = async () => {
    if (!user) {
      toast({
        title: "Authentication required",
        description: "Please sign in to bookmark movies.",
        variant: "destructive",
      });
      navigate("/auth");
      return;
    }

    try {
      if (isBookmarked) {
        await supabase
          .from("bookmarks")
          .delete()
          .eq("user_id", user.id)
          .eq("movie_id", id);
        
        toast({
          title: "Removed from bookmarks",
        });
      } else {
        await supabase
          .from("bookmarks")
          .insert({
            user_id: user.id,
            movie_id: id,
          });
        
        toast({
          title: "Added to bookmarks",
        });
      }
      
      setIsBookmarked(!isBookmarked);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handlePlay = () => {
    if (!user) {
      toast({
        title: "Authentication required",
        description: "Please sign in to watch movies.",
        variant: "destructive",
      });
      navigate("/auth");
      return;
    }
    
    setIsPlaying(true);
    if (videoRef.current && watchDuration > 0) {
      videoRef.current.currentTime = watchDuration;
    }
  };

  const handleTimeUpdate = async () => {
    if (!videoRef.current || !user || !id) return;

    const currentTime = Math.floor(videoRef.current.currentTime);
    const duration = videoRef.current.duration;
    const isCompleted = currentTime / duration > 0.9;

    // Update cache immediately for better UX
    updateCachedWatchProgress(id, currentTime);

    try {
      await supabase
        .from("movie_views")
        .upsert({
          user_id: user.id,
          movie_id: id,
          watch_duration: currentTime,
          completed: isCompleted,
        }, {
          onConflict: "user_id,movie_id",
        });
    } catch (error) {
      console.error("Error updating watch progress:", error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-background via-background to-primary/5">
        <Navbar />
        <div className="container mx-auto px-4 py-8">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-muted rounded w-1/4" />
            <div className="aspect-video bg-muted rounded" />
            <div className="h-4 bg-muted rounded w-3/4" />
          </div>
        </div>
      </div>
    );
  }

  if (!movie) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-background via-background to-primary/5">
        <Navbar />
        <div className="container mx-auto px-4 py-8 text-center">
          <p className="text-muted-foreground">Movie not found</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-background to-primary/5">
      <Navbar />
      
      <main className="container mx-auto px-4 py-8">
        <Button
          variant="ghost"
          onClick={() => navigate("/")}
          className="mb-6"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Home
        </Button>

        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <Card className="overflow-hidden bg-card/50 backdrop-blur-sm border-primary/10">
              {isPlaying ? (
                videoError ? (
                  <div className="w-full aspect-video bg-card flex items-center justify-center">
                    <div className="text-center space-y-4">
                      <p className="text-destructive text-lg">Failed to load video</p>
                      <p className="text-muted-foreground text-sm">The video URL may be invalid or unavailable</p>
                      <Button onClick={() => { setIsPlaying(false); setVideoError(false); }}>
                        Go Back
                      </Button>
                    </div>
                  </div>
                ) : (
                  <video
                    ref={videoRef}
                    src={movie.video_url}
                    controls
                    autoPlay
                    className="w-full aspect-video"
                    onTimeUpdate={handleTimeUpdate}
                    onError={() => {
                      console.error("Video failed to load:", movie.video_url);
                      setVideoError(true);
                      toast({
                        title: "Video Error",
                        description: "Failed to load the video. Please check the video URL.",
                        variant: "destructive",
                      });
                    }}
                    onLoadStart={() => console.log("Video loading started")}
                    onCanPlay={() => console.log("Video can play")}
                  />
                )
              ) : (
                <div className="relative aspect-video group cursor-pointer" onClick={handlePlay}>
                  {movie.poster_url ? (
                    <img
                      src={movie.poster_url}
                      alt={movie.title}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-primary/20 to-accent/20" />
                  )}
                  <div className="absolute inset-0 bg-black/50 flex items-center justify-center group-hover:bg-black/60 transition-colors">
                    <Button size="lg" className="scale-110">
                      <Play className="w-6 h-6 mr-2" />
                      Watch Now
                    </Button>
                  </div>
                </div>
              )}
            </Card>

            <div className="mt-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h1 className="text-4xl font-bold mb-2">{movie.title}</h1>
                  <div className="flex items-center gap-4 text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Star className="w-5 h-5 fill-secondary text-secondary" />
                      <span className="text-lg">{movie.rating.toFixed(1)}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Eye className="w-5 h-5" />
                      <span>{movie.views} views</span>
                    </div>
                    <Badge className="bg-primary/20 text-primary border-primary/30">
                      {movie.genre}
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <Button onClick={handlePlay} size="lg" className="flex-1">
                  <Play className="w-5 h-5 mr-2" />
                  {watchDuration > 0 ? "Continue Watching" : "Watch Now"}
                </Button>
                <Button
                  onClick={handleBookmark}
                  variant={isBookmarked ? "secondary" : "outline"}
                  size="lg"
                >
                  <Bookmark className={`w-5 h-5 ${isBookmarked ? "fill-current" : ""}`} />
                </Button>
              </div>

              <Card className="p-6 bg-card/50 backdrop-blur-sm border-primary/10">
                <h2 className="text-xl font-semibold mb-3">Description</h2>
                <p className="text-muted-foreground leading-relaxed">
                  {movie.description || "No description available for this movie."}
                </p>
              </Card>

              {movie.release_date && (
                <Card className="p-6 bg-card/50 backdrop-blur-sm border-primary/10">
                  <h3 className="font-semibold mb-2">Release Date</h3>
                  <p className="text-muted-foreground">
                    {new Date(movie.release_date).toLocaleDateString()}
                  </p>
                </Card>
              )}
            </div>
          </div>

          <div className="space-y-6">
            <Card className="p-6 bg-card/50 backdrop-blur-sm border-primary/10">
              <h3 className="text-xl font-semibold mb-4">Movie Info</h3>
              <div className="space-y-3">
                <div>
                  <p className="text-sm text-muted-foreground">Genre</p>
                  <p className="font-medium">{movie.genre}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Rating</p>
                  <p className="font-medium">{movie.rating.toFixed(1)} / 10</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Views</p>
                  <p className="font-medium">{movie.views}</p>
                </div>
                {movie.is_featured && (
                  <Badge className="bg-gradient-to-r from-primary to-secondary text-white border-0">
                    Featured Movie
                  </Badge>
                )}
              </div>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
};

export default MovieDetail;