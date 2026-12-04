import { useEffect, useRef, useState } from "react";
import { CheckCheck, Eye, X, UserRound } from "lucide-react";
import { supabase } from "../config/supabase";
import { useAuth } from "../context/AuthContext";

export default function AnnouncementSeen({ post }) {

    const { user, profile } = useAuth();

    const isAdmin = profile?.role === "admin";

    const marker = useRef(null);

    const [views, setViews] = useState([]);
    const [open, setOpen] = useState(false);
    const [error, setError] = useState("");

    async function loadViews() {

        if (!isAdmin) return;

        const { data, error } = await supabase
            .from("announcement_views")
            .select(`
                customer_id,
                seen_at,
                profiles (
                    full_name
                )
            `)
            .eq("announcement_id", post.id)
            .order("seen_at", { ascending: false });

        if (error) {
            setError(error.message);
            return;
        }

        setError("");
        setViews(data || []);
    }

    useEffect(() => {

        if (!user || !profile || !post.id) return;

        if (isAdmin) {

            loadViews();

            return;
        }

        let recorded = false;
        let visible = false;
        let timer;

        async function markSeen() {

            if (recorded || !visible || document.hidden) return;

            recorded = true;

            const { error } = await supabase
                .from("announcement_views")
                .upsert({
                    announcement_id: post.id,
                    customer_id: user.id
                }, {
                    onConflict: "announcement_id,customer_id",
                    ignoreDuplicates: true
                });

            if (error) {
                recorded = false;
                console.error(error.message);
            }
        }

        function schedule() {
            clearTimeout(timer);

            if (visible && !document.hidden) {
                timer = setTimeout(markSeen, 1000);
            }
        }

        const observer = new IntersectionObserver(
            entries => {

                visible = entries.some(entry =>
                    entry.isIntersecting
                );

                schedule();
            },
            { threshold: 1 }
        );

        if (marker.current) {
            observer.observe(marker.current);
        }

        document.addEventListener(
            "visibilitychange", schedule
        );

        return () => {
            clearTimeout(timer);
            observer.disconnect();

            document.removeEventListener(
                "visibilitychange", schedule
            );
        };

    }, [user?.id, profile?.role, post.id]);

    if (!isAdmin) {
        return <div ref={marker}
            style={{height: 2, width: "100%"}} />;
    }

    return (

        <>

            <button
                className="as-seen-button"
                onClick={() => {
                    setOpen(true);
                    loadViews();
                }}>

                <CheckCheck size={18}/>

                {error ? "View status unavailable" :
                    "Seen by " + views.length + " users"}

            </button>

            {open && (

                <div className="as-overlay"
                    onClick={() => setOpen(false)}>

                    <div className="as-modal"
                        onClick={e => e.stopPropagation()}>

                        <div className="as-header">

                            <Eye size={23}/>

                            <h2>Seen By ({views.length})</h2>

                            <button onClick={() => setOpen(false)}>
                                <X size={23}/>
                            </button>

                        </div>

                        {error && <p>{error}</p>}

                        {!error && !views.length && (
                            <p className="as-empty">
                                Nobody has viewed this announcement yet.
                            </p>
                        )}

                        {views.map(view => (

                            <div className="as-user"
                                key={view.customer_id}>

                                <div className="as-avatar">
                                    <UserRound size={22}/>
                                </div>

                                <div className="as-details">

                                    <strong>
                                        {view.profiles?.full_name ||
                                            "Registered User"}
                                    </strong>

                                    <small>
                                        {new Date(view.seen_at)
                                            .toLocaleString("en-IN")}
                                    </small>

                                </div>

                                <CheckCheck size={20}
                                    color="#2196f3"/>

                            </div>

                        ))}

                    </div>

                </div>

            )}

        </>
    );
}

