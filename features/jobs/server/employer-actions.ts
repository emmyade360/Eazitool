'use server';

import { refresh } from 'next/cache';
import { isPostedJobId } from '../logic/posted';
import { closeJobAsEmployer } from './posted-store';

/** The employer closes their own job from its private status page. */
export async function closeOwnJob(formData: FormData): Promise<void> {
  const id = String(formData.get('id') ?? '');
  const key = String(formData.get('key') ?? '');
  if (!isPostedJobId(id) || !key) return;
  await closeJobAsEmployer(id, key);
  refresh();
}
