import { useEffect, useMemo, useRef, useState } from "react";
import { exportToSvg } from "@excalidraw/excalidraw";
import { Icons } from "./icons";
import { saveScene } from "./scene-files";

/** 下拉面板的公共外壳：标题 + 内容 + 可选页脚。 */
function Panel({ title, side, onClose, footer, children, width = 264 }) {
  return (
    <div
      className={`ts-panel ts-panel--${side}`}
      style={{ width }}
      onClick={(event) => event.stopPropagation()}
    >
      <div className="ts-panel-head">
        <span className="ts-panel-title">{title}</span>
        <button type="button" className="ts-panel-close" onClick={onClose} title="关闭">
          <Icons.close />
        </button>
      </div>
      <div className="ts-panel-body">{children}</div>
      {footer ? <div className="ts-panel-foot">{footer}</div> : null}
    </div>
  );
}

function Row({ icon, label, hint, onClick, danger, active, disabled }) {
  const Icon = icon ? Icons[icon] : null;
  return (
    <button
      type="button"
      className={`ts-row${danger ? " is-danger" : ""}${active ? " is-on" : ""}${
        disabled ? " is-disabled" : ""
      }`}
      disabled={disabled}
      onClick={onClick}
    >
      <span className="ts-row-icon">{Icon ? <Icon /> : null}</span>
      <span className="ts-row-label">{label}</span>
      {hint ? <span className="ts-row-hint">{hint}</span> : null}
    </button>
  );
}

// ---------------------------------------------------------------- 菜单

export function MenuPanel({ side, onClose, onSettings, onOpenProject, onImport, canImport }) {
  const [confirming, setConfirming] = useState(false);

  return (
    <Panel title="菜单" side={side} onClose={onClose}>
      <Row icon="style" label="设置…" hint="⌘," onClick={onSettings} />
      <div className="ts-divider" />
      <Row icon="canvas" label="打开项目…" hint="⌘O" onClick={onOpenProject} />
      <Row
        icon="import"
        label="导入 .excalidraw…"
        disabled={!canImport}
        onClick={onImport}
      />
      <div className="ts-divider" />
      {confirming ? (
        <div className="ts-confirm">
          <span>清空整个画布？可以撤销。</span>
          <div className="ts-confirm-actions">
            <button type="button" className="ts-btn" onClick={() => setConfirming(false)}>
              取消
            </button>
            <button
              type="button"
              className="ts-btn is-danger"
              onClick={() => {
                window.tabletSketch?.clearCanvas();
                setConfirming(false);
                onClose();
              }}
            >
              清空
            </button>
          </div>
        </div>
      ) : (
        <Row icon="trash" label="清空画布" danger onClick={() => setConfirming(true)} />
      )}
    </Panel>
  );
}

// ---------------------------------------------------------------- 画布

