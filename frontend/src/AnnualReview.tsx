import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, X, RotateCcw } from "lucide-react";
import { Cover } from "./components";
import { useAtmosphere } from "./atmosphere";
import { excerpt } from "./memories";
import type { Work } from "./library";
import type { YearData } from "./year";
import "./review.css";

type Chapter = {
  name: string;
  title: string;
  body: string;
  work: Work;
  credit: string;
  quote?: boolean;
};
function chapters(d: YearData) {
  const first = d.rows.at(-1)!;
  const last = d.rows[0];
  const favorite = d.favorites[0];
  const picked = d.top[0];
  const note = d.rows.find((r) => r.entry.note.trim());
  const count = d.rows.filter((r) => r.entry.score === 10).length;
  const pages: Chapter[] = [
    {
      name: "序章",
      title: d.year,
      body:
        "这一年，你在 " +
        d.days.size +
        " 个日子里，留下了 " +
        d.rows.length +
        " 次体验。",
      work: d.covers[0].work,
      credit: "年度回顾",
    },
    {
      name: "初见",
      title: "《" + first.work.title + "》",
      body: "这一年最早的一条体验，落在 " + first.entry.date + "。",
      work: first.work,
      credit: first.entry.date,
    },
    {
      name: "足迹",
      title: "与 " + d.works.length + " 部作品相遇",
      body:
        d.categories
          .filter((t) => t.count)
          .map(
            (t) =>
              t.count +
              (t.type === "书籍" ? " 本" : t.type === "游戏" ? " 款" : " 部") +
              t.type,
          )
          .join("、") + "。",
      work: d.covers[1]?.work ?? last.work,
      credit: d.year + " 年 · 按作品计",
    },
  ];
  if (d.returns.length) {
    const back = d.returns[0];
    pages.push({
      name: "重逢",
      title: "再次遇见《" + back.work.title + "》",
      body: "这一年，你重温了 " + d.returns.length + " 部曾经体验过的作品。",
      work: back.work,
      credit: back.latest.date,
    });
  }
  if (picked) {
    pages.push({
      name: "高光",
      title: picked.best.score!.toFixed(1) + " 分",
      body:
        "《" +
        picked.work.title +
        "》获得了你这一年的最高分。" +
        (count ? "这一年，你给出了 " + count + " 次满分。" : ""),
      work: picked.work,
      credit: picked.best.date,
    });
  }
  if (favorite) {
    pages.push({
      name: "珍藏",
      title: "《" + favorite.work.title + "》",
      body:
        "这一年体验过的作品中，有 " +
        d.favorites.length +
        " 部仍在你的收藏里。",
      work: favorite.work,
      credit: "年度挚爱",
    });
  }
  if (note) {
    pages.push({
      name: "拾句",
      title: excerpt(note.entry.note),
      body: "摘自《" + note.work.title + "》的短评",
      work: note.work,
      credit: note.entry.date,
      quote: true,
    });
  }
  pages.push({
    name: "尾声",
    title: "故事仍在继续",
    body: "最近的一笔，留给了《" + last.work.title + "》。",
    work: last.work,
    credit: last.entry.date,
  });
  return pages;
}

export function AnnualReview({
  data,
  close,
}: {
  data: YearData;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [page, turn] = useState(0);
  const pages = chapters(data);
  const last = pages.length - 1;
  const index = Math.min(page, last);
  const current = pages[index];
  const atmosphere = useAtmosphere(current.work.cover);
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    if (frame.current) frame.current.scrollTop = 0;
  }, [index]);
  return (
    <dialog
      className="review"
      ref={dialog}
      aria-label={data.year + " 年度回顾"}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || e.ctrlKey || e.metaKey || e.altKey)
          return;
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          turn(
            Math.max(
              0,
              Math.min(last, index + (e.key === "ArrowLeft" ? -1 : 1)),
            ),
          );
        }
      }}
    >
      <div className="reviewCanvas" style={atmosphere}>
        <div className="reviewBar">
          <img src="/mark.svg" alt="" />
          余映 <span>{data.year} 年度回顾</span>
          <button className="icon" aria-label="关闭年度回顾" onClick={close}>
            <X />
          </button>
        </div>
        <div className="reviewScroll" ref={frame}>
          <div className="chapter" key={index} aria-live="polite">
            <div className="chapterText">
              <div className="eyebrow">
                <i />
                {current.name}
              </div>
              <h2
                className={
                  index === 0
                    ? "yearNumber"
                    : current.quote
                      ? "reviewQuote"
                      : ""
                }
              >
                {current.title}
              </h2>
              <p>{current.body}</p>
              {index === last && (
                <button className="link" onClick={() => turn(0)}>
                  <RotateCcw />
                  重新翻阅
                </button>
              )}
            </div>
            <div className="chapterArt">
              <Cover w={current.work} />
              <span>{current.credit}</span>
            </div>
          </div>
        </div>
        <div className="pageTurns">
          <button
            className="icon"
            disabled={!index}
            aria-label="上一页"
            onClick={() => turn(index - 1)}
          >
            <ArrowLeft />
          </button>
          <div className="chapterSteps">
            {pages.map(({ name }, i) => (
              <button
                key={name}
                title={name}
                aria-label={"翻到" + name}
                aria-current={i === index ? "step" : undefined}
                onClick={() => turn(i)}
              />
            ))}
          </div>
          <span>
            {index + 1} / {pages.length}
          </span>
          <button
            className="icon"
            aria-label={index === last ? "结束回顾" : "下一页"}
            onClick={() => (index === last ? close() : turn(index + 1))}
          >
            {index === last ? <X /> : <ArrowRight />}
          </button>
        </div>
      </div>
    </dialog>
  );
}
