import BrandLogo from "../components/BrandLogo";
import {
    Plane, FileText, Images, MessageCircle,
    Megaphone, UserRound, House, BriefcaseBusiness
} from "lucide-react";

export default function GuestHome() {

    const services = [
        ["Umrah Packages", Plane],
        ["Customized Umrah", FileText],
        ["Tour Gallery", Images],
        ["Announcements", Megaphone],
        ["Messages", MessageCircle],
        ["Other Services", BriefcaseBusiness]
    ];

    return (
        <div className="guest-home">

            <header className="guest-header">
                <div><BrandLogo size={130}/></div>
                <UserRound size={27}/>
            </header>

            <main className="guest-content">

                <section className="guest-banner">
                    <span>RAMZAN UMRAH</span>
                    <h1>Your Journey Begins Here</h1>
                    <p>
                        Customized Umrah Packages,
                        Travel & Professional Services
                    </p>
                </section>

                <h2>Explore Our Services</h2>

                <div className="guest-services">
                    {services.map(([name, Icon]) => (
                        <div className="guest-service" key={name}>
                            <Icon size={32}/>
                            <h3>{name}</h3>
                        </div>
                    ))}
                </div>

                <h2>Ramzan Umrah Packages</h2>

                <div className="guest-services">
                    {[
                        ["Semi-Economy", "1,70,000"],
                        ["Deluxe", "1,90,000"],
                        ["Luxury", "2,50,000"],
                        ["Luxury Plus", "2,90,000"]
                    ].map(([name, price]) => (
                        <div className="guest-service" key={name}>
                            <Plane size={25}/>
                            <h3>{name}</h3>
                            <strong>Rs. {price} +/-</strong>
                        </div>
                    ))}
                </div>

            </main>

            <footer className="guest-bottom-nav">
                <div><House/><span>Home</span></div>
                <div><Plane/><span>Packages</span></div>
                <div><MessageCircle/><span>Chat</span></div>
                <div><UserRound/><span>Profile</span></div>
            </footer>

        </div>
    );
}


