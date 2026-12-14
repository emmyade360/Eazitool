import { redirect } from 'next/navigation';

/** Jobs start with remote work, the kind most open to applicants in Nigeria. */
export default function JobsIndex() {
  redirect('/jobs/remote');
}
