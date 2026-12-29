import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, ChevronUp } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import ExaminerOrb from '../components/ExaminerOrb';

const STEPS = [
  {
    number: '01',
    title: 'Add your material',
    description: 'Upload PDF or TXT notes, or just type a subject.',
  },
  {
    number: '02',
    title: 'Answer out loud',
    description: 'The examiner asks one question at a time and follows up.',
  },
  {
    number: '03',
    title: 'See your report',
    description: 'Get scores, tips and topics to revise.',
  },
];

const FEATURES = [
  {
    title: 'Voice and text',
    line: 'Speak through your mic with live transcript, or type your answer anytime.',
  },
  {
    title: 'Questions from your notes',
    line: 'Attach PDF or TXT handouts up to 3 MB so every question fits your syllabus.',
  },
  {
    title: 'Friendly, normal or strict examiner',
    line: 'Match the room mood you want to rehearse before exam day.',
  },
  {
    title: 'English or Roman Urdu',
    line: 'Practise in the language that feels most natural when you explain concepts.',
  },
];

const TIPS = [
  'Start with the definition, then give an example.',
  "If you don't know, say what you do know.",
  'Pause before answering. It is not a race.',
];

const FAQS = [
  {
    question: 'Is my material saved?',
    answer:
      "This app does not store it. It is sent to Google's Gemini to create questions.",
  },
  {
    question: 'Which browser works best?',
    answer: 'Chrome, for voice input.',
  },
  {
    question: 'Can I type instead?',
    answer: 'Yes, at any time.',
  },
];

export default function HomePage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const location = useLocation();

  useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.slice(1);
    const target = document.getElementById(id);
    if (target) {
      window.setTimeout(() => {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }, [location.hash]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7F2] text-[#14241D]">
      <Navbar />

      <main className="flex-1">
        {/* Hero */}
        <section className="vr-hero">
          <div className="vr-container vr-hero-grid">
            <div>
              <p className="vr-hero-kicker">Calm oral exam practice · Voice or text</p>
              <h1 className="vr-hero-title">
                Walk into your viva already warmed up
              </h1>
              <p className="vr-hero-text">
                Upload your class notes, answer out loud and find your weak spots
                before your teacher does.
              </p>
              <div className="vr-hero-actions">
                <Link to="/practice" className="vr-btn vr-btn-primary">
                  Start viva
                </Link>
                <a href="#how-it-works" className="vr-btn vr-btn-outline">
                  See how it works
                </a>
              </div>
            </div>

            <div className="vr-hero-visual">
              <div className="vr-hero-orb-box">
                <ExaminerOrb
                  state="speaking"
                  showQuestionMarks
                  label="Examiner orb asking What is a deadlock?"
                />
              </div>
              <div className="vr-sample-bubble">
                <span className="vr-sample-bubble-label">Sample examiner question</span>
                <p className="vr-sample-bubble-text">What is a deadlock?</p>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="vr-section scroll-mt-20">
          <div className="vr-container">
            <div className="vr-section-header">
              <p className="vr-section-eyebrow">How it works</p>
              <h2 className="vr-section-title">Three calm steps to exam readiness</h2>
            </div>

            <div className="vr-steps-grid">
              {STEPS.map((step) => (
                <article key={step.number} className="vr-step-card">
                  <span className="vr-step-num tabular-nums">{step.number}</span>
                  <h3 className="vr-step-title">{step.title}</h3>
                  <p className="vr-step-desc">{step.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="vr-section">
          <div className="vr-container">
            <div className="vr-section-header">
              <p className="vr-section-eyebrow">Inside the practice room</p>
              <h2 className="vr-section-title">Built around how university vivas work</h2>
            </div>

            <div className="vr-features-grid">
              {FEATURES.map((feature) => (
                <div key={feature.title} className="vr-feature-item">
                  <h3 className="vr-feature-title">{feature.title}</h3>
                  <p className="vr-feature-line">{feature.line}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Tips */}
        <section id="tips" className="vr-section scroll-mt-20">
          <div className="vr-container">
            <div className="vr-section-header">
              <p className="vr-section-eyebrow">Before you speak</p>
              <h2 className="vr-section-title">Three habits that calm the room</h2>
            </div>

            <div className="vr-tips-list">
              {TIPS.map((tip) => (
                <div key={tip} className="vr-tip-card">
                  <p className="vr-tip-text">{tip}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="vr-section scroll-mt-20">
          <div className="vr-container">
            <div className="vr-section-header">
              <p className="vr-section-eyebrow">FAQ</p>
              <h2 className="vr-section-title">Common questions</h2>
            </div>

            <div className="vr-faq-list">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.question} className="vr-faq-item">
                    <button
                      type="button"
                      className="vr-faq-btn"
                      aria-expanded={isOpen}
                      aria-controls={`faq-panel-${idx}`}
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                    >
                      <span>{item.question}</span>
                      {isOpen ? (
                        <ChevronUp size={20} className="shrink-0" aria-hidden="true" />
                      ) : (
                        <ChevronDown size={20} className="shrink-0" aria-hidden="true" />
                      )}
                    </button>
                    {isOpen && (
                      <p id={`faq-panel-${idx}`} className="vr-faq-answer">
                        {item.answer}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Final Banner */}
        <section className="vr-banner-section">
          <div className="vr-container">
            <div className="vr-final-banner">
              <h2 className="vr-final-banner-title">
                Your next viva can feel familiar.
              </h2>
              <Link to="/practice" className="vr-btn vr-btn-amber">
                Practise now
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
