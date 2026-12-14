import { AdminNav } from '@/features/admin/ui/AdminNav';
import { AdminSignIn, adminSignedIn } from '@/features/admin/ui/AdminAccess';
import { recentReviews } from '@/lib/feedback-store';
import { getTool } from '@/lib/tools/registry';

export const metadata = { title: 'Feedback inbox' };
const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'Africa/Lagos' });

export default async function AdminFeedbackPage() {
  if (!(await adminSignedIn())) return <AdminSignIn />;
  const reviews = await recentReviews().catch(() => null);
  return (
    <>
      <AdminNav current="feedback" />
      <h1 className="text-3xl font-bold text-slate-900">Feedback inbox</h1>
      {reviews?.length ? (
        <>
          <p className="my-3 text-sm text-slate-600">
            Average {(reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)} / 5 across the latest {reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}.
          </p>
          <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white px-4">
            {reviews.map((review) => (
              <li key={review.id} className="py-4">
                <p className="flex flex-wrap items-baseline gap-x-3">
                  <strong>{getTool(review.documentType)?.title ?? review.documentType}</strong>
                  <span className="font-semibold text-amber-700">{review.rating} / 5</span>
                  <time className="text-sm text-slate-500" dateTime={review.createdAt}>{date.format(new Date(review.createdAt))}</time>
                </p>
                {review.comment && <p className="mt-1 whitespace-pre-wrap break-words text-sm">{review.comment}</p>}
                {review.userEmail && <p className="mt-1 break-all text-sm text-slate-600">{review.userEmail}</p>}
              </li>
            ))}
          </ul>
        </>
      ) : <p role="status" className="mt-4 text-sm text-slate-600">{reviews ? 'No feedback has been submitted yet.' : 'Feedback is unavailable.'}</p>}
    </>
  );
}
