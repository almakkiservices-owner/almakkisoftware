import { useState } from "react";
import {
    Plane, Wallet, Send, CheckCircle
} from "lucide-react";
import { supabase } from "../config/supabase";
import { useAuth } from "../context/AuthContext";
import toast from "react-hot-toast";

export default function CustomizedUmrah({ onNavigate }) {

    const { user, profile } = useAuth();

    const [mode, setMode] = useState("custom");
    const [busy, setBusy] = useState(false);
    const [submitted, setSubmitted] = useState(false);

    const [form, setForm] = useState({
        full_name: profile?.full_name || "",
        phone: profile?.phone || "",
        nationality: "",
        city: "",
        address: "",
        makkah_hotel: "",
        madinah_hotel: "",
        departure_city: "",
        departure_date: "",
        return_date: "",
        flight_required: true,
        meals_required: true,
        estimated_budget: "",
        additional_requirements: ""
    });

    function change(e) {
        const { name, value } = e.target;

        setForm(old => ({
            ...old,
            [name]: value
        }));
    }

    async function submit(e) {

        e.preventDefault();

        if (busy || !user) return;

        if (mode === "custom" &&
            form.return_date < form.departure_date) {
            return toast.error("Check your travel dates");
        }

        if (mode === "budget" &&
            Number(form.estimated_budget) <= 0) {
            return toast.error("Enter a valid budget");
        }

        const payload = {
            customer_id: user.id,
            quotation_mode: mode,
            full_name: form.full_name.trim(),
            phone: form.phone.trim(),
            nationality: form.nationality.trim(),
            city: form.city.trim(),
            address: form.address.trim(),
            status: "pending",

            ...(mode === "budget" ? {
                estimated_budget: Number(form.estimated_budget),
                departure_city: null,
                departure_date: null,
                return_date: null
            } : {
                makkah_hotel: form.makkah_hotel,
                madinah_hotel: form.madinah_hotel,
                departure_city: form.departure_city,
                departure_date: form.departure_date,
                return_date: form.return_date,
                flight_required: form.flight_required,
                meals_required: form.meals_required,
                additional_requirements:
                    form.additional_requirements
            })
        };

        setBusy(true);

        try {

            const { error } = await supabase
                .from("quotations")
                .insert(payload);

            if (error) throw error;

            setSubmitted(true);
            toast.success("Quotation request submitted");

        } catch (error) {

            console.error(error);
            toast.error(error.message);

        } finally {

            setBusy(false);
        }
    }

    function field(label, name, placeholder, type = "text") {
        return (
            <label className="cq-field">
                <span>{label}</span>
                <input
                    name={name}
                    type={type}
                    placeholder={placeholder}
                    value={form[name]}
                    onChange={change}
                    required
                />
            </label>
        );
    }

    function choice(label, name) {
        return (
            <div className="cq-field">

                <span>{label}</span>

                <div className="cq-choices">

                    {[true, false].map(value => (
                        <button
                            type="button"
                            key={String(value)}
                            className={
                                form[name] === value
                                    ? "cq-selected" : ""
                            }
                            onClick={() => setForm(old => ({
                                ...old,
                                [name]: value
                            }))}>
                            {value ? "Included" : "Not Required"}
                        </button>
                    ))}

                </div>
            </div>
        );
    }

    if (submitted) {
        return (
            <div className="cq-success">

                <CheckCircle size={70}/>

                <h1>Request Submitted Successfully</h1>

                <p>
                    Your quotation request has been sent
                    to Al Makki Products & Services.
                </p>

                <p>
                    Our team will review your requirements
                    and prepare your quotation.
                </p>

                <button className="cq-submit"
                    onClick={() => onNavigate("My Quotations")}>
                    View My Quotations
                </button>

                <button className="cq-secondary"
                    onClick={() => setSubmitted(false)}>
                    Submit Another Request
                </button>

            </div>
        );
    }

    return (
        <section className="cq-page">

            <header className="cq-hero">
                <small>AL MAKKI PRODUCTS & SERVICES</small>
                <h1>Customized Umrah</h1>
                <p>Plan your Umrah according to your requirements.</p>
            </header>

            <div className="cq-modes">

                <button
                    className={mode === "custom" ? "cq-active" : ""}
                    onClick={() => setMode("custom")}>

                    <Plane size={30}/>
                    <strong>Customize My Umrah</strong>
                    <small>Choose your own travel requirements</small>

                </button>

                <button
                    className={mode === "budget" ? "cq-active" : ""}
                    onClick={() => setMode("budget")}>

                    <Wallet size={30}/>
                    <strong>Budget-Based Umrah</strong>
                    <small>Tell us your budget only</small>

                </button>

            </div>

            <form onSubmit={submit}>

                <div className="cq-panel">

                    <h2>Personal Details</h2>

                    <div className="cq-grid">

                        {field("Full Name", "full_name", "Full name")}

                        {field("WhatsApp Number", "phone",
                            "+91", "tel")}

                        {field("Nationality", "nationality",
                            "Enter nationality")}

                        {field("City", "city", "Enter city")}

                    </div>

                    <label className="cq-field">
                        <span>Address</span>
                        <textarea
                            name="address"
                            rows={3}
                            value={form.address}
                            onChange={change}
                            placeholder="Enter address"
                            required/>
                    </label>

                    <small className="cq-note">
                        Your details will be used by Al Makki
                        to respond to your quotation request.
                    </small>

                </div>

                {mode === "custom" ? (

                    <div className="cq-panel">

                        <h2>Hotel & Travel Requirements</h2>

                        <div className="cq-grid">

                            {field("Makkah Hotel",
                                "makkah_hotel",
                                "Hotel name or Any Suitable Hotel")}

                            {field("Madinah Hotel",
                                "madinah_hotel",
                                "Hotel name or Any Suitable Hotel")}

                            {field("Departure Airport / City",
                                "departure_city",
                                "Ahmedabad / Mumbai / Other")}

                            {field("Departure Date",
                                "departure_date", "", "date")}

                            {field("Return Date",
                                "return_date", "", "date")}

                        </div>

                        {choice("Flight Tickets", "flight_required")}

                        {choice("Food / Meals", "meals_required")}

                        <label className="cq-field">

                            <span>Additional Requirements (Optional)</span>

                            <textarea
                                name="additional_requirements"
                                rows={4}
                                value={form.additional_requirements}
                                onChange={change}
                                placeholder="Preferred airline, room type or other requirements"/>

                        </label>

                    </div>

                ) : (

                    <div className="cq-panel">

                        <h2>Your Budget</h2>

                        <p>
                            Enter your budget and our team will
                            prepare a suitable Umrah quotation.
                        </p>

                        <label className="cq-field">

                            <span>Budget Amount (INR)</span>

                            <input
                                type="number"
                                name="estimated_budget"
                                min="1"
                                value={form.estimated_budget}
                                onChange={change}
                                placeholder="Enter amount in rupees"
                                required/>

                        </label>

                    </div>

                )}

                <button
                    className="cq-submit"
                    type="submit"
                    disabled={busy}>

                    <Send size={20}/>

                    {busy
                        ? "Submitting..."
                        : "Submit Quotation Request"}

                </button>

            </form>

        </section>
    );
}
