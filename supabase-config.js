const SUPABASE_URL = 'https://api.benhviencaungang.com';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzk3MTQyNTc5LCJleHAiOjE5NTQ4MjI1Nzl9.d-EBkd1Suj8XakptGCxs6EPGRYEnsxSe0zhjTGwiS5w';

var _supabase = null;

function initSupabaseClient() {
    if (window.supabase && typeof window.supabase.createClient === 'function') {
        _supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    }
}

initSupabaseClient();
