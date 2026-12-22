export const instant = false;

export default function CourseSlugLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Course details are fetched from the API after navigation, so render this
  // parameterized route on demand rather than forcing prerender-time data access.
  return children;
}
