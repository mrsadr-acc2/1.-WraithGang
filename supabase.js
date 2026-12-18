const SUPABASE_URL = "https://iaakugwaclqqaekiwyxd.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlhYWt1Z3dhY2xxcWFla2l3eXhkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1MTU5NjIsImV4cCI6MjExMzA5MTk2Mn0.D65etzFy9ZWl5sA9YtMvM2DzQczUDxfwHapmak6dJpU";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);