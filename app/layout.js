import "./globals.css";
export const metadata = {
  title: "Chat with Support | Interview practice demo",
  description:
    "Explore interview preparation and device checks in a simulated support chat.",
};
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
