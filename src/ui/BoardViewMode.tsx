import { useEffect, useState } from "react";
import { Camera, X } from "lucide-react";
import { client } from "../client/native";
import { playSound } from "./sound";

// Zoom and pan still belong to the live board. No orders can be sent from here.
export function BoardViewMode({ onClose }:{ onClose:()=>void }) {
  const [controls,setControls] = useState(true);
  const [saving,setSaving] = useState(false);
  const [message,setMessage] = useState("");
  useEffect(()=>{
    let hide:number;
    const reveal=()=>{
      setControls(true);
      window.clearTimeout(hide);
      hide=window.setTimeout(()=>setControls(false),2700);
    };
    reveal();
    window.addEventListener("pointermove",reveal);
    window.addEventListener("pointerdown",reveal);
    return ()=>{
      window.clearTimeout(hide);
      window.removeEventListener("pointermove",reveal);
      window.removeEventListener("pointerdown",reveal);
    };
  },[message]);
  async function capture() {
    setSaving(true);
    try {
      // Let the compositor present a frame without the photo controls.
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const saved=await client?.capture?.();
      setMessage(saved ? "已保存到图片目录的「西陆经略」文件夹" : "截图失败，请检查图片目录");
      if (saved) playSound("switch");
    } catch {setMessage("截图失败，请检查图片目录");}
    finally {setSaving(false);}
  }
  return <div className="view-controls" data-saving={saving} data-show={controls}>
    <span role="status">{message || "观景 · 拖动平移，轻触显示操作"}</span>
    {client?.capture && <button onClick={capture} disabled={saving}><Camera size={18}/>保存画面</button>}
    <button className="view-exit" aria-label="退出观景" onClick={onClose}><X size={20}/>返回</button>
  </div>;
}
