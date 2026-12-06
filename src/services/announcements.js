import { supabase } from "../config/supabase";

const BUCKET = "announcements";

const mimeTypes = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    gif: "image/gif",
    mp4: "video/mp4",
    webm: "video/webm",
    mp3: "audio/mpeg",
    wav: "audio/wav",
    ogg: "audio/ogg",
    m4a: "audio/mp4",
    pdf: "application/pdf"
};

export async function getAnnouncements() {

    const { data, error } = await supabase
        .from("announcements")
        .select("*")
        .eq("is_active", true)
        
        .order("created_at", { ascending: false })
        .limit(20);

    if (error) throw error;

    return [...(data || [])].reverse().map(post => ({
        ...post,
        attachments: Array.isArray(post.attachments)
            ? post.attachments : []
    }));
}

export async function publishAnnouncement(message, files = []) {
    const attachments = [];

    try {
        for (const file of files) {
            if (file.size > 20971520) {
                throw new Error(file.name + " exceeds 20 MB");
            }

            const extension = file.name
                .split(".").pop().toLowerCase();

            const contentType =
                mimeTypes[extension] || file.type;

            if (!Object.values(mimeTypes).includes(contentType)) {
                throw new Error("Unsupported format: " + file.name);
            }

            const path =
                crypto.randomUUID() + "." + extension;

            const { error } = await supabase
                .storage
                .from(BUCKET)
                .upload(path, file, {
                    contentType,
                    cacheControl: "3600",
                    upsert: false
                });

            if (error) {
                console.error("Storage upload error:", error);
                throw new Error("Upload failed: " + error.message);
            }

            attachments.push({
                path,
                name: file.name,
                type: contentType,
                size: file.size
            });
        }

        const { error } = await supabase
            .from("announcements")
            .insert({
                title: "Al Makki Admin",
                message: message || "",
                attachments,
                is_active: true
            });

        if (error) {
            console.error("Announcement insert error:", error);
            throw error;
        }

    } catch (error) {
        if (attachments.length) {
            await supabase.storage
                .from(BUCKET)
                .remove(attachments.map(file => file.path));
        }

        throw error;
    }
}

export async function deleteAnnouncement(id) {
    const { error } = await supabase
        .from("announcements")
        .update({ is_active: false })
        .eq("id", id);

    if (error) throw error;
}






