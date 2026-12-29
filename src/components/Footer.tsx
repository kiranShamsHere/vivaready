import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="vr-footer">
      <div className="vr-container vr-footer-inner">
        <p className="m-0">VivaReady. Built by Kiran Shams.</p>
        <div className="flex items-center gap-5">
          <Link
            to="/home"
            className="text-[#465B51] hover:text-[#0F2E24] no-underline min-h-[44px] inline-flex items-center"
          >
            Home
          </Link>
          <Link
            to="/practice"
            className="text-[#465B51] hover:text-[#0F2E24] no-underline min-h-[44px] inline-flex items-center"
          >
            Practice
          </Link>
        </div>
      </div>
    </footer>
  );
}
