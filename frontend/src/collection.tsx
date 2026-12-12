import { useEffect } from "react";
import {
  ChevronLeft,
  ChevronRight,
  GalleryHorizontalEnd,
  Heart,
  LayoutGrid,
  Library,
  List,
} from "lucide-react";
import { types, states, type Entry, type Work } from "./library";
import { Rating } from "./components";
import "./collection.css";

const views = [
  { id: "grid", label: "封面网格", icon: LayoutGrid },
  { id: "list", label: "紧凑列表", icon: List },
  { id: "gallery", label: "艺术画廊", icon: GalleryHorizontalEnd },
  { id: "bookshelf", label: "虚拟书架", icon: Library },
] as const;
export type View = (typeof views)[number]["id"];

export function initialView(): View {
  const saved = localStorage.getItem("collection-view");
  return views.find((view) => view.id === saved)?.id ?? "grid";
}

export function ViewSwitcher({
  view,
  change,
}: {
  view: View;
  change: (next: View) => void;
}) {
  return (
    <div className="viewSwitcher" role="group" aria-label="浏览方式">
      {views.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          className="icon"
          title={label}
          aria-label={label}
          aria-pressed={view === id}
          onClick={() => change(id)}
        >
          <Icon />
          <span>{label.slice(-2)}</span>
        </button>
      ))}
    </div>
  );
}

function Artwork({ work }: { work: Work }) {
  const index = types.indexOf(work.type);
  return (
    <span className={`artwork tone${index}`} aria-hidden="true">
      {work.cover ? (
        <>
          <img
            src={work.cover}
            alt=""
            loading="lazy"
            onLoad={({ currentTarget: image }) =>
              image.classList.toggle(
                "landscape",
                image.naturalWidth >= 1.3 * image.naturalHeight,
              )
            }
          />
          <span className="bindingTitle">{work.title}</span>
          <span className="bindingCredit">{work.creator || work.type}</span>
        </>
      ) : (
        <>
          <span
            className="artScene"
            style={{
              backgroundPosition: `${(index % 3) * 50}% ${index < 3 ? 0 : 100}%`,
            }}
          />
          <span className="artTitle">{work.title}</span>
          <span className="artCredit">{work.creator || work.type}</span>
        </>
      )}
    </span>
  );
}

type CollectionProps = {
  works: Work[];
  open: (work: Work) => void;
};

export function Bookshelf({ works, open }: CollectionProps) {
  return (
    <div className="bookcase">
      {works.map((work) => (
        <button
          className="volume"
          key={work.id}
          aria-label={[work.title, work.creator, states(work.type)[work.state]]
            .filter(Boolean)
            .join(" · ")}
          title={[work.title, work.creator].filter(Boolean).join(" · ")}
          onClick={() => open(work)}
        >
          <Artwork work={work} />
          <span className="bookLabel">
            {work.cover ? work.title : states(work.type)[work.state]}
          </span>
        </button>
      ))}
    </div>
  );
}

type GalleryProps = CollectionProps & {
  index: number;
  focusWork: (id: string) => void;
  entry?: Entry;
};

export function Gallery({
  works,
  index,
  focusWork,
  open,
  entry,
}: GalleryProps) {
  const work = works[index];
  const count = works.length;
  const at = (offset: number) => works[(index + offset + count) % count];
  const step = (offset: number) => focusWork(at(offset).id);
  const offsets =
    count >= 5
      ? [-2, -1, 0, 1, 2]
      : count >= 3
        ? [-1, 0, 1]
        : count === 2
          ? [0, 1]
          : [0];

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (
        event.isComposing ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        document.querySelector("dialog[open]") ||
        (event.target instanceof Element &&
          event.target.closest("input,select,textarea"))
      )
        return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      step(event.key === "ArrowLeft" ? -1 : 1);
      if (event.target instanceof Element && event.target.closest(".canvas")) {
        requestAnimationFrame(() =>
          document
            .querySelector<HTMLButtonElement>('.canvas[data-offset="0"]')
            ?.focus({ preventScroll: true }),
        );
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <section
      className={`artGallery tone${types.indexOf(work.type)}`}
      aria-label="艺术画廊"
    >
      {work.cover && (
        <div
          className="galleryLight"
          style={{ backgroundImage: `url(${work.cover})` }}
        />
      )}
      <div className="exhibit" data-count={count}>
        {offsets.map((offset) => {
          const item = at(offset);
          return (
            <button
              key={item.id}
              data-offset={offset}
              className="canvas"
              tabIndex={offset === 0 ? 0 : -1}
              aria-label={
                offset === 0 ? "查看详情" : "浏览《" + item.title + "》"
              }
              title={item.title}
              onClick={() => (offset === 0 ? open(item) : step(offset))}
            >
              <Artwork work={item} />
            </button>
          );
        })}
        {count > 1 && (
          <>
            <button
              className="galleryArrow prev"
              aria-label="上一部"
              onClick={() => step(-1)}
            >
              <ChevronLeft />
            </button>
            <button
              className="galleryArrow next"
              aria-label="下一部"
              onClick={() => step(1)}
            >
              <ChevronRight />
            </button>
          </>
        )}
      </div>
      <div className="galleryInfo" aria-live="polite">
        <h2>
          <button onClick={() => open(work)} title={work.title}>
            {work.title}
          </button>
        </h2>
        <div className="meta">
          {work.favorite && <Heart fill="currentColor" />}
          <span>
            {[work.type, work.creator, work.year, states(work.type)[work.state]]
              .filter(Boolean)
              .join(" · ")}
          </span>
          <Rating e={entry} />
        </div>
      </div>
      {count > 1 && (
        <div className="galleryPosition">
          <span>{index + 1}</span>
          <input
            type="range"
            aria-label="浏览进度"
            min="1"
            max={count}
            value={index + 1}
            onChange={(event) =>
              focusWork(works[Number(event.target.value) - 1].id)
            }
          />
          <span>{count}</span>
        </div>
      )}
    </section>
  );
}
