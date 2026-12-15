// Supabase settings for the web interface.
// The PUBLISHABLE key is meant to be public: Row Level Security (schema.sql) only lets it READ books.
// Never put the secret key here. The secret key belongs only in .env, for load.ps1.
window.BOOKS_CONFIG = {
  supabaseUrl: "https://trmyqwyhydlsagnlsmzj.supabase.co",
  publishableKey: "sb_publishable_xCBhO0HOe1t575A0ZkitDw_bKZVhOS1"
};
