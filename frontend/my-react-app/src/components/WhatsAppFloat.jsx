import { useLocation } from 'react-router-dom';
import { FaWhatsapp } from 'react-icons/fa';

const WHATSAPP_NUMBER = '919003324560';

function getPrefilledMessage(pathname) {
  if (pathname.startsWith('/application-form')) {
    return 'Hi LevelUp, I have a question while filling out the admission application form.';
  }
  if (pathname.startsWith('/colleges')) {
    return 'Hi LevelUp, I need guidance comparing colleges and courses in Tamil Nadu.';
  }
  if (pathname.startsWith('/courses')) {
    return 'Hi LevelUp, I would like advice on selecting the best degree course for my career.';
  }
  if (pathname.startsWith('/my-applications') || pathname.startsWith('/applications')) {
    return 'Hi LevelUp, I would like an update on my admission application.';
  }
  return "Hi LevelUp, I'd like free admission counselling guidance.";
}

function WhatsAppFloat() {
  const { pathname } = useLocation();
  if (pathname.startsWith('/admin')) return null;

  const message = encodeURIComponent(getPrefilledMessage(pathname));
  const href = `https://wa.me/${WHATSAPP_NUMBER}?text=${message}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with LevelUp on WhatsApp (+91 90033 24560)"
      className="no-print group fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 focus-visible:outline-none"
    >
      <span className="hidden sm:inline-flex items-center rounded-full bg-[#081b2f] text-white text-xs font-bold px-3.5 py-2 shadow-lg border border-white/10 opacity-0 translate-x-2 pointer-events-none group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0 transition-all duration-200 whitespace-nowrap">
        Chat on WhatsApp · <span className="text-amber-300 ml-1 tabular-nums">+91 90033 24560</span>
      </span>

      <span className="relative w-14 h-14 rounded-full bg-[#25D366] hover:bg-[#1ebe5d] text-white flex items-center justify-center shadow-[0_14px_30px_-8px_rgba(37,211,102,0.65)] ring-4 ring-white/90 transition-transform duration-200 group-hover:scale-105 active:scale-95">
        <FaWhatsapp className="text-[28px]" aria-hidden="true" />
      </span>
    </a>
  );
}

export default WhatsAppFloat;
