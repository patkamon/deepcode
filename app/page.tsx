import Image from "next/image";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-8 bg-zinc-50 px-6 py-16">
      <Image
        src="/logo.png"
        alt="DeepCode"
        width={120}
        height={120}
        className="rounded-2xl shadow-md"
        priority
      />
      <div className="max-w-md text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          DeepCode
        </h1>
        <p className="mt-2 text-sm text-zinc-600">
          Next.js App Router + MongoDB + Tailwind. Step 1: project and database
          wiring are ready.
        </p>
      </div>
    </div>
  );
}
