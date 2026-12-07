import ClientView from "./client-view";

export function generateStaticParams() {
  return [{ id: "_" }];
}

export default function Page() {
  return <ClientView />;
}
