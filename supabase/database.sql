BEGIN;

-- ==========================================
-- 1. CUSTOMER PROFILES
-- ==========================================

CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    phone TEXT,
    avatar_url TEXT,
    role TEXT NOT NULL DEFAULT 'customer'
        CHECK (role IN ('customer', 'admin')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, phone)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', 'Customer'),
        NEW.raw_user_meta_data->>'phone'
    )
    ON CONFLICT (id) DO NOTHING;

    RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_user();

-- Create profiles for existing accounts

INSERT INTO public.profiles (id, full_name, phone)
SELECT
    id,
    COALESCE(raw_user_meta_data->>'full_name', 'Customer'),
    raw_user_meta_data->>'phone'
FROM auth.users
ON CONFLICT (id) DO NOTHING;

-- ==========================================
-- 2. ADMIN VERIFICATION
-- ==========================================

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = auth.uid()
        AND role = 'admin'
    );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- ==========================================
-- 3. HOMEPAGE TEMPLATES
-- ==========================================

CREATE TABLE public.templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    description TEXT,
    image_url TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==========================================
-- 4. UMRAH PACKAGES
-- ==========================================

CREATE TABLE public.packages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    description TEXT,
    price NUMERIC(12,2) CHECK (price >= 0),
    duration TEXT,
    makkah_hotel TEXT,
    madinah_hotel TEXT,
    image_url TEXT,
    inclusions TEXT[],
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==========================================
-- 5. INDIVIDUAL UMRAH QUOTATION REQUESTS
-- ==========================================

CREATE TABLE public.quotations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    customer_id UUID NOT NULL
        REFERENCES public.profiles(id) ON DELETE CASCADE,

    full_name TEXT NOT NULL,
    phone TEXT NOT NULL,

    departure_city TEXT,
    departure_date DATE,
    return_date DATE,

    adults INTEGER DEFAULT 1 CHECK (adults >= 1),
    children INTEGER DEFAULT 0 CHECK (children >= 0),
    infants INTEGER DEFAULT 0 CHECK (infants >= 0),

    travel_type TEXT DEFAULT 'individual'
        CHECK (travel_type IN ('individual', 'group')),

    package_type TEXT,
    makkah_hotel TEXT,
    madinah_hotel TEXT,

    makkah_nights INTEGER CHECK (makkah_nights >= 0),
    madinah_nights INTEGER CHECK (madinah_nights >= 0),

    room_type TEXT,

    flight_required BOOLEAN DEFAULT TRUE,
    visa_required BOOLEAN DEFAULT TRUE,
    meals_required BOOLEAN DEFAULT TRUE,
    transport_required BOOLEAN DEFAULT TRUE,
    ziyarat_required BOOLEAN DEFAULT TRUE,

    estimated_budget NUMERIC(12,2)
        CHECK (estimated_budget >= 0),

    additional_requirements TEXT,

    quotation_amount NUMERIC(12,2)
        CHECK (quotation_amount >= 0),

    admin_reply TEXT,
    quotation_file_url TEXT,

    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (
            status IN (
                'pending',
                'reviewing',
                'quoted',
                'accepted',
                'rejected',
                'completed'
            )
        ),

    created_at TIMESTAMPTZ DEFAULT NOW(),

    CHECK (
        return_date IS NULL
        OR departure_date IS NULL
        OR return_date >= departure_date
    )
);

-- ==========================================
-- 6. TOUR GROUPS
-- ==========================================

