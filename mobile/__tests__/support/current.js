// Per-test state the mocks in ./setup.js read. renderScreen() in ./render.js
// sets it; setup.js resets it after each test.

// The fake Supabase client the screens see. Screens hold on to the module's
// `supabase` export from import time, so the proxy forwards to the current one.
let fake = null;
export const useFake = f => { fake = f; };
export const supabase = new Proxy({}, { get: (_, key) => fake[key] });

// Phone width by default; wide for the iPad's side-by-side layouts
let wide = false;
export const setWide = on => { wide = on; };
export const isWide = () => wide;

// The route's search params, as useLocalSearchParams returns them
let params = {};
export const setParams = p => { params = p; };
export const getParams = () => params;
