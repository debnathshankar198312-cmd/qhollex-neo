import { useState } from 'react';
import { Copy, MessageSquareHeart, Send, Star, X } from 'lucide-react';
import { copyToClipboard } from '../lib/exporters';
import type { FeedbackEntry } from '../types';

interface FeedbackModalProps {
  open: boolean;
  onClose: () => void;
  entries: FeedbackEntry[];
  onSubmit: (entry: Omit<FeedbackEntry, 'id' | 'date'>) => void;
  onNotify: (msg: string) => void;
}

export function FeedbackModal({ open, onClose, entries, onSubmit, onNotify }: FeedbackModalProps) {
  const [category, setCategory] = useState('General feedback');
  const [rating, setRating] = useState(5);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  if (!open) return null;

  const handleSubmit = () => {
    if (!message.trim()) {
      onNotify('Please write a short message first.');
      return;
    }
    const finalSubject = subject.trim() || `${category} — Qholax Neo`;
    onSubmit({ category, rating, subject: finalSubject, message: message.trim() });
    setSubject('');
    setMessage('');
    onNotify('Feedback saved locally.');
  };

  const handleCopy = () => {
    const body = `Category: ${category}\nRating: ${rating}/5\nSubject: ${subject || category}\n\n${message}`;
    copyToClipboard(body);
    onNotify('Copied feedback to clipboard.');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05060F]/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[86vh] flex flex-col rounded-xl bg-white dark:bg-[#0E0E1A]/95 border border-[#DFDCEB] dark:border-[#2B2848] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[#DFDCEB] dark:border-[#1F1E36] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <MessageSquareHeart className="w-4 h-4 text-[#7C3AED] dark:text-[#A78BFA]" />
            <h2 className="font-display font-semibold text-sm text-[#171625] dark:text-[#F1F0F8]">
              Feedback
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#6D6985] hover:bg-[#EAE8F5] dark:hover:bg-[#1D1B33] cursor-pointer"
            aria-label="Close Feedback"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-[#3C3854] dark:text-[#C9C6E0] mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-md bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] focus:outline-none focus:border-[#8B5CF6]"
              >
                <option value="General feedback">General feedback</option>
                <option value="Bug report">Bug report</option>
                <option value="Feature request">Feature request</option>
                <option value="Interface design">Interface design</option>
              </select>
            </div>
            <div>
              <span className="block font-medium text-[#3C3854] dark:text-[#C9C6E0] mb-1">
                Rating
              </span>
              <div className="flex items-center gap-1 py-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="p-0.5 cursor-pointer"
                    aria-label={`Rate ${star} stars`}
                  >
                    <Star
                      className={`w-5 h-5 transition-colors ${
                        star <= rating
                          ? 'fill-[#A78BFA] text-[#A78BFA]'
                          : 'text-[#C4BFE0] dark:text-[#3E3966]'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block font-medium text-[#3C3854] dark:text-[#C9C6E0] mb-1">
              Subject
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Short summary"
              className="w-full px-3 py-2 rounded-md bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] focus:outline-none focus:border-[#8B5CF6]"
            />
          </div>

          <div>
            <label className="block font-medium text-[#3C3854] dark:text-[#C9C6E0] mb-1">
              Message
            </label>
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Share suggestions, bugs, or workflow improvements..."
              className="w-full p-3 rounded-md bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] focus:outline-none focus:border-[#8B5CF6] resize-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSubmit}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-medium cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Save feedback</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-md bg-[#EAE8F5] dark:bg-[#19182E] hover:bg-[#DDD9F0] dark:hover:bg-[#242240] font-medium cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </button>
          </div>

          {entries.length > 0 && (
            <div className="pt-3 border-t border-[#DFDCEB] dark:border-[#1F1E36] space-y-2">
              <div className="font-medium text-[#3C3854] dark:text-[#C9C6E0]">Recent entries</div>
              {entries.slice(0, 4).map((entry) => (
                <div
                  key={entry.id}
                  className="p-3 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848]"
                >
                  <div className="flex items-center justify-between text-[11px] text-[#6D6985]">
                    <span>{entry.category} · {entry.rating}/5</span>
                    <span>{entry.date}</span>
                  </div>
                  <div className="font-medium text-[#171625] dark:text-[#F1F0F8] mt-1">{entry.subject}</div>
                  <div className="text-[#55526B] dark:text-[#9D9AB5] mt-0.5 line-clamp-2">{entry.message}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