CREATE TABLE public.tours (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    description TEXT,
    tour_date DATE,
    cover_image TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==========================================
-- 7. TOUR PHOTOS AND VIDEOS
-- ==========================================

CREATE TABLE public.tour_media (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    tour_id UUID NOT NULL
        REFERENCES public.tours(id) ON DELETE CASCADE,

    media_type TEXT NOT NULL
        CHECK (media_type IN ('image', 'video')),

    media_url TEXT NOT NULL,
    caption TEXT,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==========================================
-- 8. WHATSAPP-STYLE ANNOUNCEMENTS
-- ==========================================

CREATE TABLE public.announcements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT,
    message TEXT NOT NULL,
    image_url TEXT,
    video_url TEXT,
    attachment_url TEXT,
    is_pinned BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==========================================
-- 9. PRIVATE CUSTOMER MESSAGES
-- ==========================================

CREATE TABLE public.messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    customer_id UUID NOT NULL
        REFERENCES public.profiles(id) ON DELETE CASCADE,

    sender_id UUID NOT NULL
        REFERENCES public.profiles(id) ON DELETE CASCADE,

    message TEXT NOT NULL
        CHECK (length(message) <= 5000),

    attachment_url TEXT,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==========================================
-- 10. NOTIFICATIONS
-- ==========================================

CREATE TABLE public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    customer_id UUID NOT NULL
        REFERENCES public.profiles(id) ON DELETE CASCADE,

    title TEXT NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==========================================
-- 11. APPLICATION SETTINGS
-- ==========================================

CREATE TABLE public.settings (
    id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),

    business_name TEXT DEFAULT 'Al Makki Products & Services',
    logo_url TEXT,

    primary_color TEXT DEFAULT '#075032',
    secondary_color TEXT DEFAULT '#d4af37',

    whatsapp_number TEXT,
    secondary_phone TEXT,
    email TEXT,
    address TEXT,
    whatsapp_group TEXT,

    updated_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO public.settings (id, whatsapp_group)
VALUES (
    1,
    'https://chat.whatsapp.com/EkmBaYGSTfO3mRGJGi7xqt?s=cl&p=a&mlu=4&ilr=4&iam=2'
);

-- ==========================================
-- 12. ENABLE ROW LEVEL SECURITY
-- ==========================================

DO $$
DECLARE
    t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'profiles',
        'templates',
        'packages',
        'quotations',
        'tours',
        'tour_media',
        'announcements',
        'messages',
        'notifications',
        'settings'
    ]
    LOOP
        EXECUTE format(
            'ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',
            t
        );

        EXECUTE format(
            'REVOKE ALL ON public.%I FROM anon, authenticated',
            t
        );
    END LOOP;
END;
$$;

-- ==========================================
-- 13. PROFILE SECURITY
-- ==========================================

CREATE POLICY "Read own profile"
ON public.profiles
FOR SELECT TO authenticated
USING (
    id = auth.uid()
    OR public.is_admin()
);

CREATE POLICY "Update own profile"
ON public.profiles
FOR UPDATE TO authenticated
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

GRANT SELECT ON public.profiles TO authenticated;

GRANT UPDATE (full_name, phone, avatar_url)
ON public.profiles TO authenticated;

-- ==========================================
-- 14. HOMEPAGE CONTENT SECURITY
-- ==========================================

DO $$
DECLARE
    t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'templates',
        'packages',
        'tours',
        'announcements'
    ]
    LOOP
        EXECUTE format(
            'CREATE POLICY "Read active content"
             ON public.%I
             FOR SELECT TO authenticated
             USING (is_active = TRUE OR public.is_admin())',
            t
        );

        EXECUTE format(
            'CREATE POLICY "Admin manages content"
             ON public.%I
             FOR ALL TO authenticated
             USING (public.is_admin())
             WITH CHECK (public.is_admin())',
            t
        );

        EXECUTE format(
            'GRANT SELECT, INSERT, UPDATE, DELETE
             ON public.%I TO authenticated',
            t
        );
    END LOOP;
END;
$$;

-- ==========================================
-- 15. TOUR MEDIA SECURITY
-- ==========================================

CREATE POLICY "Read tour media"
ON public.tour_media
FOR SELECT TO authenticated
USING (
    public.is_admin()
    OR EXISTS (
        SELECT 1 FROM public.tours
        WHERE tours.id = tour_media.tour_id
        AND tours.is_active = TRUE
    )
);

CREATE POLICY "Admin manages tour media"
ON public.tour_media
FOR ALL TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.tour_media TO authenticated;

-- ==========================================
-- 16. QUOTATION SECURITY
-- ==========================================

CREATE POLICY "Customers create requests"
ON public.quotations
FOR INSERT TO authenticated
WITH CHECK (
    customer_id = auth.uid()
    AND status = 'pending'
    AND quotation_amount IS NULL
    AND admin_reply IS NULL
    AND quotation_file_url IS NULL
);

