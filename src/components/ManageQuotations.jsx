import { useEffect, useState } from "react";
import {
    FileText, Search, X, Send, RefreshCw
} from "lucide-react";
import { supabase } from "../config/supabase";
import { useAuth } from "../context/AuthContext";
import toast from "react-hot-toast";

const statuses = [
    "pending",
    "reviewing",
    "quoted",
    "accepted",
    "rejected",
    "completed"
];

export default function ManageQuotations() {

    const { profile } = useAuth();

    const [requests, setRequests] = useState([]);
    const [selected, setSelected] = useState(null);
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState("all");
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const [amount, setAmount] = useState("");
    const [reply, setReply] = useState("");
    const [status, setStatus] = useState("pending");

    const isAdmin = profile?.role === "admin";

    async function load() {

        if (!isAdmin) return;

        try {

            const { data, error } = await supabase
                .from("quotations")
                .select("*")
                .order("created_at", { ascending: false });

            if (error) throw error;

            setRequests(data || []);
            setError("");

        } catch (error) {

            setError(error.message);

        } finally {

            setLoading(false);
        }
    }

    useEffect(() => {

        if (!isAdmin) return;

        load();

        const channel = supabase
            .channel("admin-quotation-requests")
            .on("postgres_changes", {
                event: "*",
                schema: "public",
                table: "quotations"
            }, load)
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };

    }, [isAdmin]);

    function openRequest(item) {

        setSelected(item);
        setAmount(item.quotation_amount ?? "");
        setReply(item.admin_reply || "");
        setStatus(item.status || "pending");
    }

    function money(value) {

        if (value === null || value === undefined || value === "") {
            return "Not specified";
        }

        return "₹" + Number(value).toLocaleString("en-IN");
    }

    async function save(sendQuotation = false) {

        if (!selected || busy || !isAdmin) return;

        const nextStatus = sendQuotation ? "quoted" : status;

        if (nextStatus === "quoted" &&
            (!amount || !Number.isFinite(Number(amount)) ||
            Number(amount) <= 0)) {

            return toast.error("Enter a valid quotation amount");
        }

        if (nextStatus === "quoted" && !reply.trim()) {
            return toast.error("Enter quotation details");
        }

        if (amount !== "" &&
            (!Number.isFinite(Number(amount)) || Number(amount) < 0)) {
            return toast.error("Invalid quotation amount");
        }

        setBusy(true);

        try {

            const { data, error } = await supabase
                .from("quotations")
                .update({
                    quotation_amount:
                        amount === "" ? null : Number(amount),
                    admin_reply: reply.trim(),
                    status: nextStatus
                })
                .eq("id", selected.id)
                .select("id")
                .single();

            if (error) throw error;

            if (!data) throw new Error("Quotation was not updated");

            toast.success(
                sendQuotation
                    ? "Quotation sent to customer"
                    : "Quotation updated"
            );

            setSelected(null);
            await load();

        } catch (error) {

            toast.error(error.message);

        } finally {

            setBusy(false);
        }
    }

    const filtered = requests.filter(item => {

        const matchesStatus =
            filter === "all" || item.status === filter;

        const matchesSearch = [
            item.full_name,
            item.phone,
            item.city
        ].some(value =>
            String(value || "")
                .toLowerCase()
                .includes(search.toLowerCase())
        );

        return matchesStatus && matchesSearch;
    });

    function detail(label, value) {
        return (
            <div className="aq-detail">
                <small>{label}</small>
                <strong>{value ?? "Not specified"}</strong>
            </div>
        );
    }

    if (!isAdmin) return null;

    return (
        <section className="aq-page">

            <div className="aq-heading">

                <div>
                    <h1>Manage Quotations</h1>
                    <p>View and respond to customer requests.</p>
                </div>

                <button className="aq-secondary" onClick={load}>
                    <RefreshCw size={18}/> Refresh
                </button>

            </div>

            <div className="aq-stats">

                {[
                    ["Total Requests", requests.length],
                    ["Pending", requests.filter(
                        q => q.status === "pending"
                    ).length],
                    ["Quoted", requests.filter(
                        q => q.status === "quoted"
                    ).length],
                    ["Accepted", requests.filter(
                        q => q.status === "accepted"
                    ).length]
                ].map(([label, count]) => (

                    <div key={label}>
                        <small>{label}</small>
                        <h2>{count}</h2>
                    </div>

                ))}

            </div>

            <div className="aq-toolbar">

                <div className="aq-search">
                    <Search size={19}/>
                    <input
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        placeholder="Search name, mobile or city"
                    />
                </div>

                <select value={filter}
                    onChange={e => setFilter(e.target.value)}>

                    <option value="all">All Requests</option>

                    {statuses.map(item => (
                        <option key={item} value={item}>
                            {item}
                        </option>
                    ))}

                </select>

            </div>

            {loading && <p>Loading quotations...</p>}

            {error && (
                <p className="aq-error">{error}</p>
            )}

            <div className="aq-grid">

                {filtered.map(item => (

                    <article className="aq-card" key={item.id}>

                        <div className="aq-card-top">

                            <FileText size={25}/>

                            <span className={
                                "aq-status aq-" + item.status
                            }>
                                {item.status}
                            </span>

                        </div>

                        <h2>{item.full_name}</h2>

                        <p>{item.phone}</p>

                        <strong>
                            {item.quotation_mode === "budget"
                                ? "Budget-Based Umrah"
                                : "Customized Umrah"}
                        </strong>

                        {item.quotation_mode === "budget" ? (

                            <h2 className="aq-price">
                                {money(item.estimated_budget)}
                            </h2>

                        ) : (

                            <div>
                                <p>Makkah: {item.makkah_hotel}</p>
                                <p>Madinah: {item.madinah_hotel}</p>
                                <p>Departure: {item.departure_date}</p>
                            </div>

                        )}

                        <small>
                            {new Date(item.created_at)
                                .toLocaleString("en-IN")}
                        </small>

                        <button className="aq-primary"
                            onClick={() => openRequest(item)}>

                            View & Prepare Quotation

                        </button>

                    </article>

                ))}

            </div>

            {!loading && !error && !filtered.length && (
                <div className="aq-empty">
                    <FileText size={45}/>
                    <h3>No quotation requests found</h3>
                </div>
            )}

            {selected && (

                <div className="aq-overlay">

                    <div className="aq-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Quotation details">

                        <div className="aq-heading">

                            <h2>Customer Quotation</h2>

                            <button className="aq-secondary"
                                disabled={busy}
                                onClick={() => setSelected(null)}>
                                <X size={23}/>
                            </button>

                        </div>

                        <h3>Personal Details</h3>

                        <div className="aq-details">

                            {detail("Full Name", selected.full_name)}
                            {detail("WhatsApp Number", selected.phone)}
                            {detail("Nationality", selected.nationality)}
                            {detail("City", selected.city)}
                            {detail("Address", selected.address)}

                        </div>

                        <h3>Travel Requirements</h3>

                        <div className="aq-details">

                            {detail("Quotation Type",
                                selected.quotation_mode === "budget"
                                    ? "Budget-Based Umrah"
                                    : "Customized Umrah"
                            )}

                            {selected.quotation_mode === "budget" ? (

                                detail("Customer Budget",
                                    money(selected.estimated_budget))

                            ) : (

                                <>
                                    {detail("Makkah Hotel",
                                        selected.makkah_hotel)}

                                    {detail("Madinah Hotel",
                                        selected.madinah_hotel)}

                                    {detail("Departure Airport",
                                        selected.departure_city)}

                                    {detail("Departure Date",
                                        selected.departure_date)}

                                    {detail("Return Date",
                                        selected.return_date)}

                                    {detail("Flights",
                                        selected.flight_required
                                            ? "Included"
                                            : "Not Required")}

                                    {detail("Food",
                                        selected.meals_required
                                            ? "Included"
                                            : "Not Required")}

                                    {detail("Additional Requirements",
                                        selected.additional_requirements)}
                                </>

                            )}

                        </div>

                        <h3>Prepare Your Quotation</h3>

                        <label>Quotation Amount (INR)</label>

                        <input
                            type="number"
                            min="0"
                            value={amount}
                            onChange={e => setAmount(e.target.value)}
                            placeholder="Enter your final price"
                        />

                        <label>Quotation Details / Admin Reply</label>

                        <textarea
                            rows={7}
                            value={reply}
                            onChange={e => setReply(e.target.value)}
                            placeholder="Write hotel details, flights, inclusions, payment terms and other information"
                        />

                        <label>Quotation Status</label>

                        <select value={status}
                            onChange={e => setStatus(e.target.value)}>

                            {statuses.map(item => (
                                <option key={item} value={item}>
                                    {item}
                                </option>
                            ))}

                        </select>

                        <button className="aq-primary"
                            disabled={busy}
                            onClick={() => save(true)}>

                            <Send size={18}/>
                            {busy ? "Saving..." : "Send Quotation"}

                        </button>

                        <button className="aq-secondary"
                            disabled={busy}
                            onClick={() => save(false)}>

                            Save Changes

                        </button>

                    </div>

                </div>

            )}

        </section>
    );
}
