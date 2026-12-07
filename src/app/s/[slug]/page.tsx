import ClientView from "./client-view";

export function generateStaticParams() {
  return [{ slug: "_" }];
}

export default function Page() {
  return <ClientView />;
}
