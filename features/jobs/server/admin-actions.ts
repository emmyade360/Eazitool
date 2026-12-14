'use server';

import { cookies } from 'next/headers';
import { refresh } from 'next/cache';
import { ADMIN_SESSION_COOKIE, hasAdminSession } from '@/lib/admin-auth';
import { isPostedJobId } from '../logic/posted';
import { reviewJob, type ReviewDecision } from './posted-store';

const DECISIONS: ReviewDecision[] = ['approve', 'reject', 'remove'];

/**
 * The admin approves, rejects or takes down a job from /admin/jobs. The
 * session is checked here, not only when the page renders: anyone can send
 * this request.
 */
export async function reviewPostedJob(formData: FormData): Promise<void> {
  const session = (await cookies()).get(ADMIN_SESSION_COOKIE)?.value;
  if (!hasAdminSession(session)) throw new Error('Not signed in.');

  const id = String(formData.get('id') ?? '');
  const decision = String(formData.get('decision') ?? '') as ReviewDecision;
  if (!isPostedJobId(id) || !DECISIONS.includes(decision)) throw new Error('Invalid request.');
  const note = String(formData.get('note') ?? '');

  await reviewJob(id, decision, note || null);
  refresh();
}
