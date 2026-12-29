import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Download, Network, Pencil, Plus, Undo2, X } from "lucide-react";
import { TECHNOLOGIES } from "../game/data/config";
import { createTechDraft, parseTechDraft, serializeTechDraft, wouldCycle, type TechDraft } from "../game/techDraft";
import { TechTreeViewport } from "./TechTreeViewport";
import { techDraftLayout } from "./techDraftLayout";
import { TechSeal } from "./TechSeal";
import { Modal } from "./Common";
import "./tech-editor.css";

const storageKey = "surgea.tech-editor.v1";
type Edit = { type: "category"; name?: string } | { type: "node"; id?: string };

function load() {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) return parseTechDraft(raw);
  } catch {
    // Invalid data must never reach gameplay or get written back on opening.
  }
  return createTechDraft();
}

function NameEditor({ draft, category, edit, onSave, onClose }: {
  draft: TechDraft;
  category: string;
  edit: Edit;
  onSave: (draft: TechDraft, category: string) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const node = edit.type === "node" && draft.nodes.find(n => n.id === edit.id);
  const previous = edit.type === "category" ? edit.name : node && node.name;
  const subject = edit.type === "category" ? "类目" : "节点";
  const [error, setError] = useState("");
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    el.querySelector("input")?.select();
    return () => el.close();
  }, []);

  function submit(form: HTMLFormElement) {
    const values = new FormData(form);
    const name = String(values.get("name")).trim();
    const next = structuredClone(draft);
    let target = name;
    if (edit.type === "category") {
      if (edit.name) {
        next.categories[next.categories.indexOf(edit.name)] = name;
        for (const item of next.nodes) if (item.category === edit.name) item.category = name;
      } else next.categories.push(name);
    } else {
      target = String(values.get("category"));
      const item = next.nodes.find(n => n.id === edit.id);
      if (item) Object.assign(item, { name, category: target });
      else next.nodes.push({ id: crypto.randomUUID(), name, category: target, requires: [] });
    }
    try {
      onSave(next, target);
    } catch (err) {
      setError(err instanceof Error ? err.message : "请检查名称。");
    }
  }
  function remove() {
    if (node) {
      const nodes = draft.nodes.filter(n => n.id !== node.id)
        .map(n => ({ ...n, requires: n.requires.filter(id => id !== node.id) }));
      onSave({ ...draft, nodes }, category);
    } else {
      const categories = draft.categories.filter(c => c !== category);
      onSave({ ...draft, categories }, categories[0]);
    }
  }
  const removable = edit.type === "category"
    ? edit.name && draft.categories.length > 1 && !draft.nodes.some(n => n.category === category)
    : node && !TECHNOLOGIES.some(t => t.id === node.id);
  const linked = removable && node && (node.requires.length > 0 || draft.nodes.some(n => n.requires.includes(node.id)));
  return (
    <dialog className="tech-name-editor" ref={dialog} aria-labelledby="tech-edit-title"
      onKeyDown={e => e.stopPropagation()} onCancel={onClose}>
      <form onSubmit={e => { e.preventDefault(); submit(e.currentTarget); }}>
        <h3 id="tech-edit-title">{previous ? "编辑" : "添加"}{subject}</h3>
        <label>{subject}名称<input name="name" required maxLength={32} defaultValue={previous || ""} /></label>
        {edit.type === "node" && <label>所属类目
          <select name="category" defaultValue={category}>
            {draft.categories.map(c => <option key={c}>{c}</option>)}
          </select>
        </label>}
        {linked && <p id="draft-removal-note">删除节点会移除相关连线，可撤销。</p>}
        {error && <p className="setup-error" role="alert">{error}</p>}
        <div>
          {removable && <button type="button" className="draft-remove" aria-describedby={linked ? "draft-removal-note" : undefined}
            onClick={remove}>删除{subject}</button>}
          <button type="button" onClick={onClose}>取消</button>
          <button className="primary" type="submit">保存</button>
        </div>
      </form>
    </dialog>
  );
}

type Selection = { category: string; id?: string };

