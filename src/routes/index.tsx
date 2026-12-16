import { createFileRoute } from "@tanstack/react-router";

const title = "Noche de Ceniza — Zombis en primera persona";
const description =
  "Shooter 3D de supervivencia zombi por rondas: barricadas, armas de pared, caja misteriosa y ventajas. Se juega en el navegador y funciona sin conexión.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

// The game itself is the standalone file public/zombies.html (built from game-src/).
function Index() {
  return (
    <main className="fixed inset-0 bg-black">
      <h1 className="sr-only">Noche de Ceniza — juego de zombis en primera persona</h1>
      <iframe
        src="/zombies.html"
        title="Noche de Ceniza"
        className="h-full w-full border-0"
        allow="fullscreen; gamepad; autoplay"
        allowFullScreen
      />
    </main>
  );
}
