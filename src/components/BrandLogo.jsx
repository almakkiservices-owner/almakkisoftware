export default function BrandLogo({ size = 100 }) {
    return (
        <img
            src="/logo.png"
            alt="Al Makki Products & Services"
            width={size}
            className="almakki-brand-logo"
            decoding="async"
        />
    );
}
