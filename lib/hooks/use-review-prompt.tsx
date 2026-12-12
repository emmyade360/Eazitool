'use client';

import { createElement, useCallback, useState } from 'react';
import dynamic from 'next/dynamic';
import { submitReview } from '@/lib/reviews';

const ReviewModal = dynamic(() => import('@/components/tool/ReviewModal').then((m) => m.ReviewModal), { ssr: false });

/**
 * The rating prompt for a tool. Render `reviewModal` once; call `promptReview`
 * after the person has their file (on download, never over the result).
 * Once-per-day gating per tool lives in ReviewModal.
 */
export function useReviewPrompt() {
  const [isOpen, setIsOpen] = useState(false);
  const [documentType, setDocumentType] = useState('');

  const promptReview = useCallback((docType: string) => {
    setDocumentType(docType);
    setIsOpen(true);
  }, []);

  const close = useCallback(() => setIsOpen(false), []);

  const onSubmit = useCallback(async (review: { rating: number; comment: string; documentType: string }) => {
    await submitReview({
      document_type: review.documentType,
      rating: review.rating,
      comment: review.comment || undefined,
    });
    setIsOpen(false);
  }, []);

  const reviewModal = isOpen ? createElement(ReviewModal, { isOpen, onClose: close, onSubmit, documentType }) : null;

  return { promptReview, reviewModal };
}
