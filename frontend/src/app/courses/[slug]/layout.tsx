import { connection } from 'next/server';

export default async function CourseSlugLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Course detail is fetched client-side from the API; do not prerender
  // this parameterized route with request-time metadata/data assumptions.
  await connection();

  return children;
}
