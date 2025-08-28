import Head from "next/head";
import TableComponent from "../components/Table";

export default function Home() {
  return (
    <>
      <Head>
        <title>Port Activity Table</title>
      </Head>
      <main className="min-h-screen bg-[#F3F5F7] p-6">
        <div className="max-w-7xl mx-auto">
          <TableComponent />
        </div>
      </main>
    </>
  );
}