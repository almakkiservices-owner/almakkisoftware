import { useEffect, useState } from "react";
import {
    Plane, Hotel, CalendarDays, CheckCircle,
    X, ArrowRight, RefreshCw
} from "lucide-react";
import { supabase } from "../config/supabase";

export default function UmrahPackages({ onNavigate }) {

    const [packages, setPackages] = useState([]);
    const [selected, setSelected] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    async function load() {
        setLoading(true);
        setError("");

        try {
            const { data, error } = await supabase
                .from("packages")
                .select("*")
                .eq("is_active", true)
                .order("price", { ascending: true });

            if (error) throw error;

            setPackages(data || []);

        } catch (error) {
            setError(error.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        load();

        const channel = supabase
            .channel("customer-packages")
            .on("postgres_changes", {
                event: "*",
                schema: "public",
                table: "packages"
            }, load)
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, []);

    function price(value) {
        if (value === null || value === undefined) {
            return "Contact for price";
        }

        return "₹" + Number(value).toLocaleString("en-IN");
    }

    return (
        <section className="umrah-page">

            <header className="umrah-hero">
                <small>AL MAKKI PRODUCTS & SERVICES</small>
                <h1>Umrah Packages</h1>
                <p>Your spiritual journey begins here.</p>
            </header>

            {loading && <p>Loading packages...</p>}

            {error && (
                <div className="umrah-error">
                    <p>{error}</p>
                    <button onClick={load}>
                        <RefreshCw size={16}/> Retry
                    </button>
                </div>
            )}

            <div className="umrah-grid">

                {packages.map((pkg, i) => (
                    <article className="umrah-card" key={pkg.id}>

                        <div className={"umrah-card-top tier-" + (i % 4)}>
                            <Plane size={30}/>
                            <h2>{pkg.name}</h2>
                        </div>

                        <div className="umrah-card-body">

                            <small>Approximate package price</small>

                            <h2 className="umrah-price">
                                {price(pkg.price)}
                                {pkg.price != null && <small> +/-</small>}
                            </h2>

                            {pkg.duration && (
                                <p>
                                    <CalendarDays size={18}/>
                                    {pkg.duration}
                                </p>
                            )}

                            {pkg.makkah_hotel && (
                                <p>
                                    <Hotel size={18}/>
                                    Makkah: {pkg.makkah_hotel}
                                </p>
                            )}

                            {pkg.madinah_hotel && (
                                <p>
                                    <Hotel size={18}/>
                                    Madinah: {pkg.madinah_hotel}
                                </p>
                            )}

                            {(pkg.inclusions || []).map((item, n) => (
                                <p key={n}>
                                    <CheckCircle size={17}/>
                                    {item}
                                </p>
                            ))}

                            <button
                                className="umrah-primary"
                                onClick={() => setSelected(pkg)}>
                                View Package
                                <ArrowRight size={17}/>
                            </button>

                        </div>
                    </article>
                ))}

            </div>

            {!loading && !error && !packages.length && (
                <p>No packages available currently.</p>
            )}

            <div className="umrah-custom">

                <div>
                    <h2>Customized Umrah</h2>
                    <p>
                        Choose your own hotels, dates,
                        room type and travel requirements.
                    </p>
                </div>

                <button
                    className="umrah-primary"
                    onClick={() => onNavigate("Customized Umrah")}>
                    Request Quotation
                    <ArrowRight size={18}/>
                </button>

            </div>

            {selected && (
                <div className="umrah-modal-overlay"
                    onClick={() => setSelected(null)}>

                    <div className="umrah-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Package details"
                        onClick={e => e.stopPropagation()}>

                        <button className="umrah-close"
                            aria-label="Close"
                            onClick={() => setSelected(null)}>
                            <X size={24}/>
                        </button>

                        <Plane size={35}/>

                        <h1>{selected.name}</h1>

                        <h2 className="umrah-price">
                            {price(selected.price)}
                            {selected.price != null && " +/-"}
                        </h2>

                        <p>{selected.description}</p>
                        <p>{selected.duration}</p>

                        {selected.makkah_hotel && (
                            <p>Makkah Hotel: {selected.makkah_hotel}</p>
                        )}

                        {selected.madinah_hotel && (
                            <p>Madinah Hotel: {selected.madinah_hotel}</p>
                        )}

                        {(selected.inclusions || []).map((item, i) => (
                            <p key={i}>
                                <CheckCircle size={17}/> {item}
                            </p>
                        ))}

                        <button className="umrah-primary"
                            onClick={() => {
                                setSelected(null);
                                onNavigate("Customized Umrah");
                            }}>
                            Request Quotation
                        </button>

                    </div>
                </div>
            )}

        </section>
    );
}
