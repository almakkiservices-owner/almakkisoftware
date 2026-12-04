import { useEffect, useState } from "react";
import {
    Plus, Pencil, Trash2, Eye, EyeOff, X, Save
} from "lucide-react";
import { supabase } from "../config/supabase";
import { useAuth } from "../context/AuthContext";
import toast from "react-hot-toast";

const emptyForm = {
    name: "",
    price: "",
    duration: "",
    description: "",
    makkah_hotel: "",
    madinah_hotel: "",
    inclusions: "",
    is_active: true
};

export default function ManagePackages() {

    const { profile } = useAuth();

    const [packages, setPackages] = useState([]);
    const [form, setForm] = useState({...emptyForm});
    const [editing, setEditing] = useState(null);
    const [showForm, setShowForm] = useState(false);
    const [busy, setBusy] = useState(false);
    const [loading, setLoading] = useState(true);

    async function load() {
        const { data, error } = await supabase
            .from("packages")
            .select("*")
            .order("price", { ascending: true });

        if (error) toast.error(error.message);
        else setPackages(data || []);

        setLoading(false);
    }

    useEffect(() => {
        if (profile?.role === "admin") load();
    }, [profile?.role]);

    function change(e) {
        const { name, value } = e.target;
        setForm(old => ({...old, [name]: value}));
    }

    function add() {
        setEditing(null);
        setForm({...emptyForm});
        setShowForm(true);
    }

    function edit(pkg) {
        setEditing(pkg.id);

        setForm({
            name: pkg.name || "",
            price: pkg.price ?? "",
            duration: pkg.duration || "",
            description: pkg.description || "",
            makkah_hotel: pkg.makkah_hotel || "",
            madinah_hotel: pkg.madinah_hotel || "",
            inclusions: (pkg.inclusions || []).join("\n"),
            is_active: pkg.is_active
        });

        setShowForm(true);
    }

    async function save(e) {
        e.preventDefault();

        if (busy) return;

        if (!form.name.trim()) {
            return toast.error("Enter package name");
        }

        setBusy(true);

        const payload = {
            ...form,
            name: form.name.trim(),
            price: form.price === ""
                ? null : Number(form.price),
            inclusions: form.inclusions
                .split("\n")
                .map(item => item.trim())
                .filter(Boolean)
        };

        try {
            const { error } = editing
                ? await supabase.from("packages")
                    .update(payload).eq("id", editing)
                : await supabase.from("packages")
                    .insert(payload);

            if (error) throw error;

            toast.success("Package saved");
            setShowForm(false);
            await load();

        } catch (error) {
            toast.error(error.message);
        } finally {
            setBusy(false);
        }
    }

    async function toggle(pkg) {

        const { error } = await supabase
            .from("packages")
            .update({is_active: !pkg.is_active})
            .eq("id", pkg.id);

        if (error) return toast.error(error.message);

        toast.success(
            pkg.is_active ? "Package hidden" : "Package published"
        );

        await load();
    }

    async function remove(pkg) {

        if (!window.confirm("Delete " + pkg.name + "?")) return;

        const { error } = await supabase
            .from("packages")
            .delete()
            .eq("id", pkg.id);

        if (error) return toast.error(error.message);

        toast.success("Package deleted");
        await load();
    }

    if (profile?.role !== "admin") return null;

    return (
        <section className="mp-page">

            <div className="mp-heading">
                <div>
                    <h2>Manage Umrah Packages</h2>
                    <p>Add, edit and publish your packages.</p>
                </div>

                <button className="mp-primary" onClick={add}>
                    <Plus size={20}/> Add Package
                </button>
            </div>

            <div className="mp-stats">
                <div>
                    <small>Total Packages</small>
                    <h2>{packages.length}</h2>
                </div>
                <div>
                    <small>Active Packages</small>
                    <h2>{packages.filter(p => p.is_active).length}</h2>
                </div>
                <div>
                    <small>Hidden Packages</small>
                    <h2>{packages.filter(p => !p.is_active).length}</h2>
                </div>
            </div>

            {loading && <p>Loading packages...</p>}

            <div className="mp-grid">

                {packages.map(pkg => (
                    <article className="mp-card" key={pkg.id}>

                        <span className={
                            pkg.is_active ? "mp-active" : "mp-hidden"
                        }>
                            {pkg.is_active ? "Active" : "Hidden"}
                        </span>

                        <h2>{pkg.name}</h2>

                        <h3 className="mp-price">
                            {pkg.price == null
                                ? "Contact for price"
                                : "₹" + Number(pkg.price)
                                    .toLocaleString("en-IN") + " +/-"}
                        </h3>

                        <p>{pkg.duration}</p>
                        <p>{pkg.description}</p>

                        <div className="mp-actions">

                            <button onClick={() => edit(pkg)}>
                                <Pencil size={17}/> Edit
                            </button>

                            <button onClick={() => toggle(pkg)}>
                                {pkg.is_active
                                    ? <EyeOff size={17}/>
                                    : <Eye size={17}/>}
                                {pkg.is_active ? "Hide" : "Publish"}
                            </button>

                            <button className="mp-delete"
                                onClick={() => remove(pkg)}>
                                <Trash2 size={17}/>
                            </button>

                        </div>
                    </article>
                ))}

            </div>

            {!loading && !packages.length && (
                <p>No packages added yet.</p>
            )}

            {showForm && (
                <div className="mp-overlay">

                    <form className="mp-form" onSubmit={save}>

                        <div className="mp-heading">
                            <h2>
                                {editing ? "Edit Package" : "Add Package"}
                            </h2>

                            <button type="button"
                                onClick={() => setShowForm(false)}>
                                <X size={23}/>
                            </button>
                        </div>

                        <label>Package Name</label>
                        <input name="name" value={form.name}
                            onChange={change} required
                            placeholder="Luxury Plus"/>

                        <label>Package Price (INR)</label>
                        <input name="price" type="number"
                            min="0" step="0.01"
                            value={form.price} onChange={change}
                            placeholder="290000"/>

                        <label>Duration / Travel Dates</label>
                        <input name="duration"
                            value={form.duration} onChange={change}
                            placeholder="20 Days / Full Ramzan"/>

                        <label>Makkah Hotel</label>
                        <input name="makkah_hotel"
                            value={form.makkah_hotel}
                            onChange={change}/>

                        <label>Madinah Hotel</label>
                        <input name="madinah_hotel"
                            value={form.madinah_hotel}
                            onChange={change}/>

                        <label>Package Description</label>
                        <textarea name="description" rows={4}
                            value={form.description}
                            onChange={change}/>

                        <label>Package Inclusions (one per line)</label>
                        <textarea name="inclusions" rows={6}
                            value={form.inclusions}
                            onChange={change}
                            placeholder={"Flight Tickets\nVisa\nHotels\nTransport\nMeals\nZiyarat"}/>

                        <label className="mp-checkbox">
                            <input type="checkbox"
                                checked={form.is_active}
                                onChange={e => setForm(old => ({
                                    ...old,
                                    is_active: e.target.checked
                                }))}/>
                            Publish to customer dashboard
                        </label>

                        <button className="mp-primary"
                            type="submit" disabled={busy}>
                            <Save size={18}/>
                            {busy ? "Saving..." : "Save Package"}
                        </button>

                    </form>
                </div>
            )}

        </section>
    );
}
