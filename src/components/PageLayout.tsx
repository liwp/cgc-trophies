function PageLayout({
  children,
  wide = false,
}: {
  children: React.ReactNode;
  /** Wider, for a page whose table needs the room: the trophy pages. */
  wide?: boolean;
}) {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className={`mx-auto ${wide ? "max-w-6xl" : "max-w-4xl"} px-6 py-8`}>
        {children}
      </div>
    </div>
  );
}

export default PageLayout;
