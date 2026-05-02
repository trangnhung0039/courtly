import { redirect } from 'next/navigation';

/** Đường dẫn cũ — gộp vào /branches?view=map */
export default function BranchesMapRedirectPage() {
  redirect('/branches?view=map');
}
