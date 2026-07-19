export default function ChatRouteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // ChatWorkspace mounts DashboardShell + AI runtime itself
  return children;
}
