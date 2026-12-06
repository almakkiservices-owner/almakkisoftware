import { useEffect, useRef, useState } from "react";
import {
    Send, Search, UserRound,
    ArrowLeft, MessageCircle
} from "lucide-react";

import { supabase } from "../config/supabase";
import { useAuth } from "../context/AuthContext";
import toast from "react-hot-toast";

export default function PrivateChat() {

    const { user, profile } = useAuth();
    const isAdmin = profile?.role === "admin";

    const [users, setUsers] = useState([]);
    const [selected, setSelected] = useState(null);
    const [messages, setMessages] = useState([]);
    const [search, setSearch] = useState("");
    const [text, setText] = useState("");
    const [busy, setBusy] = useState(false);

    const bottomRef = useRef(null);

    const customerId = isAdmin
        ? selected?.id
        : user?.id;

    async function loadUsers() {

        if (!isAdmin) return;

        const { data, error } = await supabase
            .from("profiles")
            .select("id,full_name,phone")
            .eq("role", "customer")
            .order("full_name");

        if (error) {
            toast.error(error.message);
            return;
        }

        setUsers(data || []);
    }

    useEffect(() => {

        loadUsers();

    }, [isAdmin]);

    useEffect(() => {

        setMessages([]);
        setText("");

        if (!customerId) return;

        let active = true;

        async function loadMessages() {

            const { data, error } = await supabase
                .from("messages")
                .select("*")
                .eq("customer_id", customerId)
                .order("created_at", { ascending: false })
                .limit(30);

            if (!active) return;

            if (error) {
                toast.error(error.message);
                return;
            }

            setMessages([...(data || [])].reverse());
        }

        loadMessages();

        const channel = supabase
            .channel("private-chat-" + customerId)
            .on("postgres_changes", {
                event: "INSERT",
                schema: "public",
                table: "messages",
                filter: "customer_id=eq." + customerId
            }, payload => {
        if (!active) return;

        setMessages(old => {
            if (old.some(item => item.id === payload.new.id)) {
                return old;
            }

            return [...old, payload.new].slice(-30);
        });
    })
            .subscribe();

        const timer = setInterval(() => {
        if (!document.hidden) loadMessages();
    }, 180000);

        return () => {
            active = false;
            clearInterval(timer);
            supabase.removeChannel(channel);
        };

    }, [customerId]);

    useEffect(() => {

        bottomRef.current?.scrollIntoView({
            behavior: "auto",
            block: "end"
        });

    }, [messages]);

    async function sendMessage(e) {

        e.preventDefault();

        const message = text.trim();

        if (!message || !customerId || busy) return;

        setBusy(true);

        try {

            const { data, error } = await supabase
                .from("messages")
                .insert({
                    customer_id: customerId,
                    sender_id: user.id,
                    message: message
                })
                .select()
                .single();

            if (error) throw error;

            setMessages(old =>
                old.some(item => item.id === data.id)
                    ? old
                    : [...old, data]
            );

            setText("");

        } catch (error) {

            toast.error(error.message);

        } finally {

            setBusy(false);
        }
    }

    const filtered = users.filter(item =>
        [item.full_name, item.phone].some(value =>
            String(value || "")
                .toLowerCase()
                .includes(search.toLowerCase())
        )
    );

    return (

        <section className={
            "pc-layout " +
            (isAdmin ? "pc-admin" : "pc-customer") +
            (selected ? " pc-selected" : "")
        }>

            {isAdmin && (

                <aside className="pc-users">

                    <div className="pc-list-heading">
                        <h2>All Users</h2>
                        <button onClick={loadUsers}>Refresh</button>
                    </div>

                    <div className="pc-search">

                        <Search size={18}/>

                        <input
                            placeholder="Search users"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                        />

                    </div>

                    {filtered.map(item => (

                        <button
                            key={item.id}
                            className={
                                "pc-user " +
                                (selected?.id === item.id
                                    ? "pc-active" : "")
                            }
                            onClick={() => setSelected(item)}>

                            <div className="pc-avatar">
                                <UserRound size={23}/>
                            </div>

                            <div>

                                <strong>
                                    {item.full_name || "User"}
                                </strong>

                                <small>{item.phone}</small>

                            </div>

                        </button>

                    ))}

                </aside>

            )}

            <main className="pc-conversation">

                {!customerId ? (

                    <div className="pc-empty">

                        <MessageCircle size={55}/>

                        <h2>Select a user</h2>

                        <p>Open a private conversation.</p>

                    </div>

                ) : (

                    <>

                        <header className="pc-header">

                            {isAdmin && (

                                <button
                                    className="pc-back"
                                    disabled={busy}
                                    onClick={() => setSelected(null)}>

                                    <ArrowLeft size={22}/>

                                </button>

                            )}

                            <div className="pc-avatar">
                                <UserRound size={23}/>
                            </div>

                            <div>

                                <strong>
                                    {isAdmin
                                        ? selected?.full_name
                                        : "Al Makki Admin"}
                                </strong>

                                <small>Private Conversation</small>

                            </div>

                        </header>

                        <div className="pc-messages">

                            {!messages.length && (

                                <p className="pc-start">
                                    Start your conversation.
                                </p>

                            )}

                            {messages.map(item => (

                                <div
                                    key={item.id}
                                    className={
                                        "pc-bubble " +
                                        (item.sender_id === user.id
                                            ? "pc-sent"
                                            : "pc-received")
                                    }>

                                    <p>{item.message}</p>

                                    <small>
                                        {new Date(item.created_at)
                                            .toLocaleString("en-IN", {
                                                day: "numeric",
                                                month: "short",
                                                hour: "numeric",
                                                minute: "2-digit"
                                            })}
                                    </small>

                                </div>

                            ))}

                            <div ref={bottomRef}/>

                        </div>

                        <form
                            className="pc-composer"
                            onSubmit={sendMessage}>

                            <input
                                placeholder="Type a message..."
                                value={text}
                                maxLength={4000}
                                onChange={e => setText(e.target.value)}
                            />

                            <button
                                type="submit"
                                disabled={busy || !text.trim()}>

                                <Send size={21}/>

                            </button>

                        </form>

                    </>

                )}

            </main>

        </section>
    );
}



