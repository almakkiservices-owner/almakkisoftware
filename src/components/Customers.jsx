import { useEffect, useState } from "react";
import { Users, Search, RefreshCw } from "lucide-react";
import { supabase } from "../config/supabase";
import { useAuth } from "../context/AuthContext";

export default function Customers() {

    const { profile } = useAuth();

    const [users, setUsers] = useState([]);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const isAdmin = profile?.role === "admin";

    async function load() {

        if (!isAdmin) return;

        setLoading(true);
        setError("");

        try {

            const { data, error } = await supabase
                .from("profiles")
                .select("id,full_name,phone,role,created_at")
                .order("created_at", { ascending: false });

            if (error) throw error;

            setUsers(data || []);

        } catch (error) {

            setError(error.message);

        } finally {

            setLoading(false);
        }
    }

    useEffect(() => {

        if (!isAdmin) return;

        load();

        const timer = setInterval(load, 60000);

        return () => clearInterval(timer);

    }, [isAdmin]);

    const filtered = users.filter(user =>
        [user.full_name, user.phone, user.role]
            .some(value =>
                String(value || "")
                    .toLowerCase()
                    .includes(search.toLowerCase())
            )
    );

    if (!isAdmin) return null;

    return (
        <section className="registered-users">

            <div className="ru-heading">

                <div>
                    <h1>Registered Users</h1>
                    <p>Manage all registered application users.</p>
                </div>

                <button onClick={load} disabled={loading}>
                    <RefreshCw size={18}/> Refresh
                </button>

            </div>

            <div className="ru-summary">

                <Users size={35}/>

                <div>
                    <small>Total Registered Users</small>
                    <h1>{users.length}</h1>
                </div>

            </div>

            <div className="ru-search">

                <Search size={20}/>

                <input
                    placeholder="Search name, mobile or role"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                />

            </div>

            {loading && <p>Loading users...</p>}

            {error && (
                <p style={{color:"red"}}>{error}</p>
            )}

            <div className="ru-table-wrap">

                <table className="ru-table">

                    <thead>
                        <tr>
                            <th>Sr. No.</th>
                            <th>Full Name</th>
                            <th>Mobile Number</th>
                            <th>Registration Date</th>
                            <th>Role</th>
                        </tr>
                    </thead>

                    <tbody>

                        {filtered.map((user, index) => (

                            <tr key={user.id}>

                                <td>{index + 1}</td>

                                <td>{user.full_name || "Not provided"}</td>

                                <td>{user.phone || "Not provided"}</td>

                                <td>
                                    {new Date(user.created_at)
                                        .toLocaleString("en-IN")}
                                </td>

                                <td>
                                    <span className={
                                        user.role === "admin"
                                            ? "ru-admin"
                                            : "ru-user"
                                    }>
                                        {user.role === "admin"
                                            ? "Admin" : "User"}
                                    </span>
                                </td>

                            </tr>

                        ))}

                    </tbody>

                </table>

            </div>

            {!loading && !error && !filtered.length && (
                <p>No registered users found.</p>
            )}

        </section>
    );
}
