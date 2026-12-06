import { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "../config/supabase";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        let version = 0;
        let loadedUserId = null;

        async function loadSession(session) {
            const nextUserId = session?.user?.id || null;

            if (nextUserId && nextUserId === loadedUserId) {
                setUser(session.user);
                return;
            }

            const current = ++version;
            if (!active) return;

            setLoading(true);
            setError("");
            setUser(session?.user || null);
            setProfile(null);
            loadedUserId = null;

            try {
                if (session?.user) {
                    const { data, error } = await supabase
                        .from("profiles")
                        .select("*")
                        .eq("id", session.user.id)
                        .single();

                    if (error) throw error;

                    if (active && current === version) {
                        loadedUserId = session.user.id;
                        setProfile(data);
                    }
                }
            } catch (err) {
                if (active && current === version) {
                    setError(err.message);
                }
            } finally {
                if (active && current === version) {
                    setLoading(false);
                }
            }
        }

        const { data: { subscription } } =
            supabase.auth.onAuthStateChange((event, session) => {
                setTimeout(() => {
                    if (active) loadSession(session);
                }, 0);
            });

        return () => {
            active = false;
            subscription.unsubscribe();
        };
    }, []);

    async function login(email, password) {
        const { error } = await supabase.auth.signInWithPassword({
            email,
            password
        });

        if (error) throw error;
    }

    async function register(name, phone, email, password) {
        const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: {
                    full_name: name,
                    phone: phone
                }
            }
        });

        if (error) throw error;
        return data;
    }

    async function logout() {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
    }

    return (
        <AuthContext.Provider value={{
            user,
            profile,
            loading,
            error,
            login,
            register,
            logout,
            isAdmin: profile?.role === "admin"
        }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}

