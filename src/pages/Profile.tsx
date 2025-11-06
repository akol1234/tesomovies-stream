import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/Navbar";
import MovieCard from "@/components/MovieCard";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { User, Bookmark, Clock, Settings, Shield } from "lucide-react";
import { User as SupabaseUser } from "@supabase/supabase-js";

interface Profile {
  id: string;
  full_name: string;
  avatar_url: string | null;
}

interface UserRole {
  role: string;
}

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

const Profile = () => {
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [bookmarkedMovies, setBookmarkedMovies] = useState<Movie[]>([]);
  const [watchHistory, setWatchHistory] = useState<any[]>([]);
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate("/auth");
        return;
      }
      setUser(session.user);
    };

    checkAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (!session) {
        navigate("/auth");
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  useEffect(() => {
    if (user) {
      fetchProfile();
      fetchBookmarkedMovies();
      fetchWatchHistory();
      checkAdminStatus();
    }
  }, [user]);

  const checkAdminStatus = async () => {
    if (!user) return;
    
    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .maybeSingle();

    setIsAdmin(!!data);
  };

  const fetchProfile = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (error) throw error;
      setProfile(data);
      setFullName(data.full_name);
    } catch (error) {
      console.error("Error fetching profile:", error);
    }
  };

  const fetchBookmarkedMovies = async () => {
    if (!user) return;

    try {
      const { data: bookmarks, error: bookmarksError } = await supabase
        .from("bookmarks")
        .select("movie_id")
        .eq("user_id", user.id);

      if (bookmarksError) throw bookmarksError;

      if (bookmarks && bookmarks.length > 0) {
        const { data: movies, error: moviesError } = await supabase
          .from("movies")
          .select("*")
          .in("id", bookmarks.map(b => b.movie_id));

        if (moviesError) throw moviesError;
        setBookmarkedMovies(movies || []);
      }
    } catch (error) {
      console.error("Error fetching bookmarks:", error);
    }
  };

  const fetchWatchHistory = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from("movie_views")
        .select("*, movies(*)")
        .eq("user_id", user.id)
        .order("viewed_at", { ascending: false });

      if (error) throw error;
      setWatchHistory(data || []);
    } catch (error) {
      console.error("Error fetching watch history:", error);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setLoading(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ full_name: fullName })
        .eq("id", user.id);

      if (error) throw error;

      toast({
        title: "Profile updated",
        description: "Your profile has been updated successfully.",
      });
      
      fetchProfile();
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
    <div className="min-h-screen bg-gradient-to-b from-background via-background to-primary/5">
      <Navbar />
      
      <main className="container mx-auto px-4 py-8">
        <div className="max-w-6xl mx-auto">
          <Card className="p-8 mb-8 bg-card/50 backdrop-blur-sm border-primary/10">
            <div className="flex items-center gap-6">
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center">
                <User className="w-12 h-12 text-white" />
              </div>
              <div className="flex-1">
                <h1 className="text-3xl font-bold mb-2">{profile?.full_name}</h1>
                <p className="text-muted-foreground">{user?.email}</p>
                {isAdmin && (
                  <div className="flex items-center gap-2 mt-2">
                    <Shield className="w-4 h-4 text-primary" />
                    <span className="text-sm text-primary font-medium">Administrator</span>
                  </div>
                )}
              </div>
              {isAdmin && (
                <Button onClick={() => navigate("/admin/dashboard")} size="lg">
                  <Settings className="w-5 h-5 mr-2" />
                  Admin Panel
                </Button>
              )}
            </div>
          </Card>

          <Tabs defaultValue="bookmarks" className="space-y-6">
            <TabsList className="grid w-full grid-cols-3 bg-card/50 backdrop-blur-sm">
              <TabsTrigger value="bookmarks">
                <Bookmark className="w-4 h-4 mr-2" />
                Bookmarks
              </TabsTrigger>
              <TabsTrigger value="history">
                <Clock className="w-4 h-4 mr-2" />
                Watch History
              </TabsTrigger>
              <TabsTrigger value="settings">
                <Settings className="w-4 h-4 mr-2" />
                Settings
              </TabsTrigger>
            </TabsList>

            <TabsContent value="bookmarks">
              {bookmarkedMovies.length === 0 ? (
                <Card className="p-12 text-center bg-card/50 backdrop-blur-sm border-primary/10">
                  <Bookmark className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground">No bookmarked movies yet</p>
                </Card>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                  {bookmarkedMovies.map((movie) => (
                    <MovieCard
                      key={movie.id}
                      movie={movie}
                      isBookmarked={true}
                      onBookmarkChange={fetchBookmarkedMovies}
                    />
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="history">
              {watchHistory.length === 0 ? (
                <Card className="p-12 text-center bg-card/50 backdrop-blur-sm border-primary/10">
                  <Clock className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground">No watch history yet</p>
                </Card>
              ) : (
                <div className="space-y-4">
                  {watchHistory.map((view) => (
                    <Card
                      key={view.id}
                      className="p-4 flex items-center gap-4 cursor-pointer hover:bg-primary/5 transition-colors bg-card/50 backdrop-blur-sm border-primary/10"
                      onClick={() => navigate(`/movie/${view.movie_id}`)}
                    >
                      {view.movies.poster_url ? (
                        <img
                          src={view.movies.poster_url}
                          alt={view.movies.title}
                          className="w-20 h-28 object-cover rounded"
                        />
                      ) : (
                        <div className="w-20 h-28 bg-gradient-to-br from-primary/20 to-accent/20 rounded" />
                      )}
                      <div className="flex-1">
                        <h3 className="font-semibold mb-1">{view.movies.title}</h3>
                        <p className="text-sm text-muted-foreground mb-2">
                          {view.completed ? "Completed" : "In Progress"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Last watched: {new Date(view.viewed_at).toLocaleDateString()}
                        </p>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="settings">
              <Card className="p-6 bg-card/50 backdrop-blur-sm border-primary/10">
                <form onSubmit={handleUpdateProfile} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="fullName">Full Name</Label>
                    <Input
                      id="fullName"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full name"
                    />
                  </div>
                  <Button type="submit" disabled={loading}>
                    {loading ? "Updating..." : "Update Profile"}
                  </Button>
                </form>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  );
};

export default Profile;