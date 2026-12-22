import { Suspense } from 'react';
import { connection } from 'next/server';

async function RequestTimeMetadataMarker() {
  await connection();
  return null;
}

export default function CourseSlugLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <Suspense fallback={null}>
        <RequestTimeMetadataMarker />
      </Suspense>
      {children}
    </>
  );
}
