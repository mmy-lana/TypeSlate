import { Link } from 'react-router-dom';
import { Text } from '../atoms/Text';

/** Catch-all 404 route with a way back to the test. */
export function NotFoundRoute() {
  return (
    <main
      id="main"
      className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-bg px-4 text-center"
    >
      <h1 className="text-6xl font-bold text-text tnum">404</h1>
      <Text as="p" variant="muted">
        This page does not exist.
      </Text>
      <Link
        to="/"
        className="inline-flex min-h-11 items-center justify-center rounded-md bg-accent px-4 py-2 text-sm font-medium text-slate-950 transition-colors duration-150 hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
      >
        Back to the test
      </Link>
    </main>
  );
}