import { useEffect, useState } from "react";
import {
    FileText, Clock, CheckCircle,
    XCircle, RefreshCw, Download
} from "lucide-react";

import { supabase } from "../config/supabase";
import { useAuth } from "../context/AuthContext";
import toast from "react-hot-toast";

export default function MyQuotations() {

    const { user } = useAuth();

    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(null);
    const [error, setError] = useState("");

    async function load() {

        if (!user) return;

        setError("");

        try {

            const { data, error } = await supabase
                .from("quotations")
                .select("*")
                .eq("customer_id", user.id)
                .order("created_at", { ascending: false });

            if (error) throw error;

            setRequests(data || []);

        } catch (error) {

            setError(error.message);

        } finally {

            setLoading(false);
        }
    }

    useEffect(() => {

        if (!user?.id) return;

        load();

        const channel = supabase
            .channel("my-quotations-" + user.id)
            .on("postgres_changes", {
                event: "*",
                schema: "public",
                table: "quotations",
                filter: "customer_id=eq." + user.id
            }, load)
            .subscribe();

        const timer = setInterval(load, 60000);

        return () => {
            clearInterval(timer);
            supabase.removeChannel(channel);
        };

    }, [user?.id]);

    async function respond(id, response) {

        if (busy) return;

        if (!window.confirm(
            response === "accepted"
                ? "Accept this quotation? This does not make a payment."
                : "Reject this quotation?"
        )) return;

        setBusy(id);

        try {

            const { error } = await supabase.rpc(
                "respond_to_quotation",
                {
                    quotation_id: id,
                    response: response
                }
            );

            if (error) throw error;

            toast.success(
                response === "accepted"
                    ? "Quotation accepted"
                    : "Quotation rejected"
            );

            await load();

        } catch (error) {

            toast.error(error.message);

        } finally {

            setBusy(null);
        }
    }

    async function downloadQuotation(path) {

        try {

            const { data, error } = await supabase
                .storage
                .from("quotation-files")
                .download(path);

            if (error) throw error;

            const url = URL.createObjectURL(data);

            const a = document.createElement("a");

            a.href = url;
            a.download = "Al-Makki-Quotation.pdf";

            document.body.appendChild(a);
            a.click();
            a.remove();

            setTimeout(() => URL.revokeObjectURL(url), 1000);

        } catch (error) {

            toast.error(error.message);
        }
    }

    const labels = {
        pending: "Request Submitted",
        reviewing: "Under Review",
        quoted: "Quotation Received",
        accepted: "Accepted",
        rejected: "Rejected",
        completed: "Completed"
    };

    function money(value) {

        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 0
        }).format(Number(value || 0));
    }

    return (

        <section className="mq-page">

            <div className="mq-heading">

                <div>
                    <h1>My Quotations</h1>
                    <p>View your requests and quotation replies.</p>
                </div>

                <button className="mq-refresh" onClick={load}>
                    <RefreshCw size={18}/>
                </button>

            </div>

            {loading && <p>Loading quotations...</p>}

            {error && <p className="mq-error">{error}</p>}

            {!loading && !error && !requests.length && (

                <div className="mq-empty">
                    <FileText size={45}/>
                    <h3>No quotations yet</h3>
                    <p>Submit a request from Customized Umrah.</p>
                </div>

            )}

            <div className="mq-grid">

                {requests.map(q => (

                    <article className="mq-card" key={q.id}>

                        <div className="mq-card-header">

                            <FileText size={24}/>

                            <div>

                                <h3>
                                    {q.quotation_mode === "budget"
                                        ? "Budget Umrah"
                                        : "Customized Umrah"}
                                </h3>

                                <small>
                                    {new Date(q.created_at)
                                        .toLocaleDateString("en-IN")}
                                </small>

                            </div>

                        </div>

                        <span className={"mq-status mq-" + q.status}>
                            {labels[q.status] || q.status}
                        </span>

                        {q.quotation_mode === "budget" ? (

                            <div className="mq-detail">

                                <small>Your Budget</small>

                                <strong>
                                    {money(q.estimated_budget)}
                                </strong>

                            </div>

                        ) : (

                            <div className="mq-details">

                                <div className="mq-detail">
                                    <small>Makkah Hotel</small>
                                    <strong>
                                        {q.makkah_hotel || "Not specified"}
                                    </strong>
                                </div>

                                <div className="mq-detail">
                                    <small>Madinah Hotel</small>
                                    <strong>
                                        {q.madinah_hotel || "Not specified"}
                                    </strong>
                                </div>

                                <div className="mq-detail">
                                    <small>Departure Date</small>
                                    <strong>
                                        {q.departure_date || "-"}
                                    </strong>
                                </div>

                                <div className="mq-detail">
                                    <small>Return Date</small>
                                    <strong>
                                        {q.return_date || "-"}
                                    </strong>
                                </div>

                            </div>

                        )}

                        {["pending", "reviewing"].includes(q.status) && (

                            <div className="mq-waiting">
                                <Clock size={20}/>
                                Your request is under review.
                            </div>

                        )}

                        {q.quotation_amount != null &&

                         ["quoted", "accepted", "rejected", "completed"]
                            .includes(q.status) && (

                            <div className="mq-answer">

                                <small>Quotation Amount</small>

                                <h2>{money(q.quotation_amount)}</h2>

                                <div className="mq-reply">

                                    <strong>Reply from Al Makki</strong>

                                    <p>
                                        {q.admin_reply || "No additional details"}
                                    </p>

                                </div>

                                {q.quotation_file_url && (

                                    <button
                                        className="mq-download"
                                        onClick={() =>
                                            downloadQuotation(
                                                q.quotation_file_url
                                            )
                                        }>

                                        <Download size={18}/>
                                        Download Quotation PDF

                                    </button>

                                )}

                            </div>

                        )}

                        

                        

                    </article>

                ))}

            </div>

        </section>
    );
}


