import { useState, memo } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Bookmark, Play, Star, Eye } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { updateCachedBookmarks, getCachedUserData } from "@/utils/userCache";

interface Movie {
  id: string;
  title: string;
  description: string | null;
  poster_url: string | null;
  genre: string;
  rating: number;
  views: number;
  is_featured: boolean;
}

interface MovieCardProps {
  movie: Movie;
  isBookmarked?: boolean;
  onBookmarkChange?: () => void;
}

const MovieCard = ({ movie, isBookmarked = false, onBookmarkChange }: MovieCardProps) => {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleBookmark = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        toast({
          title: "Authentication required",
          description: "Please sign in to bookmark movies.",
          variant: "destructive",
        });
        navigate("/auth");
        return;
      }

      if (isBookmarked) {
        await supabase
          .from("bookmarks")
          .delete()
          .eq("user_id", user.id)
          .eq("movie_id", movie.id);
        
        toast({
          title: "Removed from bookmarks",
          description: `${movie.title} has been removed from your bookmarks.`,
        });
      } else {
        await supabase
          .from("bookmarks")
          .insert({
            user_id: user.id,
            movie_id: movie.id,
          });
        
        toast({
          title: "Added to bookmarks",
          description: `${movie.title} has been added to your bookmarks.`,
        });
      }

      onBookmarkChange?.();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card 
      className="group relative overflow-hidden cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-2xl hover:shadow-primary/20 bg-card/50 backdrop-blur-sm border-primary/10 animate-fade-in"
      onClick={() => navigate(`/movie/${movie.id}`)}
    >
      <div className="aspect-[2/3] relative overflow-hidden">
        {movie.poster_url ? (
          <img
            src={movie.poster_url}
            alt={movie.title}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
            <Play className="w-16 h-16 text-muted-foreground" />
          </div>
        )}
        
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
        
        <div className="absolute top-2 right-2 flex gap-2">
          {movie.is_featured && (
            <Badge className="bg-gradient-to-r from-primary to-secondary text-white border-0">
              Featured
            </Badge>
          )}
        </div>

        <div className="absolute bottom-0 left-0 right-0 p-4 translate-y-full group-hover:translate-y-0 transition-transform duration-300">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-4 text-sm text-white">
              <div className="flex items-center gap-1">
                <Star className="w-4 h-4 fill-secondary text-secondary" />
                <span>{movie.rating.toFixed(1)}</span>
              </div>
              <div className="flex items-center gap-1">
                <Eye className="w-4 h-4" />
                <span>{movie.views}</span>
              </div>
            </div>
          </div>
          
          <div className="flex gap-2">
            <Button
              size="sm"
              className="flex-1"
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/movie/${movie.id}`);
              }}
            >
              <Play className="w-4 h-4 mr-1" />
              Play
            </Button>
            <Button
              size="sm"
              variant={isBookmarked ? "secondary" : "outline"}
              onClick={handleBookmark}
              disabled={loading}
            >
              <Bookmark className={`w-4 h-4 ${isBookmarked ? "fill-current" : ""}`} />
            </Button>
          </div>
        </div>
      </div>

      <div className="p-4">
        <h3 className="font-semibold text-lg mb-1 line-clamp-1">{movie.title}</h3>
        <p className="text-sm text-muted-foreground line-clamp-2">
          {movie.description || "No description available"}
        </p>
        <Badge variant="outline" className="mt-2 border-primary/30">
          {movie.genre}
        </Badge>
      </div>
    </Card>
  );
};

export default memo(MovieCard);