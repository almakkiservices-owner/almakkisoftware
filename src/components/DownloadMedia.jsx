import { useState, useEffect, useRef } from "react";
import {
    Download, Image, Video, FileText,
    Headphones, LoaderCircle, AlertCircle
} from "lucide-react";

import { supabase } from "../config/supabase";
import { useAuth } from "../context/AuthContext";

import {
    getCachedMedia,
    saveCachedMedia
} from "../services/mediaCache";

export default function DownloadMedia({ file, bucket = "announcements" }) {

    const { user } = useAuth();

    const [url, setUrl] = useState("");
    const [checking, setChecking] = useState(true);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const activeRequest = useRef(null);

    const cacheKey = user?.id
        ? user.id + ":" + bucket + ":" + file.path
        : null;

    const type = file.type || "";

    const isImage = type.startsWith("image/");
    const isVideo = type.startsWith("video/");
    const isAudio = type.startsWith("audio/");

    const Icon = isImage ? Image :
        isVideo ? Video :
        isAudio ? Headphones : FileText;

    const size = file.size >= 1048576
        ? (file.size / 1048576).toFixed(1) + " MB"
        : file.size
            ? Math.ceil(file.size / 1024) + " KB"
            : "";

    useEffect(() => {

        const request = {
            active: true,
            objectUrl: ""
        };

        activeRequest.current = request;

        setUrl("");
        setError("");
        setLoading(false);
        setChecking(true);

        async function restoreMedia() {

            try {
                if (!cacheKey) return;

                const blob = await getCachedMedia(cacheKey);

                if (blob && request.active) {

                    request.objectUrl =
                        URL.createObjectURL(blob);

                    setUrl(request.objectUrl);
                }

            } catch (error) {

                console.error("Cache restore:", error);

            } finally {

                if (request.active) setChecking(false);
            }
        }

        restoreMedia();

        return () => {
            request.active = false;

            if (request.objectUrl) {
                URL.revokeObjectURL(request.objectUrl);
            }
        };

    }, [cacheKey]);

    async function download() {

        if (loading || url || !cacheKey) return;

        const request = activeRequest.current;

        if (!request?.active) return;

        setLoading(true);
        setError("");

        try {

            let blob = await getCachedMedia(cacheKey)
                .catch(() => null);

            if (!blob) {

                const { data, error } = await supabase
                    .storage
                    .from(bucket)
                    .download(file.path);

                if (error) throw error;

                blob = new Blob([data], {
                    type: type || data.type
                });

                try {

                    await saveCachedMedia(cacheKey, blob);

                } catch (cacheError) {

                    console.error("Cache save:", cacheError);

                    if (request.active) {
                        setError("Media loaded, but local storage is unavailable.");
                    }
                }
            }

            if (!request.active) return;

            request.objectUrl = URL.createObjectURL(blob);

            setUrl(request.objectUrl);

        } catch (error) {

            console.error("Media download:", error);

            if (request.active) {
                setError(error.message || "Download failed");
            }

        } finally {

            if (request.active) setLoading(false);
        }
    }

    if (checking) {
        return (
            <div className="media-download-card">
                <LoaderCircle
                    size={22}
                    className="media-spinner"/>
            </div>
        );
    }

    if (url) {
        return (
            <div className="downloaded-media">

                {isImage && (
                    <a href={url}
                        target="_blank"
                        rel="noreferrer">

                        <img
                            src={url}
                            alt={file.name}
                            loading="lazy"
                            decoding="async"/>
                    </a>
                )}

                {isVideo && (
                    <video
                        src={url}
                        controls
                        playsInline
                        preload="none"/>
                )}

                {isAudio && (
                    <audio
                        src={url}
                        controls
                        preload="none"/>
                )}

                {!isImage && !isVideo && !isAudio && (
                    <a
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="media-document">

                        <FileText size={30}/>
                        {file.name}
                    </a>
                )}

                <a
                    className="media-save"
                    href={url}
                    download={file.name}>

                    <Download size={15}/>
                    Save file
                </a>

                {error && (
                    <small className="media-error">
                        {error}
                    </small>
                )}

            </div>
        );
    }

    return (
        <div className="media-download-card">

            <Icon size={40} strokeWidth={1.4}/>

            <span className="media-filename">
                {file.name}
            </span>

            <button
                className="media-download-button"
                disabled={loading || !cacheKey}
                onClick={download}>

                {loading ? (
                    <>
                        <LoaderCircle
                            className="media-spinner"
                            size={19}/>

                        Downloading...
                    </>
                ) : (
                    <>
                        <Download size={19}/>
                        {size || "Download"}
                    </>
                )}

            </button>

            {error && (
                <small className="media-error">
                    <AlertCircle size={14}/>
                    {error}
                </small>
            )}

        </div>
    );
}