function relativeBoardTime(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  const seconds = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return "刚刚";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日`;
}

// 画布切换的唯一入口：切换、重命名、删除、新建都在这里。
// 左上角曾经有一套重复的切换胶囊（BoardSwitcher），已并入本面板。
export function CanvasPanel({ side, onClose, boards, active, onSelect, onCreate, project }) {
  const [renaming, setRenaming] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [legacyDismissed, setLegacyDismissed] = useState(false);
  const inputRef = useRef(null);
  // 旧版把画布存在浏览器本地；只有真的还有残留时才提示迁移，平时不占位。
  const [legacyCount] = useState(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem("tablet.boards") || "null");
      return Array.isArray(parsed?.boards) ? parsed.boards.length : 0;
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    if (!renaming) return;
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
  }, [renaming]);

  const startRename = (board) => {
    setConfirming(null);
    setRenaming({ id: board.id, title: board.name });
  };

  const commitRename = (event) => {
    event?.preventDefault();
    if (!renaming) return;
    const title = String(renaming.title || "").trim();
    if (!title) {
      window.dispatchEvent(new CustomEvent("ts:toast", { detail: "画布名称不能为空" }));
      return;
    }
    window.deckSketch?.requestRenameBoard?.(renaming.id, title);
    setRenaming(null);
  };

  return (
    <Panel
      title={`画布 · ${boards.length}`}
      side={side}
      onClose={onClose}
      footer={
        <button type="button" className="ts-btn is-wide" onClick={onCreate}>
          <Icons.plus />
          新建画布
        </button>
      }
    >
      <div className="ts-canvas-tools" data-ts-ui>
        {project?.directory ? (
          <button
            type="button"
            className="ts-icon-btn"
            title="返回手写工作区"
            onClick={() => window.deckSketch?.requestHandwriting?.()}
          >
            <Icons.back />
          </button>
        ) : (
          <span />
        )}
        <span className="ts-canvas-tools-spacer" />
        <button
          type="button"
          className="ts-icon-btn"
          title="刷新项目"
          disabled={!project?.directory}
          onClick={() => window.deckSketch?.requestRefreshProject?.()}
        >
          <Icons.refresh />
        </button>
        <button
          type="button"
          className="ts-icon-btn"
          title="导入 .excalidraw"
          disabled={!project?.directory}
          onClick={() => window.deckSketch?.requestImportFile?.()}
        >
          <Icons.import />
        </button>
      </div>
      {project?.warnings?.length > 0 && (
        <ul className="ts-project-warnings" aria-label="项目提示">
          {project.warnings.map(({ id, message }, index) => <li key={`${id}-${index}`}>{id}：{message}</li>)}
        </ul>
      )}
      {legacyCount > 0 && !legacyDismissed && project?.directory ? (
        <button
          type="button"
          className="ts-legacy-hint"
          onClick={() => {
            setLegacyDismissed(true);
            window.deckSketch?.requestImportLegacy?.();
          }}
        >
          发现 {legacyCount} 张旧画布 · 点此导入
        </button>
      ) : null}
      {boards.length === 0 ? (
        <div className="ts-empty">还没有画布，可新建第一张</div>
      ) : (
        boards.map((board) => {
          const isActive = board.id === active;
          if (renaming?.id === board.id) {
            return (
              <form
                key={board.id}
                className="ts-board-rename"
                onSubmit={commitRename}
                onClick={(event) => event.stopPropagation()}
              >
                <input
                  ref={inputRef}
                  value={renaming.title}
                  maxLength={40}
                  onChange={(event) => setRenaming({ ...renaming, title: event.target.value })}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      event.preventDefault();
                      setRenaming(null);
                    }
                  }}
                />
                <button type="submit" className="ts-btn is-primary">
                  保存
                </button>
                <button type="button" className="ts-btn" onClick={() => setRenaming(null)}>
                  取消
                </button>
              </form>
            );
          }
          if (confirming === board.id) {
            return (
              <div key={board.id} className="ts-board-confirm">
                <span>{project?.directory ? `将磁盘文件「${board.id}」移到废纸篓？` : `删除「${board.name}」？`}</span>
                <div className="ts-board-confirm-actions">
                  <button type="button" className="ts-btn" onClick={() => setConfirming(null)}>
                    取消
                  </button>
                  <button
                    type="button"
                    className="ts-btn is-danger"
                    onClick={() => {
                      setConfirming(null);
                      window.deckSketch?.requestDeleteBoard?.(board.id);
                    }}
                  >
                    删除
                  </button>
                </div>
              </div>
            );
          }
          const meta = [board.elements ? `${board.elements} 个元素` : "空白"];
          const relative = relativeBoardTime(board.updatedAt);
          if (relative) meta.push(relative);
          return (
            <div key={board.id} className={`ts-board-row${isActive ? " is-on" : ""}`}>
              <button
                type="button"
                className={`ts-board${isActive ? " is-on" : ""}`}
                onClick={() => onSelect(board.id)}
              >
                <span className="ts-board-main">
                  <span className="ts-board-name">{board.name}</span>
                  <span className="ts-board-meta">{meta.join(" · ")}</span>
                </span>
                {isActive ? <Icons.check /> : null}
              </button>
              <span className="ts-board-actions">
                <button type="button" title="重命名画布" onClick={() => startRename(board)}>
                  <Icons.pen />
                </button>
                <button
                  type="button"
                  title="删除画布"
                  className="is-danger"
                  onClick={() => {
                    setRenaming(null);
                    setConfirming(board.id);
                  }}
                >
                  <Icons.trash />
                </button>
              </span>
            </div>
          );
        })
      )}
    </Panel>
  );
}

// ---------------------------------------------------------------- 素材

function LibraryThumb({ item }) {
  const hostRef = useRef(null);

  useEffect(() => {
    let alive = true;
    const host = hostRef.current;
    if (!host) return;
    exportToSvg({
      elements: item.elements,
      appState: { exportBackground: false, viewBackgroundColor: "#ffffff" },
      files: null,
      exportPadding: 6
    })
      .then((svg) => {
        if (!alive || !hostRef.current) return;
        svg.removeAttribute("width");
        svg.removeAttribute("height");
        svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
        svg.style.width = "auto";
        svg.style.height = "auto";
        svg.style.maxWidth = "100%";
        svg.style.maxHeight = "100%";
        hostRef.current.replaceChildren(svg);
      })
      .catch(() => {
        if (alive && hostRef.current) hostRef.current.textContent = "预览失败";
      });
    return () => {
      alive = false;
      hostRef.current?.replaceChildren();
    };
  }, [item]);

  return <span className="ts-lib-thumb" ref={hostRef} aria-hidden="true" />;
}

export function LibraryPanel({ side, onClose }) {
  const libraries = window.__tsLibraries?.libraries ?? [];
  const [activeId, setActiveId] = useState(null);
  const active = libraries.find((item) => item.id === activeId) || null;

  return (
    <>
      <Panel title={`素材 · ${libraries.length}`} side={side} onClose={onClose} width={280}>
        <div className="ts-lib-list">
          {libraries.map((library) => (
            <button
              key={library.id}
              type="button"
              className={`ts-lib${library.id === activeId ? " is-on" : ""}`}
              onClick={() => setActiveId(library.id)}
            >
              <span className="ts-lib-name">{library.label || library.name}</span>
              <span className="ts-lib-count">{library.itemCount}</span>
            </button>
          ))}
        </div>
      </Panel>

      {active ? (
        <div
          className={`ts-lib-detail ts-lib-detail--${side === "right" ? "left" : "right"}`}
          style={{ width: 300 }}
        >
          <div className="ts-panel-head">
            <span className="ts-panel-title">{active.label || active.name}</span>
            <button type="button" className="ts-panel-close" onClick={() => setActiveId(null)}>
              <Icons.close />
            </button>
          </div>
          <div className="ts-panel-body">
            <p className="ts-lib-desc">{active.description}</p>
            <div className="ts-lib-grid">
              {(active.items || []).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="ts-lib-item"
                  title={item.name}
                  onClick={async () => {
                    const ok = await window.tabletSketch?.insertLibraryItem(item.id);
                    window.dispatchEvent(
                      new CustomEvent("ts:toast", { detail: ok ? "已插入素材" : "素材插入失败" })
                    );
                    if (ok) {
                      // 插入是一次性动作：成功就退场，让笔直接落回画布。
                      setActiveId(null);
                      onClose();
                    }
                  }}
                >
                  <LibraryThumb item={item} />
                  <span className="ts-lib-item-name">{item.name || "未命名"}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------- 更多

export function MorePanel({ side, onClose, slots, onPick, boardName }) {
  const hasSelection = !!window.tabletSketch?.hasSelection?.();
  const quick = (action) => {
    const api = window.tabletSketch;
    if (action === "undo") api?.undo();
    if (action === "redo") api?.redo();
    if (action === "duplicate") api?.duplicateSelection?.();
    if (action === "delete") api?.deleteSelection?.();
    if (action === "selectAll") api?.selectAll?.();
    if (action === "styleRing") window.dispatchEvent(new Event("tablet:open-style-ring"));
    if (action === "native") window.dispatchEvent(new Event("tablet:native-menu"));
    if (action === "fit") api?.zoomToFit();
    if (action === "save") saveScene(boardName);
    onClose();
  };

  return (
    <Panel title="更多" side={side} onClose={onClose}>
      <Row icon="undo" label="撤销" hint="⌘Z" onClick={() => quick("undo")} />
      <Row icon="redo" label="重做" hint="⇧⌘Z" onClick={() => quick("redo")} />
      <div className="ts-divider" />
      <Row
        icon="style"
        label="样式环"
        hint="\\"
        disabled={!hasSelection}
        onClick={() => quick("styleRing")}
      />
      <Row
        icon="duplicate"
        label="副本"
        hint="⌘D"
        disabled={!hasSelection}
        onClick={() => quick("duplicate")}
      />
      <Row
        icon="trash"
        label="删除"
        hint="Delete"
        danger
        disabled={!hasSelection}
        onClick={() => quick("delete")}
      />
      <Row icon="selectAll" label="全选" hint="⌘A" onClick={() => quick("selectAll")} />
      <Row icon="layers" label="图层与链接…" onClick={() => quick("native")} />
      <div className="ts-divider" />
      <Row icon="save" label="保存画布" hint="⌘S" onClick={() => quick("save")} />
      <Row icon="fit" label="适应画布" onClick={() => quick("fit")} />
      <div className="ts-divider" />
      {slots.length === 0 ? (
        <div className="ts-empty">没有超出的工具</div>
      ) : (
        slots.map((slot) => {
          const Icon = Icons[slot.icon] || Icons.more;
          return (
            <button key={slot.id} type="button" className="ts-row" onClick={() => onPick(slot)}>
              <span className="ts-row-icon">
                <Icon />
              </span>
              <span className="ts-row-label">{slot.label}</span>
            </button>
          );
        })
      )}
    </Panel>
  );
}
