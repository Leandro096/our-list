import { redirect } from 'next/navigation';

// There is no public landing page: "/" sends people to the dashboard.
// The proxy redirects anonymous visitors from there to /auth/login.
export default function Page() {
  redirect('/dashboard');
}
