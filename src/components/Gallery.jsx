import { useState, useEffect } from "react";
import {
    Images, Plus, ArrowLeft, Upload,
    Trash2, Eye, EyeOff, CalendarDays,
    Pencil, RefreshCw
} from "lucide-react";

import { supabase } from "../config/supabase";
import { useAuth } from "../context/AuthContext";
import DownloadMedia from "./DownloadMedia";
import toast from "react-hot-toast";

export default function Gallery() {

    const { profile } = useAuth();
    const isAdmin = profile?.role === "admin";

    const [albums, setAlbums] = useState([]);
    const [selected, setSelected] = useState(null);
    const [media, setMedia] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [showForm, setShowForm] = useState(false);
    const [editing, setEditing] = useState(null);

    const [form, setForm] = useState({
        title: "",
        description: "",
        tour_date: ""
    });

    const [caption, setCaption] = useState("");

    async function loadAlbums() {

        setLoading(true);

        try {

            let query = supabase
                .from("tours")
                .select("*")
                .order("created_at", { ascending: false });

            if (!isAdmin) {
                query = query.eq("is_active", true);
            }

            const { data, error } = await query;

            if (error) throw error;

            setAlbums(data || []);

        } catch (error) {

            toast.error(error.message);

        } finally {

            setLoading(false);
        }
    }

    async function loadMedia(albumId) {

        const { data, error } = await supabase
            .from("tour_media")
            .select("*")
            .eq("tour_id", albumId)
            .order("sort_order", { ascending: true })
            .order("id", { ascending: true });

        if (error) {
            toast.error(error.message);
            return;
        }

        setMedia(data || []);
    }

    useEffect(() => {

        loadAlbums();

    }, [isAdmin]);

    useEffect(() => {

        if (!selected?.id) return;

        setMedia([]);

        loadMedia(selected.id);

        const channel = supabase
            .channel("gallery-" + selected.id)
            .on("postgres_changes", {
                event: "*",
                schema: "public",
                table: "tour_media",
                filter: "tour_id=eq." + selected.id
            }, () => loadMedia(selected.id))
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };

    }, [selected?.id]);

    function newAlbum() {

        setEditing(null);

        setForm({
            title: "",
            description: "",
            tour_date: ""
        });

        setShowForm(true);
    }

    function editAlbum(album) {

        setEditing(album.id);

        setForm({
            title: album.title || "",
            description: album.description || "",
            tour_date: album.tour_date || ""
        });

        setShowForm(true);
    }

    async function saveAlbum(e) {

        e.preventDefault();

        if (!isAdmin || busy) return;

        setBusy(true);

        try {

            const payload = {
                title: form.title.trim(),
                description: form.description.trim(),
                tour_date: form.tour_date || null
            };

            if (!payload.title) {
                throw new Error("Enter album name");
            }

            const { error } = editing
                ? await supabase.from("tours")
                    .update(payload)
                    .eq("id", editing)
                : await supabase.from("tours")
                    .insert({
                        ...payload,
                        is_active: true
                    });

            if (error) throw error;

            toast.success("Album saved");

            setShowForm(false);

            await loadAlbums();

        } catch (error) {

            toast.error(error.message);

        } finally {

            setBusy(false);
        }
    }

    async function toggleAlbum(album) {

        if (!isAdmin) return;

        const { error } = await supabase
            .from("tours")
            .update({
                is_active: !album.is_active
            })
            .eq("id", album.id);

        if (error) return toast.error(error.message);

        toast.success(
            album.is_active
                ? "Album hidden"
                : "Album published"
        );

        await loadAlbums();
    }

    async function uploadFiles(e) {

        const files = Array.from(e.target.files || []);

        e.target.value = "";

        if (!files.length || !selected || !isAdmin || busy) {
            return;
        }

        const albumId = selected.id;

        setBusy(true);

        let uploaded = 0;

        try {

            for (const file of files) {

                const isVideo = [
                    "video/mp4",
                    "video/webm"
                ].includes(file.type);

                const isImage = [
                    "image/jpeg",
                    "image/png",
                    "image/webp"
                ].includes(file.type);

                if (!isVideo && !isImage) {
                    toast.error("Unsupported file: " + file.name);
                    continue;
                }

                const limit = isVideo
                    ? 20 * 1024 * 1024
                    : 5 * 1024 * 1024;

                if (file.size > limit) {

                    toast.error(
                        file.name + " exceeds " +
                        (isVideo ? "20 MB" : "5 MB")
                    );

                    continue;
                }

                const bucket = isVideo
                    ? "tour-videos"
                    : "tour-photos";

                const extension = file.name
                    .split(".").pop().toLowerCase();

                const path = albumId + "/" +
                    crypto.randomUUID() + "." + extension;

                const { error: uploadError } = await supabase
                    .storage
                    .from(bucket)
                    .upload(path, file, {
                        contentType: file.type,
                        upsert: false
                    });

                if (uploadError) {
                    toast.error(uploadError.message);
                    continue;
                }

                const { error: insertError } = await supabase
                    .from("tour_media")
                    .insert({
                        tour_id: albumId,
                        media_type: isVideo ? "video" : "image",
                        media_url: path,
                        caption: caption.trim(),
                        file_name: file.name,
                        file_size: file.size,
                        mime_type: file.type
                    });

                if (insertError) {

                    await supabase.storage
                        .from(bucket)
                        .remove([path]);

                    toast.error(insertError.message);

                    continue;
                }

                uploaded++;
            }

            if (uploaded) {

                toast.success(uploaded + " files uploaded");

                setCaption("");

                await loadMedia(albumId);
            }

        } catch (error) {

            toast.error(error.message);

        } finally {

            setBusy(false);
        }
    }

    async function removeMedia(item) {

        if (!isAdmin || busy) return;

        if (!window.confirm("Delete this media permanently?")) {
            return;
        }

        setBusy(true);

        try {

            const bucket = item.media_type === "video"
                ? "tour-videos"
                : "tour-photos";

            const { error } = await supabase
                .from("tour_media")
                .delete()
                .eq("id", item.id);

            if (error) throw error;

            const { error: storageError } = await supabase
                .storage
                .from(bucket)
                .remove([item.media_url]);

            if (storageError) {
                toast.error("Record deleted, but storage cleanup failed");
            } else {
                toast.success("Media deleted");
            }

            await loadMedia(selected.id);

        } catch (error) {

            toast.error(error.message);

        } finally {

            setBusy(false);
        }
    }

    if (selected) {

        return (
            <section className="ag-page">

                <button
                    className="ag-secondary"
                    disabled={busy}
                    onClick={() => setSelected(null)}>

                    <ArrowLeft size={18}/> All Albums

                </button>

                <div className="ag-hero">

                    <Images size={35}/>

                    <h1>{selected.title}</h1>

                    <p>{selected.description}</p>

                    {selected.tour_date && (
                        <small>{selected.tour_date}</small>
                    )}

                </div>

                {isAdmin && (

                    <div className="ag-upload">

                        <h3>Upload Photos & Videos</h3>

                        <input
                            value={caption}
                            onChange={e => setCaption(e.target.value)}
                            placeholder="Caption (optional)"
                        />

                        <label className="ag-primary">

                            <Upload size={19}/>

                            {busy ? "Please wait..." : "Select Photos & Videos"}

                            <input
                                type="file"
                                multiple
                                hidden
                                disabled={busy}
                                accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                                onChange={uploadFiles}
                            />

                        </label>

                        <small>
                            Photos up to 5 MB.
                            Videos up to 20 MB each.
                        </small>

                    </div>

                )}

                <div className="ag-media-grid">

                    {media.map(item => (

                        <article className="ag-media-card"
                            key={item.id}>

                            <DownloadMedia

                                bucket={
                                    item.media_type === "video"
                                        ? "tour-videos"
                                        : "tour-photos"
                                }

                                file={{
                                    path: item.media_url,
                                    name: item.file_name || "Gallery Media",
                                    size: item.file_size || 0,
                                    type: item.mime_type ||
                                        (item.media_type === "video"
                                            ? "video/mp4"
                                            : "image/jpeg")
                                }}

                            />

                            {item.caption && <p>{item.caption}</p>}

                            {isAdmin && (

                                <button
                                    className="ag-delete"
                                    disabled={busy}
                                    onClick={() => removeMedia(item)}>

                                    <Trash2 size={17}/> Delete

                                </button>

                            )}

                        </article>

                    ))}

                </div>

                {!media.length && (
                    <p>No photos or videos in this album yet.</p>
                )}

            </section>
        );
    }

    return (

        <section className="ag-page">

            <div className="ag-heading">

                <div>
                    <h1>{isAdmin ? "Manage Gallery" : "Gallery"}</h1>
                    <p>Al Makki travel memories.</p>
                </div>

                <button className="ag-secondary" onClick={loadAlbums}>
                    <RefreshCw size={18}/>
                </button>

                {isAdmin && (

                    <button className="ag-primary" onClick={newAlbum}>
                        <Plus size={20}/> New Album
                    </button>

                )}

            </div>

            {loading && <p>Loading gallery...</p>}

            <div className="ag-grid">

                {albums.map(album => (

                    <article className="ag-card" key={album.id}>

                        <button
                            className="ag-cover"
                            onClick={() => setSelected(album)}>

                            <Images size={60} strokeWidth={1.2}/>

                        </button>

                        <div className="ag-card-body">

                            {isAdmin && (

                                <small>
                                    {album.is_active ? "Published" : "Hidden"}
                                </small>

                            )}

                            <h2>{album.title}</h2>

                            <p>{album.description}</p>

                            {album.tour_date && (

                                <p className="ag-date">
                                    <CalendarDays size={16}/>
                                    {album.tour_date}
                                </p>

                            )}

                            <button className="ag-primary"
                                onClick={() => setSelected(album)}>

                                Open Album

                            </button>

                            {isAdmin && (

                                <div className="ag-actions">

                                    <button onClick={() => editAlbum(album)}>
                                        <Pencil size={17}/> Edit
                                    </button>

                                    <button onClick={() => toggleAlbum(album)}>

                                        {album.is_active
                                            ? <EyeOff size={17}/>
                                            : <Eye size={17}/>}

                                        {album.is_active ? "Hide" : "Publish"}

                                    </button>

                                </div>

                            )}

                        </div>

                    </article>

                ))}

            </div>

            {!loading && !albums.length && (
                <p>No albums available.</p>
            )}

            {showForm && isAdmin && (

                <div className="ag-overlay">

                    <form className="ag-form" onSubmit={saveAlbum}>

                        <h2>{editing ? "Edit Album" : "Create Album"}</h2>

                        <label>Album Name</label>

                        <input
                            required
                            value={form.title}
                            placeholder="Ramzan Umrah"
                            onChange={e => setForm(old => ({
                                ...old,
                                title: e.target.value
                            }))}
                        />

                        <label>Description</label>

                        <textarea
                            rows={4}
                            value={form.description}
                            onChange={e => setForm(old => ({
                                ...old,
                                description: e.target.value
                            }))}
                        />

                        <label>Tour Date (Optional)</label>

                        <input
                            type="date"
                            value={form.tour_date}
                            onChange={e => setForm(old => ({
                                ...old,
                                tour_date: e.target.value
                            }))}
                        />

                        <button className="ag-primary"
                            type="submit" disabled={busy}>

                            {busy ? "Saving..." : "Save Album"}

                        </button>

                        <button className="ag-secondary"
                            type="button"
                            disabled={busy}
                            onClick={() => setShowForm(false)}>

                            Cancel

                        </button>

                    </form>

                </div>

            )}

        </section>
    );
}
