"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";

export function RoomJoinForm() {
  const [code, setCode] = useState("");
  const router = useRouter();
  const inputId = useId();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!cleaned) return;
    router.push(`/room/${cleaned}`);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-end"
    >
      <div className="flex-1">
        <label
          htmlFor={inputId}
          className="block text-xs font-semibold uppercase tracking-wider text-[#a9bcb1] mb-1"
        >
          Código de sala en vivo
        </label>
        <input
          id={inputId}
          type="text"
          maxLength={12}
          required
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Ej. GENY01"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          className="w-full min-h-12 rounded-xl border border-[#3b5149] bg-[#0b1419] px-3.5 text-base font-mono uppercase text-white"
        />
      </div>
      <button
        type="submit"
        className="min-h-12 rounded-xl bg-[#c5ff48] px-6 font-bold text-[#10180a] hover:brightness-105"
      >
        Entrar →
      </button>
    </form>
  );
}
