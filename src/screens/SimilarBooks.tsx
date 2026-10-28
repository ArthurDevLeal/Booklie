import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { BookCover } from "../components/BookCover";
import { Button } from "../components/Button";
import { Sheet } from "../components/Sheet";
import {
  findSynopsis,
  searchSimilar,
  type BookCandidate,
} from "../lib/books-api";
import { db, type Book } from "../lib/db";

/** Aba Parecidos (SCREENS §6.4): carrossel de capas; tocar abre a prévia com a sinopse e "Quero ler". */
export function SimilarBooks({ book }: { book: Book }) {
  const [result, setResult] = useState<BookCandidate[] | "loading" | "error">(
    "loading",
  );
  const [attempt, setAttempt] = useState(0);
  const [preview, setPreview] = useState<BookCandidate | null>(null);
  const { authors, subjects } = book;

  useEffect(() => {
    const controller = new AbortController();
    db.books
      .filter((b) => !b.deleted_at)
      .toArray()
      .then((owned) =>
        searchSimilar({ authors, subjects }, owned, controller.signal),
      )
      .then(setResult)
      .catch(() => !controller.signal.aborted && setResult("error"));
    return () => controller.abort();
    // por autor e assunto, não pelo objeto: o livro muda a cada registro e não precisa buscar de novo
  }, [authors[0], subjects[0], attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  if (result === "error") {
    return (
      <div className="flex flex-col items-start gap-3 pt-2">
        <p className="text-[15px] text-ink-body">Sem conexão. Tente de novo.</p>
        <Button
          variant="compact"
          onClick={() => {
            setResult("loading");
            setAttempt((n) => n + 1);
          }}
        >
          Tentar de novo
        </Button>
      </div>
    );
  }
  if (result !== "loading" && result.length === 0) {
    return (
      <p className="pt-2 text-[15px] text-ink-2">
        Não encontrei livros parecidos com esse.
      </p>
    );
  }

  return (
    <>
      <ul
        aria-busy={result === "loading"}
        className="-mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none]"
      >
        {result === "loading"
          ? [0, 1, 2, 3].map((i) => (
              <li
                key={i}
                aria-hidden
                className="aspect-[2/3] w-[96px] shrink-0 animate-pulse rounded-sm bg-surface-2"
              />
            ))
          : result.map((c) => (
              <li key={c.sourceId} className="w-[96px] shrink-0 snap-start">
                <button
                  type="button"
                  onClick={() => setPreview(c)}
                  className="flex w-full flex-col gap-1.5 text-left"
                >
                  <BookCover
                    title={c.title}
                    url={c.coverUrl}
                    className="w-full"
                  />
                  <span className="line-clamp-2 text-[13px] leading-snug font-semibold">
                    {c.title}
                  </span>
                </button>
              </li>
            ))}
      </ul>
      {preview && (
        <Preview candidate={preview} onClose={() => setPreview(null)} />
      )}
    </>
  );
}

function Preview({
  candidate,
  onClose,
}: {
  candidate: BookCandidate;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  // undefined = buscando; null = não tem
  const [synopsis, setSynopsis] = useState<string | null | undefined>(
    candidate.synopsis,
  );
  useEffect(() => {
    if (synopsis === undefined)
      void findSynopsis(candidate).then((s) => setSynopsis(s ?? null));
  }, [candidate, synopsis]);

  return (
    <Sheet
      open
      onClose={onClose}
      title={candidate.title}
      subtitle={[candidate.authors.join(", "), candidate.year]
        .filter(Boolean)
        .join(" · ")}
      cover={
        <BookCover
          title={candidate.title}
          url={candidate.coverUrl}
          className="w-14"
        />
      }
    >
      <div className="flex flex-col gap-4">
        <p className="max-h-[40dvh] overflow-y-auto text-[15px] leading-relaxed whitespace-pre-line text-ink-body">
          {synopsis === undefined
            ? "Buscando a sinopse…"
            : (synopsis ?? "Sem sinopse.")}
        </p>
        {/* passa pelo Confirmar: as páginas precisam ser as do exemplar dela */}
        <Button
          onClick={() =>
            navigate("/adicionar/confirmar", {
              state: {
                ...candidate,
                synopsis: synopsis ?? undefined,
                status: "want",
              },
            })
          }
        >
          Quero ler
        </Button>
      </div>
    </Sheet>
  );
}