export default function TechEditor({ onClose }: { onClose: () => void }) {
  const [draft, setDraft] = useState(load);
  const [selection, setSelection] = useState<Selection>(() => ({
    category: draft.categories[0], id: draft.nodes.find(n => n.category === draft.categories[0])?.id,
  }));
  const [edit, setEdit] = useState<Edit>();
  const [linking, setLinking] = useState(false);
  const [past, setPast] = useState<{ draft: TechDraft; selection: Selection }[]>([]);
  const [failed, setFailed] = useState(false);
  const layout = useMemo(() => techDraftLayout(draft), [draft]);
  const byId = new Map(draft.nodes.map(n => [n.id, n]));
  const {category, id} = selection;
  const node = id ? byId.get(id) : undefined;
  const last = past.at(-1);

  function select(target: Selection) {
    setLinking(false);
    setSelection(target);
  }
  function save(next: TechDraft, target: string) {
    const data = serializeTechDraft(next);
    let focus = id;
    if (edit?.type === "node" && !edit.id) focus = next.nodes.at(-1)?.id;
    if (!next.nodes.some(n => n.id === focus && n.category === target))
      focus = next.nodes.find(n => n.category === target)?.id;
    setPast(history => [...history.slice(-29), { draft, selection }]);
    setDraft(next);
    select({ category: target, id: focus });
    setEdit(undefined);
    persist(data);
  }
  function persist(data: string) {
    try {
      localStorage.setItem(storageKey, data);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  function undo() {
    if (!last) return;
    setDraft(last.draft);
    select(last.selection);
    setPast(history => history.slice(0,-1));
    persist(serializeTechDraft(last.draft));
  }
  useEffect(()=>{
    function key(event:KeyboardEvent) {
      if (edit || event.isComposing || event.defaultPrevented || event.repeat) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase()==="z" && !event.shiftKey) {
        event.preventDefault();
        undo();
      }
    }
    window.addEventListener("keydown",key,true);
    return ()=>window.removeEventListener("keydown",key,true);
  });
  function changeLinks(requires: string[]) {
    save({ ...draft, nodes: draft.nodes.map(n => n.id === id ? { ...n, requires } : n) }, category);
  }
  function download() {
    if (window.surgea) {
      void window.surgea.exportFile("surgea-technology", serializeTechDraft(draft)).catch(() => setFailed(true));
      return;
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([serializeTechDraft(draft)], { type: "application/json" }));
    link.download = "西陆经略-科技树草稿.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <Modal title="科技树编辑器" onClose={linking ? ()=>setLinking(false) : onClose} wide menuSurface>
      <TechTreeViewport treeSize={layout.size} minInitialScale={.77} focusPoint={id ? layout.points.get(id) : undefined}
        description="选中节点以编辑名称、类目和前置关系。"
        balance={<div className="draft-tools">
          <select aria-label="选择类目" value={category}
            onChange={event => {
              const target = event.target.value;
              select({category: target, id: draft.nodes.find(n => n.category === target)?.id});
            }}>
            {draft.categories.map(c => <option key={c}>{c}</option>)}
          </select>
          <button type="button" title="编辑类目" aria-label="编辑类目" onClick={() => setEdit({type: "category", name: category})}>
            <Pencil size={16} />
          </button>
          <button type="button" aria-label="添加类目" onClick={() => setEdit({type: "category"})}>
            <Plus size={16} />类目
          </button>
          <button type="button" aria-label="添加节点" onClick={() => setEdit({type: "node"})}>
            <Plus size={16} />节点
          </button>
        </div>}>
        <svg viewBox="0 0 100 100" className="tech-connections" aria-hidden="true">
          <g className="tech-rings" fill="none" stroke="currentColor">
            {layout.rings.map(radius => <circle key={radius} cx="50" cy="50" r={radius} />)}
            <circle cx="50" cy="50" r="46" strokeDasharray=".14 2.26855" strokeWidth="1.15" />
            <circle cx="50" cy="50" r="47" />
          </g>
          {draft.nodes.map(item => {
            const end = layout.points.get(item.id)!;
            return (item.requires.length ? item.requires : [""]).map(parentId => {
              const start = layout.points.get(parentId) ?? {x:50, y:50};
              const cross = parentId && byId.get(parentId)?.category !== item.category;
              return <line key={item.id + "/" + parentId} x1={start.x} y1={start.y} x2={end.x} y2={end.y}
                strokeDasharray={cross ? "1 .65" : undefined}
                className={parentId === id ? "complete" : undefined}
                data-selected={item.id === id || undefined} />;
            });
          })}
        </svg>
        <div className="tech-center draft-center" title="本机草稿"><Network size={21} /><strong>草稿</strong></div>
        {draft.nodes.map(item => {
          const point = layout.points.get(item.id)!;
          const active = id === item.id;
          const blocked = linking && node && (node.requires.includes(item.id) || wouldCycle(draft, node.id, item.id));
          return <button key={item.id} type="button" aria-pressed={active}
            className={`radial-tech draft-point ${active ? "researched" : "researchable"}`}
            style={{left: point.x+"%", top: point.y+"%"}}
            aria-label={item.name} title={item.name+" · "+item.category} disabled={!!blocked}
            onClick={() => {
              if (linking && node) changeLinks([...node.requires, item.id]);
              else select({id:item.id, category:item.category});
            }}>
            {TECHNOLOGIES.some(tech=>tech.id===item.id) ? <TechSeal id={item.id}/> : <Network size={19}/>}
            <strong>{item.name}</strong>
          </button>;
        })}
      </TechTreeViewport>
      <section className="draft-bar" aria-label="节点编辑">
        {node ? <>
          <button type="button" className="draft-name" aria-label={`编辑节点${node.name}`}
            onClick={() => setEdit({type: "node", id: node.id})}>
            <strong>{node.name}</strong><Pencil size={16} />
          </button>
          {linking ? <div className="draft-links" role="status">
            <span>在图中选择前置节点</span>
            <button type="button" onClick={() => setLinking(false)}>取消</button>
          </div> : <div className="draft-links">
            {node.requires.map(parent => (
              <button key={parent} type="button" aria-label={`移除${node.name}的前置${byId.get(parent)!.name}`}
                onClick={() => changeLinks(node.requires.filter(p => p !== parent))}>
                {byId.get(parent)!.name}<X size={14} />
              </button>
            ))}
            <button type="button" className="draft-add" aria-label="添加前置" onClick={() => setLinking(true)}>
              <Plus size={16} />前置
            </button>
          </div>}
        </> : <span className="draft-empty">添加首个节点</span>}
        <div className="draft-history">
          <button type="button" title="撤销 (Ctrl+Z)" aria-label="撤销" disabled={!last} onClick={undo}><Undo2 size={18} /></button>
          <button type="button" title="导出草稿" aria-label="导出草稿" onClick={download}><Download size={18} /></button>
        </div>
        {failed && <span role="alert">保存失败，请导出草稿</span>}
      </section>
      {edit && <NameEditor draft={draft} category={category} edit={edit}
        onSave={save} onClose={() => setEdit(undefined)} />}
    </Modal>
  );
}
