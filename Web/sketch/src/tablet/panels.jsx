import { useEffect, useMemo, useRef, useState } from "react";
import { exportToSvg } from "@excalidraw/excalidraw";
import { Icons } from "./icons";
import { saveScene, openScene } from "./scene-files";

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

export function MenuPanel({ side, onClose, onSettings, boardName }) {
  const [confirming, setConfirming] = useState(false);

  const save = () => {
    saveScene(boardName);
    onClose();
  };

  const open = () => {
    openScene();
    onClose();
  };

  return (
    <Panel title="菜单" side={side} onClose={onClose}>
      <Row icon="style" label="设置…" hint="⌘," onClick={onSettings} />
      <div className="ts-divider" />
      <Row icon="canvas" label="打开画板…" onClick={open} />
      <Row icon="library" label="保存画板" hint="⌘S" onClick={save} />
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

export function CanvasPanel({ side, onClose, boards, active, onSelect, onCreate }) {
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
      {boards.length === 0 ? (
        <div className="ts-empty">还没有其他画布</div>
      ) : (
        boards.map((board) => (
          <button
            key={board.id}
            type="button"
            className={`ts-board${board.id === active ? " is-on" : ""}`}
            onClick={() => onSelect(board.id)}
          >
            <span className="ts-board-main">
              <span className="ts-board-name">{board.name}</span>
              <span className="ts-board-meta">
                {board.elements ? `${board.elements} 个元素` : "空白"}
              </span>
            </span>
            {board.id === active ? <Icons.check /> : null}
          </button>
        ))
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
      <Row icon="save" label="保存画板" hint="⌘S" onClick={() => quick("save")} />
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
