import Navbar from '../components/Navbar.jsx';
import Hero from '../components/Hero.jsx';
import About from '../components/About.jsx';
import Features from '../components/Features.jsx';
import Connect from '../components/Connect.jsx';
import CallToAction from '../components/CallToAction.jsx';
import Footer from '../components/Footer.jsx';

export default function LandingPage({ onLogin, onGetStarted }) {
  return (
    <>
      <Navbar onLogin={onLogin} onGetStarted={onGetStarted} />
      <main>
        <Hero onStartPlaying={onGetStarted} />
        <About />
        <Features onJoin={onGetStarted} />
        <Connect onJoin={onGetStarted} />
        <CallToAction onJoin={onGetStarted} />
      </main>
      <Footer onJoin={onGetStarted} />
    </>
  );
}
