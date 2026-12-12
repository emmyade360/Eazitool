'use client';

import { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { TextAreaField } from '@/components/ui/Field';
import { hasReviewedToday, markReviewed } from '@/lib/review-gate';

interface ReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (review: { rating: number; comment: string; documentType: string }) => Promise<void>;
  documentType: string;
}

export function ReviewModal({ isOpen, onClose, onSubmit, documentType }: ReviewModalProps) {
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [blockedForToday, setBlockedForToday] = useState(false);
  const [error, setError] = useState('');

  // Auto-dismiss if this tool was already reviewed today
  useEffect(() => {
    if (!isOpen) {
      setBlockedForToday(false);
      setError('');
      return;
    }

    const alreadyReviewed = hasReviewedToday(documentType);
    setBlockedForToday(alreadyReviewed);
    if (alreadyReviewed) {
      onClose();
    }
  }, [isOpen, documentType, onClose]);

  // Don't render if not open or already reviewed (second open same day)
  if (!isOpen || blockedForToday) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating === 0) return;

    setSubmitting(true);
    setError('');
    try {
      await onSubmit({ rating, comment, documentType });
      markReviewed(documentType);
      setRating(0);
      setHovered(0);
      setComment('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save feedback. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSkip = () => {
    markReviewed(documentType);
    setRating(0);
    setHovered(0);
    setComment('');
    onClose();
  };

  const ratingLabels: Record<number, string> = {
    1: 'Poor',
    2: 'Fair',
    3: 'Good',
    4: 'Great',
    5: 'Excellent',
  };

  return (
    <Dialog open onClose={handleSkip} title="Help us improve" description="What can we do to better your experience?" className="max-w-md">
      <form onSubmit={handleSubmit} className="p-5">
        <fieldset className="mb-5">
          <legend className="mb-3 block text-sm font-semibold text-slate-700">How would you rate this tool?</legend>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                onMouseEnter={() => setHovered(star)}
                onMouseLeave={() => setHovered(0)}
                className="rounded-lg p-0.5 transition-transform hover:scale-110"
                aria-label={`Rate ${star} out of 5`}
                aria-pressed={rating === star}
              >
                <Star
                  className={`h-9 w-9 transition-colors ${star <= (hovered || rating) ? 'fill-orange-400 text-orange-400' : 'fill-slate-200 text-slate-200'}`}
                  aria-hidden
                />
              </button>
            ))}
            {(hovered || rating) > 0 && (
              <span className="ml-2 text-sm font-semibold text-orange-500">{ratingLabels[hovered || rating]}</span>
            )}
          </div>
        </fieldset>

        <TextAreaField
          label="Tell us more"
          hint="optional"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={3}
          maxLength={500}
          placeholder="Any suggestions or feedback to help us improve..."
          className="mb-6"
        />

        {error && (
          <p role="alert" className="mb-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={handleSkip}>
            Skip
          </Button>
          <Button type="submit" className="flex-1" disabled={rating === 0} loading={submitting} loadingText="Sending...">
            Submit feedback
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
