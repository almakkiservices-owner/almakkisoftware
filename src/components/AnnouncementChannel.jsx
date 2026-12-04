import AnnouncementSeen from "./AnnouncementSeen";
import DownloadMedia from "./DownloadMedia";
import { useState, useEffect, useRef } from "react";
import { Paperclip, Send, Trash2, X, BadgeCheck, Smile, Camera, Mic, Images, Video, Headphones, FileText } from "lucide-react";
import { supabase } from "../config/supabase";
import { useAuth } from "../context/AuthContext";
import {
    getAnnouncements,
    publishAnnouncement,
    deleteAnnouncement
} from "../services/announcements";
import toast from "react-hot-toast";

export default function AnnouncementChannel() {
    const { profile } = useAuth();
    const isAdmin = profile?.role === "admin";

    const [posts, setPosts] = useState([]);
    const [message, setMessage] = useState("");
    const [files, setFiles] = useState([]);
    const [busy, setBusy] = useState(false);
    const fileInput = useRef(null);
         const feedRef = useRef(null);

         useEffect(() => {
             const feed = feedRef.current;
             if (feed) {
                 feed.scrollTop = feed.scrollHeight;
             }
         }, [posts]);
    const [attachmentMenu, setAttachmentMenu] = useState(false);
    const [emojiMenu, setEmojiMenu] = useState(false);
    const cameraInput = useRef(null);

    async function load() {
        try {
            setPosts(await getAnnouncements());
        } catch (error) {
            console.error("Announcement error:", error); toast.error(error.message);
        }
    }

    useEffect(() => {
        load();

        const channel = supabase
            .channel("al-makki-announcements")
            .on("postgres_changes", {
                event: "*",
                schema: "public",
                table: "announcements"
            }, load)
            .subscribe();

        const refresh = setInterval(load, 300000);

        return () => {
            clearInterval(refresh);
            supabase.removeChannel(channel);
        };
    }, []);

    async function publish() {
        if (!message.trim() && !files.length) return;

        setBusy(true);

        try {
            await publishAnnouncement(message.trim(), files);
            setMessage("");
            setFiles([]);
            await load();
            toast.success("Announcement published");
        } catch (error) {
            console.error("Announcement error:", error); toast.error(error.message);
        } finally {
            setBusy(false);
        }
    }

    async function remove(id) {
        if (!window.confirm("Delete this announcement?")) return;

        try {
            await deleteAnnouncement(id);
            await load();
        } catch (error) {
            console.error("Announcement error:", error); toast.error(error.message);
        }
    }

    return (
        <section className="announcement-channel">

            

            <div className="channel-feed" ref={feedRef}>

                {posts.map(post => (
                    <article className="channel-post" key={post.id}>

                        <div className="channel-post-header">
                            <strong>
                                Al Makki Admin
                                <BadgeCheck size={17}/>
                            </strong>

                            {isAdmin && (
                                <button onClick={() => remove(post.id)}>
                                    <Trash2 size={17}/>
                                </button>
                            )}
                        </div>

                        {post.message && <p>{post.message}</p>}

                        <div className="channel-media">
    {(post.attachments || []).map((file, i) => (
        <DownloadMedia
            key={file.path || i}
            file={file}
        />
    ))}
</div>

<small className="channel-time">
                            {new Date(post.created_at).toLocaleString("en-IN")}
                        </small><AnnouncementSeen post={post}/>

                    </article>
                ))}

            </div>
            {isAdmin && (
                <div className="wa-composer">

                    {files.length > 0 && (
                        <div className="wa-selected">
                            {files.map((file, i) => (
                                <div className="selected-attachment" key={i}>
                                    <span>{file.name}</span>
                                    <button onClick={() =>
                                        setFiles(old => old.filter((_, n) => n !== i))
                                    }>
                                        <X size={17}/>
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}

                    {attachmentMenu && (
                        <div className="wa-attachment-menu">
                            {[
                                ["Document", FileText, ".pdf", "#7950c5"],
                                ["Camera", Camera, "camera", "#e94d83"],
                                ["Gallery", Images, "image/*", "#a04acb"],
                                ["Audio", Headphones, "audio/*", "#ed8b32"],
                                ["Video", Video, "video/*", "#2496d8"],
                                ["Files", Paperclip, "image/*,video/*,audio/*,.pdf", "#168c69"]
                            ].map(([label, Icon, accept, color]) => (
                                <button key={label} onClick={() => {
                                    if (accept === "camera") {
                                        cameraInput.current.click();
                                    } else {
                                        fileInput.current.accept = accept;
                                        fileInput.current.click();
                                    }
                                    setAttachmentMenu(false);
                                }}>
                                    <span style={{background: color}}>
                                        <Icon size={24}/>
                                    </span>
                                    {label}
                                </button>
                            ))}
                        </div>
                    )}

                    {emojiMenu && (
                        <div className="wa-emojis">
                            {["😊","👍","🤲","🕋","✈️","❤️","🌙","✨","📢","✅"].map(emoji => (
                                <button key={emoji}
                                    onClick={() => setMessage(old => old + emoji)}>
                                    {emoji}
                                </button>
                            ))}
                        </div>
                    )}

                    <input
                        ref={fileInput}
                        type="file"
                        multiple
                        hidden
                        onChange={e => {
                            const selected = Array.from(e.target.files || []); setFiles(old => [...old, ...selected]);
                            e.target.value = "";
                        }}
                    />

                    <input
                        ref={cameraInput}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        hidden
                        onChange={e => {
                            const selected = Array.from(e.target.files || []); setFiles(old => [...old, ...selected]);
                            e.target.value = "";
                        }}
                    />

                    <div className="wa-composer-row">
                        <div className="wa-input">

                            <button aria-label="Emoji" onClick={() => {
                                setEmojiMenu(!emojiMenu);
                                setAttachmentMenu(false);
                            }}>
                                <Smile size={24}/>
                            </button>

                            <textarea
                                rows={1}
                                value={message}
                                placeholder="Message"
                                onChange={e => setMessage(e.target.value)}
                            />

                            <button aria-label="Attachments" onClick={() => {
                                setAttachmentMenu(!attachmentMenu);
                                setEmojiMenu(false);
                            }}>
                                <Paperclip size={23}/>
                            </button>

                            <button aria-label="Camera"
                                onClick={() => cameraInput.current.click()}>
                                <Camera size={23}/>
                            </button>

                        </div>

                        <button
                            className="wa-send"
                            disabled={busy}
                            aria-label={message.trim() || files.length ? "Send" : "Attach audio"}
                            onClick={() => {
                                if (message.trim() || files.length) {
                                    publish();
                                    setAttachmentMenu(false);
                                    setEmojiMenu(false);
                                } else {
                                    fileInput.current.accept = "audio/*";
                                    fileInput.current.click();
                                }
                            }}
                        >
                            {busy ? "..." :
                                message.trim() || files.length
                                    ? <Send size={23}/>
                                    : <Mic size={23}/>}
                        </button>
                    </div>

                </div>
            )}

        </section>
    );
}