CREATE POLICY "Customers read own requests"
ON public.quotations
FOR SELECT TO authenticated
USING (
    customer_id = auth.uid()
    OR public.is_admin()
);

CREATE POLICY "Admin manages quotations"
ON public.quotations
FOR ALL TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.quotations TO authenticated;

-- Accept or reject quotations securely

CREATE OR REPLACE FUNCTION public.respond_to_quotation(
    quotation_id UUID,
    response TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF response IS NULL
       OR response NOT IN ('accepted', 'rejected') THEN
        RAISE EXCEPTION 'Invalid response';
    END IF;

    UPDATE public.quotations
    SET status = response
    WHERE id = quotation_id
    AND customer_id = auth.uid()
    AND status = 'quoted';

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Quotation unavailable';
    END IF;
END;
$$;

REVOKE ALL ON FUNCTION
public.respond_to_quotation(UUID, TEXT) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION
public.respond_to_quotation(UUID, TEXT) TO authenticated;

-- ==========================================
-- 17. PRIVATE MESSAGE SECURITY
-- ==========================================

CREATE POLICY "Read private messages"
ON public.messages
FOR SELECT TO authenticated
USING (
    customer_id = auth.uid()
    OR public.is_admin()
);

CREATE POLICY "Send private messages"
ON public.messages
FOR INSERT TO authenticated
WITH CHECK (
    sender_id = auth.uid()
    AND is_read = FALSE
    AND (
        customer_id = auth.uid()
        OR public.is_admin()
    )
);

GRANT SELECT, INSERT
ON public.messages TO authenticated;

CREATE OR REPLACE FUNCTION public.mark_message_read(
    message_id UUID
)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
    UPDATE public.messages
    SET is_read = TRUE
    WHERE id = message_id
    AND sender_id <> auth.uid()
    AND (
        customer_id = auth.uid()
        OR public.is_admin()
    );
$$;

REVOKE ALL ON FUNCTION
public.mark_message_read(UUID) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION
public.mark_message_read(UUID) TO authenticated;

-- ==========================================
-- 18. NOTIFICATION SECURITY
-- ==========================================

CREATE POLICY "Read own notifications"
ON public.notifications
FOR SELECT TO authenticated
USING (
    customer_id = auth.uid()
    OR public.is_admin()
);

CREATE POLICY "Mark own notifications read"
ON public.notifications
FOR UPDATE TO authenticated
USING (customer_id = auth.uid())
WITH CHECK (customer_id = auth.uid());

CREATE POLICY "Admin sends notifications"
ON public.notifications
FOR INSERT TO authenticated
WITH CHECK (public.is_admin());

GRANT SELECT, INSERT
ON public.notifications TO authenticated;

GRANT UPDATE (is_read)
ON public.notifications TO authenticated;

-- ==========================================
-- 19. SETTINGS SECURITY
-- ==========================================

CREATE POLICY "Read application settings"
ON public.settings
FOR SELECT TO authenticated
USING (TRUE);

CREATE POLICY "Admin manages settings"
ON public.settings
FOR ALL TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.settings TO authenticated;

-- ==========================================
-- 20. FREE STORAGE BUCKETS
-- ==========================================

INSERT INTO storage.buckets (
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
)
VALUES
(
    'templates',
    'templates',
    FALSE,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
),
(
    'tour-photos',
    'tour-photos',
    FALSE,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
),
(
    'tour-videos',
    'tour-videos',
    FALSE,
    20971520,
    ARRAY['video/mp4', 'video/webm']
),
(
    'announcements',
    'announcements',
    FALSE,
    20971520,
    ARRAY[
        'image/jpeg',
        'image/png',
        'image/webp',
        'video/mp4',
        'application/pdf'
    ]
),
(
    'quotation-files',
    'quotation-files',
    FALSE,
    5242880,
    ARRAY['application/pdf']
),
(
    'chat-attachments',
    'chat-attachments',
    FALSE,
    5242880,
    ARRAY[
        'image/jpeg',
        'image/png',
        'image/webp',
        'application/pdf'
    ]
),
(
    'branding',
    'branding',
    FALSE,
    2097152,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- ==========================================
-- 21. STORAGE SECURITY
-- ==========================================

CREATE POLICY "Read shared promotional files"
ON storage.objects
FOR SELECT TO authenticated
USING (
    bucket_id IN (
        'templates',
        'tour-photos',
        'tour-videos',
        'announcements',
        'branding'
    )
);

CREATE POLICY "Admin manages application files"
ON storage.objects
FOR ALL TO authenticated
USING (
    public.is_admin()
    AND bucket_id IN (
        'templates',
        'tour-photos',
        'tour-videos',
        'announcements',
        'quotation-files',
        'chat-attachments',
        'branding'
    )
)
WITH CHECK (
    public.is_admin()
    AND bucket_id IN (
        'templates',
        'tour-photos',
        'tour-videos',
        'announcements',
        'quotation-files',
        'chat-attachments',
        'branding'
    )
);

CREATE POLICY "Read own private attachments"
ON storage.objects
FOR SELECT TO authenticated
USING (
    bucket_id IN ('quotation-files', 'chat-attachments')
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
);

CREATE POLICY "Upload own chat attachments"
ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
    bucket_id = 'chat-attachments'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
);

-- ==========================================
-- 22. REALTIME FEATURES
-- ==========================================

DO $$
DECLARE
    t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'messages',
        'announcements',
        'notifications',
        'quotations',
        'templates',
        'tours',
        'tour_media',
        'packages'
    ]
    LOOP
        IF NOT EXISTS (
            SELECT 1
            FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime'
            AND schemaname = 'public'
            AND tablename = t
        ) THEN
            EXECUTE format(
                'ALTER PUBLICATION supabase_realtime
                 ADD TABLE public.%I',
                t
            );
        END IF;
    END LOOP;
END;
$$;

-- ==========================================
-- 23. AUTOMATIC QUOTATION NOTIFICATIONS
-- ==========================================

CREATE OR REPLACE FUNCTION public.notify_quotation_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF NEW.status IS DISTINCT FROM OLD.status
       OR NEW.quotation_amount IS DISTINCT FROM OLD.quotation_amount
       OR NEW.admin_reply IS DISTINCT FROM OLD.admin_reply THEN

        INSERT INTO public.notifications (
            customer_id,
            title,
            message
        )
        VALUES (
            NEW.customer_id,
            'Umrah Quotation Update',
            'Your Umrah quotation has been updated. Status: '
            || NEW.status
        );

    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER quotation_update_notification
AFTER UPDATE ON public.quotations
FOR EACH ROW
EXECUTE FUNCTION public.notify_quotation_update();

-- ==========================================
-- 24. DATABASE INDEXES
-- ==========================================

CREATE INDEX quotations_customer_idx
ON public.quotations(customer_id, created_at DESC);

CREATE INDEX messages_customer_idx
ON public.messages(customer_id, created_at DESC);

CREATE INDEX notifications_customer_idx
ON public.notifications(customer_id, created_at DESC);

CREATE INDEX tour_media_tour_idx
ON public.tour_media(tour_id);

CREATE INDEX announcements_created_idx
ON public.announcements(created_at DESC);

-- ==========================================
-- 25. DEFAULT RAMZAN PACKAGES
-- ==========================================

INSERT INTO public.packages (
    name,
    price,
    duration,
    description
)
VALUES
(
    'Semi-Economy',
    170000,
    '20 Days / Full Ramzan 33 Days',
    'Approximate price +/- subject to final quotation.'
),
(
    'Deluxe',
    190000,
    '20 Days / Full Ramzan 33 Days',
    'Approximate price +/- subject to final quotation.'
),
(
    'Luxury',
    250000,
    '20 Days / Full Ramzan 33 Days',
    'Approximate price +/- subject to final quotation.'
),
(
    'Luxury Plus',
    290000,
    '20 Days / Full Ramzan 33 Days',
    'Approximate price +/- subject to final quotation.'
);

-- ==========================================
-- 26. DEFAULT HOMEPAGE MESSAGE
-- ==========================================

INSERT INTO public.announcements (
    title,
    message,
    is_pinned
)
VALUES (
    'Welcome to Al Makki',
    'Book your customized Umrah. Choose your own hotels, dates and travel requirements. Request your personalized quotation.',
    TRUE
);

COMMIT;

-- Verify database tables

SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

